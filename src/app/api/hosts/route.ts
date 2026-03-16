import { NextRequest, NextResponse } from 'next/server';
import { getDb, formatDateTime } from '@/storage/database/sqlite-client';
import type { Host } from '@/storage/database/types';

// 初始化调度器（首次调用时启动）
let schedulerInitialized = false;
async function ensureSchedulerStarted() {
  if (!schedulerInitialized) {
    schedulerInitialized = true;
    try {
      const { startScheduler } = await import('@/lib/scheduler');
      startScheduler();
    } catch (error) {
      console.error('Failed to start scheduler:', error);
    }
  }
}

interface CreateHostBody {
  name: string;
  ipAddress?: string;
  ip_address?: string;
  description?: string;
  alertThreshold?: number;
  alert_threshold?: number;
  checkInterval?: number;
  check_interval?: number;
}

// GET - 获取所有主机
export async function GET() {
  try {
    // 确保调度器已启动
    ensureSchedulerStarted();
    
    const db = getDb();
    const hosts = db.prepare(`
      SELECT * FROM hosts ORDER BY created_at DESC
    `).all() as Host[];

    return NextResponse.json({ data: hosts });
  } catch (error) {
    return NextResponse.json(
      { error: 'Failed to fetch hosts' },
      { status: 500 }
    );
  }
}

// POST - 创建新主机
export async function POST(request: NextRequest) {
  try {
    const body = await request.json() as CreateHostBody;
    const db = getDb();
    
    // 兼容驼峰和下划线命名
    const name = body.name;
    const ipAddress = body.ipAddress || body.ip_address;
    const description = body.description || null;
    const alertThreshold = body.alertThreshold || body.alert_threshold || 3;
    const checkInterval = body.checkInterval || body.check_interval || 5;

    if (!name || !ipAddress) {
      return NextResponse.json({ error: '请填写主机名称和 IP 地址' }, { status: 400 });
    }
    
    const now = formatDateTime();
    const result = db.prepare(`
      INSERT INTO hosts (name, ip_address, description, is_online, alert_threshold, check_interval, created_at)
      VALUES (?, ?, ?, 0, ?, ?, ?)
    `).run(
      name,
      ipAddress,
      description,
      alertThreshold,
      checkInterval,
      now
    );

    const newHost = db.prepare(`
      SELECT * FROM hosts WHERE id = ?
    `).get(result.lastInsertRowid) as Host;

    return NextResponse.json({ data: newHost }, { status: 201 });
  } catch (error) {
    if (error instanceof Error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    return NextResponse.json(
      { error: 'Failed to create host' },
      { status: 500 }
    );
  }
}
