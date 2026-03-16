/**
 * 内部定时检测服务
 * 
 * 使用 Node.js setInterval 实现自动检测，无需外部 cron 服务
 */

import { getDb, formatDateTime } from '@/storage/database/sqlite-client';
import { pingMultipleHosts } from '@/lib/ping';
import { sendNotification, calculateOfflineDuration } from '@/lib/notification-service';
import type { Host, SystemConfig } from '@/storage/database/types';

let checkInterval: NodeJS.Timeout | null = null;
let isChecking = false;

/**
 * 执行检测
 */
async function runCheck(): Promise<void> {
  if (isChecking) {
    console.log('[Scheduler] Previous check still running, skipping...');
    return;
  }

  isChecking = true;
  console.log('[Scheduler] Starting scheduled check...');

  try {
    const db = getDb();

    // 获取系统配置
    const systemConfig = db.prepare(`SELECT * FROM system_config LIMIT 1`).get() as SystemConfig | undefined;

    // 如果自动检测被禁用，跳过
    if (systemConfig && !systemConfig.auto_check_enabled) {
      console.log('[Scheduler] Auto check is disabled');
      return;
    }

    const notifyOnRecovery = systemConfig?.notify_on_recovery ?? true;
    const globalInterval = systemConfig?.global_check_interval ?? 5;

    // 获取所有主机
    const hosts = db.prepare(`SELECT * FROM hosts`).all() as Host[];

    if (!hosts || hosts.length === 0) {
      console.log('[Scheduler] No hosts to check');
      return;
    }

    // 筛选需要检测的主机（根据各自的检测间隔）
    const now = new Date();
    const hostsToCheck = hosts.filter((host) => {
      const interval = host.check_interval || globalInterval;
      const lastCheck = host.last_check_time ? new Date(host.last_check_time) : null;
      
      if (!lastCheck) return true;
      
      const timeSinceLastCheck = now.getTime() - lastCheck.getTime();
      const intervalMs = interval * 60 * 1000;
      
      return timeSinceLastCheck >= intervalMs;
    });

    if (hostsToCheck.length === 0) {
      console.log('[Scheduler] No hosts due for check');
      return;
    }

    console.log(`[Scheduler] Checking ${hostsToCheck.length} hosts...`);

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

      if (!result.isOnline) {
        consecutiveFailures += 1;
      } else {
        consecutiveFailures = 0;
      }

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

      historyRecords.push({
        host_id: host.id,
        is_online: result.isOnline ? 1 : 0,
        response_time: result.responseTime,
        check_time: nowStr,
      });

      if (!result.isOnline && consecutiveFailures === threshold) {
        offlineNotifications.push({
          hostName: host.name,
          ipAddress: host.ip_address,
          consecutiveFailures,
          threshold,
        });
      }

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
      console.log(`[Scheduler] Sending notifications: ${offlineNotifications.length} offline, ${recoveryNotifications.length} recovery`);
      sendNotification(offlineNotifications, recoveryNotifications).catch(console.error);
    }

    console.log(`[Scheduler] Check completed: ${hostsToCheck.length} hosts checked`);
  } catch (error) {
    console.error('[Scheduler] Check error:', error);
  } finally {
    isChecking = false;
  }
}

/**
 * 启动定时检测
 */
export function startScheduler(): void {
  if (checkInterval) {
    console.log('[Scheduler] Already running');
    return;
  }

  // 每分钟检查一次是否需要执行检测
  checkInterval = setInterval(() => {
    runCheck().catch(console.error);
  }, 60 * 1000); // 1 分钟

  console.log('[Scheduler] Started - checking every minute');

  // 启动后立即执行一次检测
  setTimeout(() => {
    runCheck().catch(console.error);
  }, 5000); // 5 秒后执行首次检测
}

/**
 * 停止定时检测
 */
export function stopScheduler(): void {
  if (checkInterval) {
    clearInterval(checkInterval);
    checkInterval = null;
    console.log('[Scheduler] Stopped');
  }
}

/**
 * 获取调度器状态
 */
export function getSchedulerStatus(): { running: boolean; isChecking: boolean } {
  return {
    running: checkInterval !== null,
    isChecking,
  };
}
