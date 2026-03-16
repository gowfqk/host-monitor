export interface Host {
  id: number;
  name: string;
  ip_address: string;
  description: string | null;
  is_online: boolean;
  last_check_time: string | null;
  last_response_time: number | null;
  alert_threshold: number;
  consecutive_failures: number;
  check_interval: number;
  created_at: string;
  updated_at: string | null;
}

export interface HostStatusHistory {
  id: number;
  host_id: number;
  is_online: boolean;
  response_time: number | null;
  check_time: string;
}

export type NotificationType = 'wechat' | 'email' | 'telegram';

export interface NotificationConfig {
  id: number;
  name: string;
  type: NotificationType;
  is_enabled: boolean;
  // 企业微信
  webhook_url: string | null;
  // 邮件
  smtp_host: string | null;
  smtp_port: number | null;
  smtp_user: string | null;
  smtp_password: string | null;
  from_email: string | null;
  to_emails: string | null;
  // Telegram
  bot_token: string | null;
  chat_id: string | null;
  created_at: string;
  updated_at: string | null;
}

export interface SystemConfig {
  id: number | null;
  auto_check_enabled: boolean;
  global_check_interval: number;
  notify_on_recovery: boolean;
}

export interface StatisticsSummary {
  totalHosts: number;
  onlineHosts: number;
  offlineHosts: number;
  averageOnlineRate: number;
}

export interface HostStat {
  id: number;
  name: string;
  ipAddress: string;
  isOnline: boolean;
  totalChecks: number;
  onlineChecks: number;
  onlineRate: number;
}

export interface StatisticsData {
  period: string;
  startDate: string;
  endDate: string;
  summary: StatisticsSummary;
  hostStats: HostStat[];
}
