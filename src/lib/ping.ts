import { exec } from 'child_process';
import { promisify } from 'util';

const execAsync = promisify(exec);

export interface PingResult {
  isOnline: boolean;
  responseTime: number | null;
  error?: string;
}

/**
 * 执行 ping 命令检测主机在线状态
 * @param ipAddress IP 地址或主机名
 * @param timeout 超时时间（秒），默认 5 秒
 */
export async function pingHost(
  ipAddress: string,
  timeout: number = 5
): Promise<PingResult> {
  try {
    // 根据操作系统选择 ping 命令参数
    const isWindows = process.platform === 'win32';
    const countFlag = isWindows ? '-n' : '-c';
    const timeoutFlag = isWindows ? '-w' : '-W';
    const timeoutValue = isWindows ? timeout * 1000 : timeout;
    
    const command = `ping ${countFlag} 1 ${timeoutFlag} ${timeoutValue} ${ipAddress}`;
    
    const { stdout, stderr } = await execAsync(command, {
      timeout: (timeout + 1) * 1000, // 给命令执行多一点时间
    });
    
    const output = stdout || stderr;
    
    // 解析响应时间
    let responseTime: number | null = null;
    
    if (isWindows) {
      // Windows ping 输出格式：time=XXms 或 time<1ms
      const timeMatch = output.match(/time[<=](\d+)ms/i);
      if (timeMatch) {
        responseTime = parseInt(timeMatch[1]);
      }
    } else {
      // Linux/Mac ping 输出格式：time=XX.X ms
      const timeMatch = output.match(/time=(\d+\.?\d*)\s*ms/i);
      if (timeMatch) {
        responseTime = Math.round(parseFloat(timeMatch[1]));
      }
    }
    
    // 判断是否在线
    const isOnline = !output.toLowerCase().includes('unreachable') &&
                     !output.toLowerCase().includes('timed out') &&
                     !output.toLowerCase().includes('timeout') &&
                     !output.toLowerCase().includes('100% packet loss');
    
    return {
      isOnline,
      responseTime,
    };
  } catch (error) {
    // ping 命令失败通常意味着主机不可达
    return {
      isOnline: false,
      responseTime: null,
      error: error instanceof Error ? error.message : 'Ping failed',
    };
  }
}

/**
 * 批量检测多个主机
 */
export async function pingMultipleHosts(
  hosts: Array<{ id: number; ipAddress: string }>
): Promise<Map<number, PingResult>> {
  const results = new Map<number, PingResult>();
  
  // 并行执行所有 ping 检测
  const promises = hosts.map(async (host) => {
    const result = await pingHost(host.ipAddress);
    results.set(host.id, result);
    return { hostId: host.id, result };
  });
  
  await Promise.all(promises);
  
  return results;
}
