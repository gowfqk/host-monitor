import { NextRequest, NextResponse } from 'next/server';
import { getDb, formatDateTime } from '@/storage/database/sqlite-client';
import { pingMultipleHosts } from '@/lib/ping';
import { sendNotification, calculateOfflineDuration } from '@/lib/notification-service';
import type { Host, SystemConfig } from '@/storage/database/types';

/**
 * 定时检测端点 - 供外部 cron 服务调用
 * 
 * 使用方式：
 * 1. 设置环境变量 CRON_SECRET 作为安全令牌
 * 2. 配置外部 cron 服务（如 cron-job.org）定期调用此端点
 * 3. 请求头需包含 Authorization: Bearer <CRON_SECRET>
 */
export async function POST(request: NextRequest) {
  try {
    // 验证 cron secret（可选，用于安全验证）
    const cronSecret = process.env.CRON_SECRET;
    if (cronSecret) {
      const authHeader = request.headers.get('authorization');
      const token = authHeader?.replace('Bearer ', '');
      if (token !== cronSecret) {
        return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
      }
    }

    const db = getDb();

    // 获取系统配置
    const systemConfig = db.prepare(`SELECT * FROM system_config LIMIT 1`).get() as SystemConfig | undefined;

    // 如果自动检测被禁用，直接返回
    if (systemConfig && !systemConfig.auto_check_enabled) {
      return NextResponse.json({ 
        message: 'Auto check is disabled',
        checked: 0 
      });
    }

    const notifyOnRecovery = systemConfig?.notify_on_recovery ?? true;
    const globalInterval = systemConfig?.global_check_interval ?? 5;

    // 获取所有主机
    const hosts = db.prepare(`SELECT * FROM hosts`).all() as Host[];

    if (!hosts || hosts.length === 0) {
      return NextResponse.json({ message: 'No hosts to check', checked: 0 });
    }

    // 筛选需要检测的主机（根据各自的检测间隔）
    const now = new Date();
    const hostsToCheck = hosts.filter((host) => {
      const interval = host.check_interval || globalInterval;
      const lastCheck = host.last_check_time ? new Date(host.last_check_time) : null;
      
      if (!lastCheck) return true; // 从未检测过
      
      const timeSinceLastCheck = now.getTime() - lastCheck.getTime();
      const intervalMs = interval * 60 * 1000; // 转换为毫秒
      
      return timeSinceLastCheck >= intervalMs;
    });

    if (hostsToCheck.length === 0) {
      return NextResponse.json({ 
        message: 'No hosts due for check',
        checked: 0 
      });
    }

    // 执行批量 ping 检测
    const pingResults = await pingMultipleHosts(
      hostsToCheck.map(h => ({ id: h.id, ipAddress: h.ip_address }))
    );

    const historyRecords: { host_id: number; is_online: number; response_time: number | null; check_time: string }[] = [];
    const offlineNotifications: { hostName: string; ipAddress: string; consecutiveFailures: number; threshold: number }[] = [];
    const recoveryNotifications: { hostName: string; ipAddress: string; offlineDuration: string }[] = [];

    const nowStr = formatDateTime();

    for (const host of hostsToCheck) {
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
        nowStr,
        result.responseTime,
        consecutiveFailures,
        nowStr,
        host.id
      );

      // 记录历史
      historyRecords.push({
        host_id: host.id,
        is_online: result.isOnline ? 1 : 0,
        response_time: result.responseTime,
        check_time: nowStr,
      });

      // 离线告警
      if (!result.isOnline && consecutiveFailures === threshold) {
        offlineNotifications.push({
          hostName: host.name,
          ipAddress: host.ip_address,
          consecutiveFailures,
          threshold,
        });
      }

      // 恢复通知
      if (result.isOnline && !wasOnline && notifyOnRecovery) {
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
      sendNotification(offlineNotifications, recoveryNotifications).catch(console.error);
    }

    return NextResponse.json({
      success: true,
      checked: hostsToCheck.length,
      offlineCount: offlineNotifications.length,
      recoveryCount: recoveryNotifications.length,
    });
  } catch (error) {
    console.error('Cron check error:', error);
    return NextResponse.json(
      { error: 'Failed to run scheduled check' },
      { status: 500 }
    );
  }
}
