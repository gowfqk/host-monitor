import { NextRequest, NextResponse } from 'next/server';
import { getDb, formatDateTime } from '@/storage/database/sqlite-client';
import type { Host } from '@/storage/database/types';

interface UpdateHostBody {
  name?: string;
  ipAddress?: string;
  ip_address?: string;
  description?: string | null;
  alertThreshold?: number;
  alert_threshold?: number;
  checkInterval?: number;
  check_interval?: number;
}

// GET - 获取单个主机
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const db = getDb();
    const host = db.prepare(`
      SELECT * FROM hosts WHERE id = ?
    `).get(parseInt(id)) as Host | undefined;

    if (!host) {
      return NextResponse.json({ error: 'Host not found' }, { status: 404 });
    }

    return NextResponse.json({ data: host });
  } catch (error) {
    return NextResponse.json(
      { error: 'Failed to fetch host' },
      { status: 500 }
    );
  }
}

// PUT - 更新主机
export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const body = await request.json() as UpdateHostBody;
    const db = getDb();
    
    // 检查主机是否存在
    const existing = db.prepare(`SELECT id FROM hosts WHERE id = ?`).get(parseInt(id));
    if (!existing) {
      return NextResponse.json({ error: 'Host not found' }, { status: 404 });
    }

    // 构建更新语句（兼容驼峰和下划线命名）
    const updates: string[] = [];
    const values: (string | number | null)[] = [];
    
    const name = body.name;
    const ipAddress = body.ipAddress || body.ip_address;
    const description = body.description;
    const alertThreshold = body.alertThreshold || body.alert_threshold;
    const checkInterval = body.checkInterval || body.check_interval;
    
    if (name !== undefined) {
      updates.push('name = ?');
      values.push(name);
    }
    if (ipAddress !== undefined) {
      updates.push('ip_address = ?');
      values.push(ipAddress);
    }
    if (description !== undefined) {
      updates.push('description = ?');
      values.push(description);
    }
    if (alertThreshold !== undefined) {
      updates.push('alert_threshold = ?');
      values.push(alertThreshold);
    }
    if (checkInterval !== undefined) {
      updates.push('check_interval = ?');
      values.push(checkInterval);
    }
    
    updates.push('updated_at = ?');
    values.push(formatDateTime());
    values.push(parseInt(id));

    db.prepare(`
      UPDATE hosts SET ${updates.join(', ')} WHERE id = ?
    `).run(...values);

    const updatedHost = db.prepare(`SELECT * FROM hosts WHERE id = ?`).get(parseInt(id)) as Host;
    return NextResponse.json({ data: updatedHost });
  } catch (error) {
    if (error instanceof Error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    return NextResponse.json(
      { error: 'Failed to update host' },
      { status: 500 }
    );
  }
}

// DELETE - 删除主机
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const db = getDb();
    
    const result = db.prepare(`DELETE FROM hosts WHERE id = ?`).run(parseInt(id));
    
    if (result.changes === 0) {
      return NextResponse.json({ error: 'Host not found' }, { status: 404 });
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    return NextResponse.json(
      { error: 'Failed to delete host' },
      { status: 500 }
    );
  }
}
