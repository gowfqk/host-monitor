/**
 * Next.js Instrumentation Hook
 * 
 * 在服务器启动时初始化定时检测服务
 */
export async function register() {
  // 只在 Node.js 运行时执行
  if (process.env.NEXT_RUNTIME === 'nodejs') {
    console.log('[Instrumentation] Server starting, initializing scheduler...');
    
    try {
      // 动态导入避免在客户端执行
      const { startScheduler } = await import('./src/lib/scheduler');
      startScheduler();
      console.log('[Instrumentation] Scheduler initialized');
    } catch (error) {
      console.error('[Instrumentation] Failed to start scheduler:', error);
    }
  }
}
