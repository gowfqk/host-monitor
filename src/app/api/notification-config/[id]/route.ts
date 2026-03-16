import { NextRequest, NextResponse } from 'next/server';
import { getDb, formatDateTime } from '@/storage/database/sqlite-client';
import { sendTestNotification } from '@/lib/notification-service';
import type { NotificationConfig } from '@/storage/database/types';

// GET - 获取单个通知配置
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const db = getDb();
    const config = db.prepare(`
      SELECT * FROM notification_config WHERE id = ?
    `).get(parseInt(id)) as NotificationConfig | undefined;

    if (!config) {
      return NextResponse.json({ error: 'Config not found' }, { status: 404 });
    }

    return NextResponse.json({ data: config });
  } catch (error) {
    return NextResponse.json(
      { error: 'Failed to fetch notification config' },
      { status: 500 }
    );
  }
}

// PUT - 更新通知配置
export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const body = await request.json();
    const db = getDb();
    
    // 检查配置是否存在
    const existing = db.prepare(`SELECT id FROM notification_config WHERE id = ?`).get(parseInt(id));
    if (!existing) {
      return NextResponse.json({ error: 'Config not found' }, { status: 404 });
    }

    // 构建更新语句
    const updates: string[] = [];
    const values: (string | number | null)[] = [];
    
    if (body.name !== undefined) {
      updates.push('name = ?');
      values.push(body.name);
    }
    if (body.type !== undefined) {
      updates.push('type = ?');
      values.push(body.type);
    }
    if (body.isEnabled !== undefined) {
      updates.push('is_enabled = ?');
      values.push(body.isEnabled ? 1 : 0);
    }
    if (body.webhookUrl !== undefined) {
      updates.push('webhook_url = ?');
      values.push(body.webhookUrl);
    }
    if (body.smtpHost !== undefined) {
      updates.push('smtp_host = ?');
      values.push(body.smtpHost);
    }
    if (body.smtpPort !== undefined) {
      updates.push('smtp_port = ?');
      values.push(body.smtpPort);
    }
    if (body.smtpUser !== undefined) {
      updates.push('smtp_user = ?');
      values.push(body.smtpUser);
    }
    if (body.smtpPassword !== undefined) {
      updates.push('smtp_password = ?');
      values.push(body.smtpPassword);
    }
    if (body.fromEmail !== undefined) {
      updates.push('from_email = ?');
      values.push(body.fromEmail);
    }
    if (body.toEmails !== undefined) {
      updates.push('to_emails = ?');
      values.push(body.toEmails);
    }
    if (body.botToken !== undefined) {
      updates.push('bot_token = ?');
      values.push(body.botToken);
    }
    if (body.chatId !== undefined) {
      updates.push('chat_id = ?');
      values.push(body.chatId);
    }
    
    updates.push('updated_at = ?');
    values.push(formatDateTime());
    values.push(parseInt(id));

    db.prepare(`
      UPDATE notification_config SET ${updates.join(', ')} WHERE id = ?
    `).run(...values);

    const updatedConfig = db.prepare(`SELECT * FROM notification_config WHERE id = ?`).get(parseInt(id)) as NotificationConfig;
    return NextResponse.json({ data: updatedConfig });
  } catch (error) {
    if (error instanceof Error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    return NextResponse.json(
      { error: 'Failed to update notification config' },
      { status: 500 }
    );
  }
}

// DELETE - 删除通知配置
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const db = getDb();
    
    const result = db.prepare(`DELETE FROM notification_config WHERE id = ?`).run(parseInt(id));
    
    if (result.changes === 0) {
      return NextResponse.json({ error: 'Config not found' }, { status: 404 });
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    return NextResponse.json(
      { error: 'Failed to delete notification config' },
      { status: 500 }
    );
  }
}

// POST - 测试通知
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const db = getDb();
    
    const config = db.prepare(`
      SELECT * FROM notification_config WHERE id = ?
    `).get(parseInt(id)) as NotificationConfig | undefined;

    if (!config) {
      return NextResponse.json({ success: false, message: '配置不存在' }, { status: 404 });
    }

    const result = await sendTestNotification(config);
    return NextResponse.json(result);
  } catch (error) {
    return NextResponse.json(
      { success: false, message: `发送失败: ${error instanceof Error ? error.message : '未知错误'}` },
      { status: 500 }
    );
  }
}
