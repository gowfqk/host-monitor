import { NextRequest, NextResponse } from 'next/server';
import { getDb, formatDateTime } from '@/storage/database/sqlite-client';
import type { NotificationConfig, NotificationType } from '@/storage/database/types';

// GET - 获取所有通知配置
export async function GET() {
  try {
    const db = getDb();
    const configs = db.prepare(`
      SELECT * FROM notification_config ORDER BY created_at DESC
    `).all() as NotificationConfig[];

    return NextResponse.json({ data: configs });
  } catch (error) {
    return NextResponse.json(
      { error: 'Failed to fetch notification configs' },
      { status: 500 }
    );
  }
}

// POST - 创建新的通知配置
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const db = getDb();
    
    const now = formatDateTime();
    const result = db.prepare(`
      INSERT INTO notification_config (
        name, type, is_enabled, webhook_url, 
        smtp_host, smtp_port, smtp_user, smtp_password, from_email, to_emails,
        bot_token, chat_id, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      body.name || 'default',
      body.type || 'wechat',
      body.isEnabled !== false ? 1 : 0,
      body.webhookUrl || null,
      body.smtpHost || null,
      body.smtpPort || null,
      body.smtpUser || null,
      body.smtpPassword || null,
      body.fromEmail || null,
      body.toEmails || null,
      body.botToken || null,
      body.chatId || null,
      now
    );

    const newConfig = db.prepare(`
      SELECT * FROM notification_config WHERE id = ?
    `).get(result.lastInsertRowid) as NotificationConfig;

    return NextResponse.json({ data: newConfig }, { status: 201 });
  } catch (error) {
    if (error instanceof Error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    return NextResponse.json(
      { error: 'Failed to create notification config' },
      { status: 500 }
    );
  }
}
