import { NextRequest, NextResponse } from 'next/server';
import { getDb, formatDateTime } from '@/storage/database/sqlite-client';
import { pingHost, pingMultipleHosts } from '@/lib/ping';
import { sendNotification, calculateOfflineDuration } from '@/lib/notification-service';
import type { Host, SystemConfig } from '@/storage/database/types';

// POST - 手动触发检测（也用于定时任务调用）
export async function POST(request: NextRequest) {
  try {
    let body: { hostIds?: number[]; isScheduled?: boolean } = {};
    try {
      const text = await request.text();
      if (text) {
        body = JSON.parse(text);
      }
    } catch {
      // 忽略 JSON 解析错误，使用空对象
    }
    const { hostIds } = body;

    const db = getDb();

    // 获取系统配置
    const systemConfig = db.prepare(`SELECT * FROM system_config LIMIT 1`).get() as SystemConfig | undefined;
    const notifyOnRecovery = systemConfig?.notify_on_recovery ?? true;

    // 获取要检测的主机
    let hosts: Host[];
    if (hostIds && Array.isArray(hostIds) && hostIds.length > 0) {
      const placeholders = hostIds.map(() => '?').join(',');
      hosts = db.prepare(`
        SELECT * FROM hosts WHERE id IN (${placeholders})
      `).all(...hostIds) as Host[];
    } else {
      // 检测所有主机
      hosts = db.prepare(`SELECT * FROM hosts`).all() as Host[];
    }

    if (!hosts || hosts.length === 0) {
      return NextResponse.json({ message: 'No hosts to check' }, { status: 200 });
    }

    // 执行批量 ping 检测
    const pingResults = await pingMultipleHosts(
      hosts.map(h => ({ id: h.id, ipAddress: h.ip_address }))
    );

    // 更新主机状态和记录历史
    const historyRecords: { host_id: number; is_online: number; response_time: number | null; check_time: string }[] = [];
    const offlineNotifications: { hostName: string; ipAddress: string; consecutiveFailures: number; threshold: number }[] = [];
    const recoveryNotifications: { hostName: string; ipAddress: string; offlineDuration: string }[] = [];

    const now = formatDateTime();

    for (const host of hosts) {
      const result = pingResults.get(host.id);
      if (!result) continue;

      const wasOnline = host.is_online;
      const threshold = host.alert_threshold || 3;
      let consecutiveFailures = host.consecutive_failures || 0;

      // 更新连续失败次数
      if (!result.isOnline) {
        consecutiveFailures += 1;
      } else {
        consecutiveFailures = 0;
      }

      // 更新主机状态
      db.prepare(`
        UPDATE hosts SET
          is_online = ?,
          last_check_time = ?,
          last_response_time = ?,
          consecutive_failures = ?,
          updated_at = ?
        WHERE id = ?
      `).run(
        result.isOnline ? 1 : 0,
        now,
        result.responseTime,
        consecutiveFailures,
        now,
        host.id
      );

      // 记录历史
      historyRecords.push({
        host_id: host.id,
        is_online: result.isOnline ? 1 : 0,
        response_time: result.responseTime,
        check_time: now,
      });

      // 离线告警逻辑：连续失败次数达到阈值时发送告警
      if (!result.isOnline && consecutiveFailures === threshold) {
        offlineNotifications.push({
          hostName: host.name,
          ipAddress: host.ip_address,
          consecutiveFailures,
          threshold,
        });
      }

      // 恢复通知逻辑：从离线变为在线
      if (result.isOnline && !wasOnline && notifyOnRecovery) {
        // 计算离线时长（使用最后在线时间）
        let offlineDuration = '';
        if (host.updated_at) {
          try {
            offlineDuration = calculateOfflineDuration(new Date(host.updated_at));
          } catch {
            offlineDuration = '未知';
          }
        }

        recoveryNotifications.push({
          hostName: host.name,
          ipAddress: host.ip_address,
          offlineDuration,
        });
      }
    }

    // 批量插入历史记录
    if (historyRecords.length > 0) {
      const insertStmt = db.prepare(`
        INSERT INTO host_status_history (host_id, is_online, response_time, check_time)
        VALUES (?, ?, ?, ?)
      `);
      for (const record of historyRecords) {
        insertStmt.run(record.host_id, record.is_online, record.response_time, record.check_time);
      }
    }

    // 发送通知
    if (offlineNotifications.length > 0 || recoveryNotifications.length > 0) {
      // 异步发送通知，不阻塞响应
      sendNotification(offlineNotifications, recoveryNotifications).catch(console.error);
    }

    return NextResponse.json({
      success: true,
      checked: hosts.length,
      offlineCount: offlineNotifications.length,
      recoveryCount: recoveryNotifications.length,
      results: Array.from(pingResults.entries()).map(([id, result]) => ({
        hostId: id,
        ...result,
      })),
    });
  } catch (error) {
    console.error('Check error:', error);
    return NextResponse.json(
      { error: 'Failed to check hosts' },
      { status: 500 }
    );
  }
}
