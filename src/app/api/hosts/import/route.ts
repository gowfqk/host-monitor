import { NextRequest, NextResponse } from 'next/server';
import { getDb, formatDateTime } from '@/storage/database/sqlite-client';
import { z } from 'zod';

const importHostSchema = z.object({
  name: z.string().min(1),
  ipAddress: z.string().min(1),
  description: z.string().optional(),
});

const importSchema = z.object({
  hosts: z.array(importHostSchema),
  mode: z.enum(['merge', 'replace']).default('merge'),
});

// POST - 导入主机列表
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { hosts: importedHosts, mode } = importSchema.parse(body);

    if (!importedHosts || importedHosts.length === 0) {
      return NextResponse.json({ error: 'No hosts to import' }, { status: 400 });
    }

    const db = getDb();

    // 如果是替换模式，先删除所有现有主机
    if (mode === 'replace') {
      db.prepare(`DELETE FROM hosts`).run();
    }

    // 插入新主机
    const now = formatDateTime();
    const insertStmt = db.prepare(`
      INSERT INTO hosts (name, ip_address, description, is_online, created_at)
      VALUES (?, ?, ?, 0, ?)
    `);

    let imported = 0;
    for (const host of importedHosts) {
      insertStmt.run(host.name, host.ipAddress, host.description || null, now);
      imported++;
    }

    return NextResponse.json({
      success: true,
      imported,
      mode,
    });
  } catch (error) {
    if (error instanceof Error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    return NextResponse.json(
      { error: 'Failed to import hosts' },
      { status: 500 }
    );
  }
}
