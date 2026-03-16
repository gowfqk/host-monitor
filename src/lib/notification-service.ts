import { getDb, formatDateTime } from '@/storage/database/sqlite-client';
import type { NotificationConfig, Host } from '@/storage/database/types';
import nodemailer from 'nodemailer';

interface HostNotification {
  hostName: string;
  ipAddress: string;
}

interface OfflineNotification extends HostNotification {
  consecutiveFailures: number;
  threshold: number;
}

interface RecoveryNotification extends HostNotification {
  offlineDuration?: string;
}

/**
 * 发送通知（支持多种通知方式）
 */
export async function sendNotification(
  offlineHosts: OfflineNotification[],
  recoveryHosts: RecoveryNotification[] = []
): Promise<void> {
  try {
    const db = getDb();

    // 获取启用的通知配置
    const configs = db.prepare(`
      SELECT * FROM notification_config WHERE is_enabled = 1
    `).all() as NotificationConfig[];

    if (!configs || configs.length === 0) {
      console.log('No enabled notification configs found');
      return;
    }

    // 并行发送所有类型的通知
    const sendPromises = configs.map(async (config) => {
      try {
        await sendNotificationByType(config, offlineHosts, recoveryHosts);
      } catch (error) {
        console.error(`Error sending ${config.type} notification:`, error);
      }
    });

    await Promise.all(sendPromises);
  } catch (error) {
    console.error('Error in sendNotification:', error);
  }
}

/**
 * 根据配置类型发送通知
 */
async function sendNotificationByType(
  config: NotificationConfig,
  offlineHosts: OfflineNotification[],
  recoveryHosts: RecoveryNotification[]
): Promise<void> {
  switch (config.type) {
    case 'wechat':
      await sendWeChatNotification(config, offlineHosts, recoveryHosts);
      break;
    case 'email':
      await sendEmailNotification(config, offlineHosts, recoveryHosts);
      break;
    case 'telegram':
      await sendTelegramNotification(config, offlineHosts, recoveryHosts);
      break;
    default:
      console.warn(`Unknown notification type: ${config.type}`);
  }
}

/**
 * 发送企业微信通知
 */
async function sendWeChatNotification(
  config: NotificationConfig,
  offlineHosts: OfflineNotification[],
  recoveryHosts: RecoveryNotification[]
): Promise<void> {
  if (!config.webhook_url) return;

  const message = {
    msgtype: 'markdown',
    markdown: {
      content: formatWeChatMessage(offlineHosts, recoveryHosts),
    },
  };

  const response = await fetch(config.webhook_url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(message),
  });

  if (!response.ok) {
    throw new Error(`WeChat notification failed: ${response.statusText}`);
  }
}

/**
 * 格式化企业微信消息
 */
function formatWeChatMessage(
  offlineHosts: OfflineNotification[],
  recoveryHosts: RecoveryNotification[]
): string {
  const timestamp = new Date().toLocaleString('zh-CN', { timeZone: 'Asia/Shanghai' });
  let content = `## 📊 主机状态监控报告\n\n**检测时间：** ${timestamp}\n\n---\n\n`;

  if (offlineHosts.length > 0) {
    content += `### ⚠️ 离线告警 (${offlineHosts.length}台)\n\n`;
    for (const host of offlineHosts) {
      content += `> **${host.hostName}** (${host.ipAddress})\n`;
      content += `> 连续失败: ${host.consecutiveFailures}/${host.threshold} 次\n\n`;
    }
  }

  if (recoveryHosts.length > 0) {
    content += `### ✅ 恢复通知 (${recoveryHosts.length}台)\n\n`;
    for (const host of recoveryHosts) {
      content += `> **${host.hostName}** (${host.ipAddress})`;
      if (host.offlineDuration) {
        content += ` - 离线时长: ${host.offlineDuration}`;
      }
      content += '\n\n';
    }
  }

  if (offlineHosts.length === 0 && recoveryHosts.length === 0) {
    content += '所有主机运行正常 ✓\n';
  }

  return content;
}

/**
 * 发送邮件通知
 */
async function sendEmailNotification(
  config: NotificationConfig,
  offlineHosts: OfflineNotification[],
  recoveryHosts: RecoveryNotification[]
): Promise<void> {
  // 检查必要的 SMTP 配置
  if (!config.smtp_host || !config.smtp_user || !config.smtp_password || !config.to_emails) {
    console.warn('Email notification skipped: missing SMTP configuration');
    return;
  }

  // 创建邮件传输器
  const transporter = nodemailer.createTransport({
    host: config.smtp_host,
    port: config.smtp_port || 465,
    secure: (config.smtp_port || 465) === 465, // true for 465, false for other ports
    auth: {
      user: config.smtp_user,
      pass: config.smtp_password,
    },
  });

  // 准备邮件内容
  const mailOptions = {
    from: config.from_email || config.smtp_user,
    to: config.to_emails.split(',').map((e) => e.trim()),
    subject: formatEmailSubject(offlineHosts, recoveryHosts),
    html: formatEmailHtml(offlineHosts, recoveryHosts),
  };

  // 发送邮件
  await transporter.sendMail(mailOptions);
}

/**
 * 格式化邮件主题
 */
function formatEmailSubject(
  offlineHosts: OfflineNotification[],
  recoveryHosts: RecoveryNotification[]
): string {
  const parts: string[] = ['主机监控告警'];
  
  if (offlineHosts.length > 0) {
    parts.push(`${offlineHosts.length}台离线`);
  }
  if (recoveryHosts.length > 0) {
    parts.push(`${recoveryHosts.length}台恢复`);
  }
  
  return parts.join(' - ');
}

/**
 * 格式化邮件 HTML 内容
 */
function formatEmailHtml(
  offlineHosts: OfflineNotification[],
  recoveryHosts: RecoveryNotification[]
): string {
  const timestamp = new Date().toLocaleString('zh-CN', { timeZone: 'Asia/Shanghai' });
  
  let html = `
    <html>
    <head>
      <style>
        body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; }
        .container { max-width: 600px; margin: 0 auto; padding: 20px; }
        .header { background: #1a1a2e; color: white; padding: 20px; border-radius: 8px 8px 0 0; }
        .content { background: #f8f9fa; padding: 20px; border-radius: 0 0 8px 8px; }
        .alert { background: #fee; border-left: 4px solid #dc3545; padding: 12px; margin: 10px 0; }
        .recovery { background: #efe; border-left: 4px solid #28a745; padding: 12px; margin: 10px 0; }
        .host-name { font-weight: bold; color: #333; }
        .host-ip { color: #666; }
        .timestamp { color: #888; font-size: 14px; }
      </style>
    </head>
    <body>
      <div class="container">
        <div class="header">
          <h1 style="margin:0;">📊 主机状态监控报告</h1>
          <p class="timestamp" style="margin: 10px 0 0 0;">检测时间：${timestamp}</p>
        </div>
        <div class="content">
  `;

  if (offlineHosts.length > 0) {
    html += `<h2>⚠️ 离线告警 (${offlineHosts.length}台)</h2>`;
    for (const host of offlineHosts) {
      html += `
        <div class="alert">
          <span class="host-name">${host.hostName}</span>
          <span class="host-ip">(${host.ipAddress})</span><br>
          <small>连续失败: ${host.consecutiveFailures}/${host.threshold} 次</small>
        </div>
      `;
    }
  }

  if (recoveryHosts.length > 0) {
    html += `<h2>✅ 恢复通知 (${recoveryHosts.length}台)</h2>`;
    for (const host of recoveryHosts) {
      html += `
        <div class="recovery">
          <span class="host-name">${host.hostName}</span>
          <span class="host-ip">(${host.ipAddress})</span>
          ${host.offlineDuration ? `<br><small>离线时长: ${host.offlineDuration}</small>` : ''}
        </div>
      `;
    }
  }

  if (offlineHosts.length === 0 && recoveryHosts.length === 0) {
    html += `<p>✅ 所有主机运行正常</p>`;
  }

  html += `
        </div>
      </div>
    </body>
    </html>
  `;

  return html;
}

/**
 * 发送 Telegram 通知
 */
async function sendTelegramNotification(
  config: NotificationConfig,
  offlineHosts: OfflineNotification[],
  recoveryHosts: RecoveryNotification[]
): Promise<void> {
  if (!config.bot_token || !config.chat_id) return;

  const message = formatTelegramMessage(offlineHosts, recoveryHosts);
  
  const url = `https://api.telegram.org/bot${config.bot_token}/sendMessage`;
  
  const response = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      chat_id: config.chat_id,
      text: message,
      parse_mode: 'Markdown',
    }),
  });

  if (!response.ok) {
    throw new Error(`Telegram notification failed: ${response.statusText}`);
  }
}

/**
 * 格式化 Telegram 消息
 */
function formatTelegramMessage(
  offlineHosts: OfflineNotification[],
  recoveryHosts: RecoveryNotification[]
): string {
  const timestamp = new Date().toLocaleString('zh-CN', { timeZone: 'Asia/Shanghai' });
  let message = `📊 *主机状态监控报告*\n⏰ ${timestamp}\n\n`;

  if (offlineHosts.length > 0) {
    message += `⚠️ *离线告警 (${offlineHosts.length}台)*\n`;
    for (const host of offlineHosts) {
      message += `• *${host.hostName}* (${host.ipAddress})\n`;
      message += `  连续失败: ${host.consecutiveFailures}/${host.threshold} 次\n`;
    }
    message += '\n';
  }

  if (recoveryHosts.length > 0) {
    message += `✅ *恢复通知 (${recoveryHosts.length}台)*\n`;
    for (const host of recoveryHosts) {
      message += `• *${host.hostName}* (${host.ipAddress})`;
      if (host.offlineDuration) {
        message += ` - 离线 ${host.offlineDuration}`;
      }
      message += '\n';
    }
    message += '\n';
  }

  if (offlineHosts.length === 0 && recoveryHosts.length === 0) {
    message += '✅ 所有主机运行正常\n';
  }

  return message;
}

/**
 * 计算离线时长
 */
export function calculateOfflineDuration(lastOnlineTime: Date): string {
  const now = new Date();
  const diffMs = now.getTime() - lastOnlineTime.getTime();
  
  const hours = Math.floor(diffMs / (1000 * 60 * 60));
  const minutes = Math.floor((diffMs % (1000 * 60 * 60)) / (1000 * 60));
  
  if (hours > 0) {
    return `${hours}小时${minutes}分钟`;
  }
  return `${minutes}分钟`;
}

/**
 * 发送测试通知
 */
export async function sendTestNotification(config: NotificationConfig): Promise<{ success: boolean; message: string }> {
  try {
    switch (config.type) {
      case 'wechat': {
        if (!config.webhook_url) {
          return { success: false, message: '请配置 Webhook URL' };
        }
        const response = await fetch(config.webhook_url, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            msgtype: 'text',
            text: { content: '【测试通知】主机监控系统通知测试成功！' },
          }),
        });
        return { 
          success: response.ok, 
          message: response.ok ? '测试通知发送成功' : '发送失败，请检查 Webhook URL' 
        };
      }
      
      case 'email': {
        // 检查 SMTP 配置
        if (!config.smtp_host || !config.smtp_user || !config.smtp_password || !config.to_emails) {
          return { success: false, message: '请配置 SMTP 服务器、用户名、密码和收件人地址' };
        }
        
        try {
          // 创建邮件传输器
          const transporter = nodemailer.createTransport({
            host: config.smtp_host,
            port: config.smtp_port || 465,
            secure: (config.smtp_port || 465) === 465,
            auth: {
              user: config.smtp_user,
              pass: config.smtp_password,
            },
          });

          // 发送测试邮件
          await transporter.sendMail({
            from: config.from_email || config.smtp_user,
            to: config.to_emails.split(',').map((e) => e.trim()),
            subject: '【测试通知】主机监控系统',
            html: `
              <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
                <h1 style="color: #28a745;">✅ 测试成功</h1>
                <p>主机监控系统邮件通知功能正常工作！</p>
                <hr style="border: none; border-top: 1px solid #eee; margin: 20px 0;">
                <p style="color: #888; font-size: 14px;">发送时间: ${new Date().toLocaleString('zh-CN', { timeZone: 'Asia/Shanghai' })}</p>
              </div>
            `,
          });
          
          return { success: true, message: '测试邮件发送成功' };
        } catch (emailError) {
          return { 
            success: false, 
            message: `发送失败: ${emailError instanceof Error ? emailError.message : 'SMTP 配置错误'}` 
          };
        }
      }
      
      case 'telegram': {
        if (!config.bot_token || !config.chat_id) {
          return { success: false, message: '请配置 Bot Token 和 Chat ID' };
        }
        const url = `https://api.telegram.org/bot${config.bot_token}/sendMessage`;
        const response = await fetch(url, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            chat_id: config.chat_id,
            text: '✅ *测试通知*\n\n主机监控系统通知功能正常工作！',
            parse_mode: 'Markdown',
          }),
        });
        return { 
          success: response.ok, 
          message: response.ok ? 'Telegram 测试通知发送成功' : '发送失败，请检查 Bot Token 和 Chat ID' 
        };
      }
      
      default:
        return { success: false, message: '未知的通知类型' };
    }
  } catch (error) {
    return { success: false, message: `发送失败: ${error instanceof Error ? error.message : '未知错误'}` };
  }
}
