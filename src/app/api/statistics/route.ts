import { NextRequest, NextResponse } from 'next/server';
import { getDb } from '@/storage/database/sqlite-client';
import type { Host, HostStatusHistory } from '@/storage/database/types';

// GET - 获取统计数据
export async function GET(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams;
    const period = searchParams.get('period') || '24h'; // 24h, 7d, 30d

    const db = getDb();

    // 计算时间范围
    const now = new Date();
    let startDate: Date;
    
    switch (period) {
      case '7d':
        startDate = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
        break;
      case '30d':
        startDate = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
        break;
      case '24h':
      default:
        startDate = new Date(now.getTime() - 24 * 60 * 60 * 1000);
        break;
    }

    // 获取所有主机
    const hosts = db.prepare(`
      SELECT id, name, ip_address, is_online FROM hosts
    `).all() as Pick<Host, 'id' | 'name' | 'ip_address' | 'is_online'>[];

    // 获取时间范围内的历史记录
    const history = db.prepare(`
      SELECT host_id, is_online, check_time 
      FROM host_status_history 
      WHERE check_time >= ?
      ORDER BY check_time ASC
    `).all(startDate.toISOString()) as Pick<HostStatusHistory, 'host_id' | 'is_online' | 'check_time'>[];

    // 计算每个主机的在线率
    const hostStats = hosts.map((host) => {
      const hostHistory = history.filter((h) => h.host_id === host.id);
      const totalChecks = hostHistory.length;
      const onlineChecks = hostHistory.filter((h) => h.is_online).length;
      const onlineRate = totalChecks > 0 ? (onlineChecks / totalChecks) * 100 : 0;

      return {
        id: host.id,
        name: host.name,
        ipAddress: host.ip_address,
        isOnline: host.is_online,
        totalChecks,
        onlineChecks,
        onlineRate: Math.round(onlineRate * 100) / 100,
      };
    });

    // 计算总体统计
    const totalHosts = hostStats.length;
    const onlineHosts = hostStats.filter((h) => h.isOnline).length;
    const offlineHosts = totalHosts - onlineHosts;
    const averageOnlineRate = totalHosts > 0
      ? hostStats.reduce((sum, h) => sum + h.onlineRate, 0) / totalHosts
      : 0;

    return NextResponse.json({
      period,
      startDate: startDate.toISOString(),
      endDate: now.toISOString(),
      summary: {
        totalHosts,
        onlineHosts,
        offlineHosts,
        averageOnlineRate: Math.round(averageOnlineRate * 100) / 100,
      },
      hostStats,
    });
  } catch (error) {
    console.error('Statistics error:', error);
    return NextResponse.json(
      { error: 'Failed to get statistics' },
      { status: 500 }
    );
  }
}
