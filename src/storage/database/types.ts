// 数据库类型定义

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
  webhook_url: string | null;
  smtp_host: string | null;
  smtp_port: number | null;
  smtp_user: string | null;
  smtp_password: string | null;
  from_email: string | null;
  to_emails: string | null;
  bot_token: string | null;
  chat_id: string | null;
  created_at: string;
  updated_at: string | null;
}

export interface SystemConfig {
  id: number;
  auto_check_enabled: boolean;
  global_check_interval: number;
  notify_on_recovery: boolean;
  created_at: string;
  updated_at: string | null;
}

// Insert/Update 类型
export interface InsertHost {
  name: string;
  ip_address: string;
  description?: string | null;
  alert_threshold?: number;
  check_interval?: number;
}

export interface UpdateHost {
  name?: string;
  ip_address?: string;
  description?: string | null;
  alert_threshold?: number;
  check_interval?: number;
}

export interface InsertNotificationConfig {
  name: string;
  type: NotificationType;
  is_enabled?: boolean;
  webhook_url?: string | null;
  smtp_host?: string | null;
  smtp_port?: number | null;
  smtp_user?: string | null;
  smtp_password?: string | null;
  from_email?: string | null;
  to_emails?: string | null;
  bot_token?: string | null;
  chat_id?: string | null;
}

export interface UpdateNotificationConfig {
  name?: string;
  type?: NotificationType;
  is_enabled?: boolean;
  webhook_url?: string | null;
  smtp_host?: string | null;
  smtp_port?: number | null;
  smtp_user?: string | null;
  smtp_password?: string | null;
  from_email?: string | null;
  to_emails?: string | null;
  bot_token?: string | null;
  chat_id?: string | null;
}

export interface UpdateSystemConfig {
  auto_check_enabled?: boolean;
  global_check_interval?: number;
  notify_on_recovery?: boolean;
}
