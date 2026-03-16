import { NextRequest, NextResponse } from 'next/server';
import { getDb } from '@/storage/database/sqlite-client';
import type { HostStatusHistory } from '@/storage/database/types';

// GET - 获取主机状态历史记录
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const searchParams = request.nextUrl.searchParams;
    const limit = parseInt(searchParams.get('limit') || '100');
    const offset = parseInt(searchParams.get('offset') || '0');

    const db = getDb();
    
    const history = db.prepare(`
      SELECT * FROM host_status_history 
      WHERE host_id = ? 
      ORDER BY check_time DESC 
      LIMIT ? OFFSET ?
    `).all(parseInt(id), limit, offset) as HostStatusHistory[];

    return NextResponse.json({ data: history });
  } catch (error) {
    return NextResponse.json(
      { error: 'Failed to fetch host history' },
      { status: 500 }
    );
  }
}
