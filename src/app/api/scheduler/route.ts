import { NextResponse } from 'next/server';
import { getSchedulerStatus } from '@/lib/scheduler';

/**
 * 获取调度器状态
 * 用于调试和监控自动检测功能
 */
export async function GET() {
  const status = getSchedulerStatus();
  return NextResponse.json({
    success: true,
    scheduler: status,
    message: status.running 
      ? `调度器运行中，每分钟检查一次是否需要检测` 
      : '调度器未运行',
  });
}

/**
 * 手动启动调度器
 */
export async function POST() {
  try {
    const { startScheduler } = await import('@/lib/scheduler');
    startScheduler();
    return NextResponse.json({
      success: true,
      message: '调度器已启动',
    });
  } catch (error) {
    return NextResponse.json({
      success: false,
      message: `启动失败: ${error instanceof Error ? error.message : '未知错误'}`,
    }, { status: 500 });
  }
}
