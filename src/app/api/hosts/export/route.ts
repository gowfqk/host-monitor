import { NextResponse } from 'next/server';
import { getDb } from '@/storage/database/sqlite-client';
import type { Host } from '@/storage/database/types';

// GET - 导出主机列表
export async function GET() {
  try {
    const db = getDb();
    const hosts = db.prepare(`
      SELECT name, ip_address, description FROM hosts ORDER BY created_at DESC
    `).all() as Pick<Host, 'name' | 'ip_address' | 'description'>[];

    return NextResponse.json({
      exportedAt: new Date().toISOString(),
      hosts,
    });
  } catch (error) {
    return NextResponse.json(
      { error: 'Failed to export hosts' },
      { status: 500 }
    );
  }
}
