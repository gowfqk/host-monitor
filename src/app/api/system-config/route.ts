import { NextRequest, NextResponse } from 'next/server';
import { getDb, formatDateTime } from '@/storage/database/sqlite-client';
import type { SystemConfig } from '@/storage/database/types';

// GET - 获取系统配置
export async function GET() {
  try {
    const db = getDb();
    const config = db.prepare(`
      SELECT * FROM system_config LIMIT 1
    `).get() as SystemConfig | undefined;

    // 如果没有配置，返回默认配置
    if (!config) {
      return NextResponse.json({
        data: {
          id: null,
          auto_check_enabled: true,
          global_check_interval: 5,
          notify_on_recovery: true,
        }
      });
    }

    return NextResponse.json({ data: config });
  } catch (error) {
    return NextResponse.json(
      { error: 'Failed to fetch system config' },
      { status: 500 }
    );
  }
}

// POST - 创建或更新系统配置
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const db = getDb();

    // 检查是否已有配置
    const existing = db.prepare(`SELECT id FROM system_config LIMIT 1`).get() as { id: number } | undefined;

    if (existing) {
      // 更新现有配置
      db.prepare(`
        UPDATE system_config SET
          auto_check_enabled = ?,
          global_check_interval = ?,
          notify_on_recovery = ?,
          updated_at = ?
        WHERE id = ?
      `).run(
        body.autoCheckEnabled !== false ? 1 : 0,
        body.globalCheckInterval ?? 5,
        body.notifyOnRecovery !== false ? 1 : 0,
        formatDateTime(),
        existing.id
      );

      const updatedConfig = db.prepare(`SELECT * FROM system_config WHERE id = ?`).get(existing.id) as SystemConfig;
      return NextResponse.json({ data: updatedConfig });
    } else {
      // 创建新配置
      const result = db.prepare(`
        INSERT INTO system_config (auto_check_enabled, global_check_interval, notify_on_recovery, created_at)
        VALUES (?, ?, ?, ?)
      `).run(
        body.autoCheckEnabled !== false ? 1 : 0,
        body.globalCheckInterval ?? 5,
        body.notifyOnRecovery !== false ? 1 : 0,
        formatDateTime()
      );

      const newConfig = db.prepare(`SELECT * FROM system_config WHERE id = ?`).get(result.lastInsertRowid) as SystemConfig;
      return NextResponse.json({ data: newConfig });
    }
  } catch (error) {
    if (error instanceof Error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    return NextResponse.json(
      { error: 'Failed to save system config' },
      { status: 500 }
    );
  }
}
