'use client';

import { useState, useEffect, useCallback } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Switch } from '@/components/ui/switch';
import { Slider } from '@/components/ui/slider';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { toast } from 'sonner';
import {
  Monitor,
  Plus,
  Settings,
  BarChart3,
  Download,
  Upload,
  MoreVertical,
  Trash2,
  Edit,
  RefreshCw,
  Wifi,
  WifiOff,
  Bell,
  BellOff,
  Clock,
  Search,
  AlertTriangle,
  MessageSquare,
  Mail,
  Send,
} from 'lucide-react';
import type { Host, NotificationConfig, NotificationType, StatisticsData, SystemConfig } from '@/types';

// 响应时间颜色映射
function getResponseTimeColor(time: number | null): string {
  if (time === null) return 'text-muted-foreground';
  if (time < 100) return 'text-green-500';
  if (time < 300) return 'text-yellow-500';
  if (time < 500) return 'text-orange-500';
  return 'text-red-500';
}

// 格式化响应时间
function formatResponseTime(time: number | null): string {
  if (time === null) return '-';
  if (time < 1) return '<1ms';
  return `${time}ms`;
}

// 获取通知类型图标和名称
function getNotificationTypeInfo(type: NotificationType) {
  switch (type) {
    case 'wechat':
      return { icon: MessageSquare, name: '企业微信', color: 'text-green-500' };
    case 'email':
      return { icon: Mail, name: '邮件', color: 'text-blue-500' };
    case 'telegram':
      return { icon: Send, name: 'Telegram', color: 'text-sky-500' };
    default:
      return { icon: Bell, name: '未知', color: 'text-gray-500' };
  }
}

export default function Home() {
  const [hosts, setHosts] = useState<Host[]>([]);
  const [notificationConfigs, setNotificationConfigs] = useState<NotificationConfig[]>([]);
  const [statistics, setStatistics] = useState<StatisticsData | null>(null);
  const [systemConfig, setSystemConfig] = useState<SystemConfig | null>(null);
  const [loading, setLoading] = useState(false);
  const [checking, setChecking] = useState(false);
  
  // 筛选状态
  const [statusFilter, setStatusFilter] = useState<'all' | 'online' | 'offline'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  
  // 主机对话框状态
  const [hostDialogOpen, setHostDialogOpen] = useState(false);
  const [editingHost, setEditingHost] = useState<Host | null>(null);
  const [hostForm, setHostForm] = useState({ 
    name: '', 
    ipAddress: '', 
    description: '',
    alertThreshold: 3,
    checkInterval: 5,
  });
  
  // 通知配置对话框状态
  const [notificationDialogOpen, setNotificationDialogOpen] = useState(false);
  const [editingNotification, setEditingNotification] = useState<NotificationConfig | null>(null);
  const [notificationType, setNotificationType] = useState<NotificationType>('wechat');
  const [notificationForm, setNotificationForm] = useState<{
    name: string;
    isEnabled: boolean;
    // 企业微信
    webhookUrl: string;
    // 邮件
    smtpHost: string;
    smtpPort: number;
    smtpUser: string;
    smtpPassword: string;
    fromEmail: string;
    toEmails: string;
    // Telegram
    botToken: string;
    chatId: string;
  }>({
    name: '',
    isEnabled: true,
    webhookUrl: '',
    smtpHost: '',
    smtpPort: 587,
    smtpUser: '',
    smtpPassword: '',
    fromEmail: '',
    toEmails: '',
    botToken: '',
    chatId: '',
  });
  
  // 系统配置对话框状态
  const [systemConfigDialogOpen, setSystemConfigDialogOpen] = useState(false);
  
  // 统计周期
  const [statsPeriod, setStatsPeriod] = useState<'24h' | '7d' | '30d'>('24h');

  // 获取主机列表
  const fetchHosts = useCallback(async () => {
    try {
      const res = await fetch('/api/hosts');
      const data = await res.json();
      if (data.data) {
        setHosts(data.data);
      }
    } catch (error) {
      toast.error('获取主机列表失败');
    }
  }, []);

  // 获取通知配置
  const fetchNotificationConfigs = useCallback(async () => {
    try {
      const res = await fetch('/api/notification-config');
      const data = await res.json();
      if (data.data) {
        setNotificationConfigs(data.data);
      }
    } catch (error) {
      toast.error('获取通知配置失败');
    }
  }, []);

  // 获取统计数据
  const fetchStatistics = useCallback(async () => {
    try {
      const res = await fetch(`/api/statistics?period=${statsPeriod}`);
      const data = await res.json();
      setStatistics(data);
    } catch (error) {
      toast.error('获取统计数据失败');
    }
  }, [statsPeriod]);

  // 获取系统配置
  const fetchSystemConfig = useCallback(async () => {
    try {
      const res = await fetch('/api/system-config');
      const data = await res.json();
      setSystemConfig(data.data);
    } catch (error) {
      toast.error('获取系统配置失败');
    }
  }, []);

  useEffect(() => {
    fetchHosts();
    fetchNotificationConfigs();
    fetchStatistics();
    fetchSystemConfig();
  }, [fetchHosts, fetchNotificationConfigs, fetchStatistics, fetchSystemConfig]);

  // 检测所有主机
  const checkAllHosts = async () => {
    setChecking(true);
    try {
      const res = await fetch('/api/hosts/check', { method: 'POST' });
      const data = await res.json();
      if (data.success) {
        const msg = `检测完成，共检测 ${data.checked} 台主机`;
        if (data.offlineCount > 0 || data.recoveryCount > 0) {
          toast.success(`${msg}，${data.offlineCount} 台离线告警，${data.recoveryCount} 台恢复`);
        } else {
          toast.success(msg);
        }
        await fetchHosts();
        await fetchStatistics();
      } else {
        toast.error(data.error || '检测失败');
      }
    } catch (error) {
      toast.error('检测失败');
    } finally {
      setChecking(false);
    }
  };

  // 添加/编辑主机
  const handleSaveHost = async () => {
    if (!hostForm.name || !hostForm.ipAddress) {
      toast.error('请填写主机名称和 IP 地址');
      return;
    }

    setLoading(true);
    try {
      const url = editingHost ? `/api/hosts/${editingHost.id}` : '/api/hosts';
      const method = editingHost ? 'PUT' : 'POST';
      
      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: hostForm.name,
          ipAddress: hostForm.ipAddress,
          description: hostForm.description,
          alertThreshold: hostForm.alertThreshold,
          checkInterval: hostForm.checkInterval,
        }),
      });

      const data = await res.json();
      if (data.data) {
        toast.success(editingHost ? '主机更新成功' : '主机添加成功');
        setHostDialogOpen(false);
        setHostForm({ name: '', ipAddress: '', description: '', alertThreshold: 3, checkInterval: 5 });
        setEditingHost(null);
        await fetchHosts();
      } else {
        toast.error(data.error || '操作失败');
      }
    } catch (error) {
      toast.error('操作失败');
    } finally {
      setLoading(false);
    }
  };

  // 删除主机
  const handleDeleteHost = async (id: number) => {
    try {
      const res = await fetch(`/api/hosts/${id}`, { method: 'DELETE' });
      const data = await res.json();
      if (data.success) {
        toast.success('主机删除成功');
        await fetchHosts();
        await fetchStatistics();
      } else {
        toast.error(data.error || '删除失败');
      }
    } catch (error) {
      toast.error('删除失败');
    }
  };

  // 打开编辑主机对话框
  const openEditHostDialog = (host: Host) => {
    setEditingHost(host);
    setHostForm({
      name: host.name,
      ipAddress: host.ip_address,
      description: host.description || '',
      alertThreshold: host.alert_threshold || 3,
      checkInterval: host.check_interval || 5,
    });
    setHostDialogOpen(true);
  };

  // 验证通知表单
  const validateNotificationForm = (): string | null => {
    if (!notificationForm.name) {
      return '请填写配置名称';
    }
    
    switch (notificationType) {
      case 'wechat':
        if (!notificationForm.webhookUrl) {
          return '请填写企业微信 Webhook URL';
        }
        break;
      case 'email':
        if (!notificationForm.smtpHost || !notificationForm.smtpUser || !notificationForm.smtpPassword) {
          return '请填写 SMTP 服务器、用户名和密码';
        }
        if (!notificationForm.toEmails) {
          return '请填写收件人邮箱';
        }
        break;
      case 'telegram':
        if (!notificationForm.botToken || !notificationForm.chatId) {
          return '请填写 Bot Token 和 Chat ID';
        }
        break;
    }
    
    return null;
  };

  // 添加/编辑通知配置
  const handleSaveNotification = async () => {
    const validationError = validateNotificationForm();
    if (validationError) {
      toast.error(validationError);
      return;
    }

    setLoading(true);
    try {
      const url = editingNotification 
        ? `/api/notification-config/${editingNotification.id}` 
        : '/api/notification-config';
      const method = editingNotification ? 'PUT' : 'POST';
      
      const body: Record<string, unknown> = {
        name: notificationForm.name,
        type: notificationType,
        isEnabled: notificationForm.isEnabled,
      };
      
      // 根据类型添加不同配置
      switch (notificationType) {
        case 'wechat':
          body.webhookUrl = notificationForm.webhookUrl;
          break;
        case 'email':
          body.smtpHost = notificationForm.smtpHost;
          body.smtpPort = notificationForm.smtpPort;
          body.smtpUser = notificationForm.smtpUser;
          body.smtpPassword = notificationForm.smtpPassword;
          body.fromEmail = notificationForm.fromEmail;
          body.toEmails = notificationForm.toEmails;
          break;
        case 'telegram':
          body.botToken = notificationForm.botToken;
          body.chatId = notificationForm.chatId;
          break;
      }
      
      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });

      const data = await res.json();
      if (data.data) {
        toast.success(editingNotification ? '配置更新成功' : '配置添加成功');
        setNotificationDialogOpen(false);
        resetNotificationForm();
        setEditingNotification(null);
        await fetchNotificationConfigs();
      } else {
        toast.error(data.error || '操作失败');
      }
    } catch (error) {
      toast.error('操作失败');
    } finally {
      setLoading(false);
    }
  };

  // 重置通知表单
  const resetNotificationForm = () => {
    setNotificationType('wechat');
    setNotificationForm({
      name: '',
      isEnabled: true,
      webhookUrl: '',
      smtpHost: '',
      smtpPort: 465,
      smtpUser: '',
      smtpPassword: '',
      fromEmail: '',
      toEmails: '',
      botToken: '',
      chatId: '',
    });
  };

  // 打开编辑通知对话框
  const openEditNotificationDialog = (config: NotificationConfig) => {
    setEditingNotification(config);
    setNotificationType(config.type);
    setNotificationForm({
      name: config.name,
      isEnabled: config.is_enabled,
      webhookUrl: config.webhook_url || '',
      smtpHost: config.smtp_host || '',
      smtpPort: config.smtp_port || 465,
      smtpUser: config.smtp_user || '',
      smtpPassword: config.smtp_password || '',
      fromEmail: config.from_email || '',
      toEmails: config.to_emails || '',
      botToken: config.bot_token || '',
      chatId: config.chat_id || '',
    });
    setNotificationDialogOpen(true);
  };

  // 删除通知配置
  const handleDeleteNotification = async (id: number) => {
    try {
      const res = await fetch(`/api/notification-config/${id}`, { method: 'DELETE' });
      const data = await res.json();
      if (data.success) {
        toast.success('配置删除成功');
        await fetchNotificationConfigs();
      } else {
        toast.error(data.error || '删除失败');
      }
    } catch (error) {
      toast.error('删除失败');
    }
  };

  // 测试通知
  const handleTestNotification = async (id: number) => {
    try {
      const res = await fetch(`/api/notification-config/${id}`, { method: 'POST' });
      const data = await res.json();
      if (data.success) {
        toast.success(data.message || '测试通知发送成功');
      } else {
        toast.error(data.message || '测试通知发送失败');
      }
    } catch (error) {
      toast.error('测试通知发送失败');
    }
  };

  // 保存系统配置
  const handleSaveSystemConfig = async () => {
    if (!systemConfig) return;
    
    setLoading(true);
    try {
      const res = await fetch('/api/system-config', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          autoCheckEnabled: systemConfig.auto_check_enabled,
          globalCheckInterval: systemConfig.global_check_interval,
          notifyOnRecovery: systemConfig.notify_on_recovery,
        }),
      });

      const data = await res.json();
      if (data.data) {
        toast.success('系统配置保存成功');
        setSystemConfigDialogOpen(false);
      } else {
        toast.error(data.error || '保存失败');
      }
    } catch (error) {
      toast.error('保存失败');
    } finally {
      setLoading(false);
    }
  };

  // 导出主机
  const handleExport = async () => {
    try {
      const res = await fetch('/api/hosts/export');
      const data = await res.json();
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `hosts-${new Date().toISOString().split('T')[0]}.json`;
      a.click();
      URL.revokeObjectURL(url);
      toast.success('导出成功');
    } catch (error) {
      toast.error('导出失败');
    }
  };

  // 导入主机
  const handleImport = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    try {
      const text = await file.text();
      const data = JSON.parse(text);
      
      if (!data.hosts || !Array.isArray(data.hosts)) {
        toast.error('无效的导入文件');
        return;
      }

      const res = await fetch('/api/hosts/import', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ hosts: data.hosts, mode: 'merge' }),
      });

      const result = await res.json();
      if (result.success) {
        toast.success(`成功导入 ${result.imported} 台主机`);
        await fetchHosts();
      } else {
        toast.error(result.error || '导入失败');
      }
    } catch (error) {
      toast.error('导入失败');
    }
  };

  // 筛选主机
  const filteredHosts = hosts.filter((host) => {
    // 状态筛选
    if (statusFilter === 'online' && !host.is_online) return false;
    if (statusFilter === 'offline' && host.is_online) return false;
    
    // 搜索筛选
    if (searchQuery) {
      const query = searchQuery.toLowerCase();
      return (
        host.name.toLowerCase().includes(query) ||
        host.ip_address.toLowerCase().includes(query) ||
        (host.description?.toLowerCase().includes(query) ?? false)
      );
    }
    
    return true;
  });

  const onlineCount = hosts.filter(h => h.is_online).length;
  const offlineCount = hosts.length - onlineCount;

  return (
    <div className="min-h-screen bg-background">
      <div className="container mx-auto p-6">
        <div className="mb-8">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-3xl font-bold flex items-center gap-2">
                <Monitor className="h-8 w-8" />
                主机监控系统
              </h1>
            </div>
            <Button variant="outline" onClick={() => setSystemConfigDialogOpen(true)}>
              <Settings className="h-4 w-4 mr-2" />
              系统设置
            </Button>
          </div>
        </div>

        {/* 统计卡片 */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-6">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">总主机数</CardTitle>
              <Monitor className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{hosts.length}</div>
            </CardContent>
          </Card>
          <Card 
            className="cursor-pointer hover:border-green-500 transition-colors"
            onClick={() => setStatusFilter(statusFilter === 'online' ? 'all' : 'online')}
          >
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">在线主机</CardTitle>
              <Wifi className="h-4 w-4 text-green-500" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-green-500">{onlineCount}</div>
            </CardContent>
          </Card>
          <Card 
            className="cursor-pointer hover:border-red-500 transition-colors"
            onClick={() => setStatusFilter(statusFilter === 'offline' ? 'all' : 'offline')}
          >
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">离线主机</CardTitle>
              <WifiOff className="h-4 w-4 text-red-500" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-red-500">{offlineCount}</div>
              {offlineCount > 0 && (
                <p className="text-xs text-muted-foreground mt-1">点击筛选离线主机</p>
              )}
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">平均在线率</CardTitle>
              <BarChart3 className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">
                {statistics?.summary.averageOnlineRate.toFixed(1) || 0}%
              </div>
            </CardContent>
          </Card>
        </div>

        {/* 功能标签页 */}
        <Tabs defaultValue="hosts" className="space-y-4">
          <TabsList>
            <TabsTrigger value="hosts">主机管理</TabsTrigger>
            <TabsTrigger value="statistics">在线率统计</TabsTrigger>
            <TabsTrigger value="notifications">通知配置</TabsTrigger>
          </TabsList>

          {/* 主机管理 */}
          <TabsContent value="hosts">
            <Card>
              <CardHeader>
                <div className="flex items-center justify-between">
                  <CardTitle>主机列表</CardTitle>
                  <div className="flex gap-2">
                    {/* 快速筛选按钮 */}
                    {offlineCount > 0 && (
                      <Button 
                        variant="destructive" 
                        size="sm"
                        onClick={() => setStatusFilter(statusFilter === 'offline' ? 'all' : 'offline')}
                      >
                        <AlertTriangle className="h-4 w-4 mr-2" />
                        {statusFilter === 'offline' ? '显示全部' : `${offlineCount} 台离线`}
                      </Button>
                    )}
                    <Button onClick={checkAllHosts} disabled={checking}>
                      <RefreshCw className={`h-4 w-4 mr-2 ${checking ? 'animate-spin' : ''}`} />
                      {checking ? '检测中...' : '立即检测'}
                    </Button>
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button variant="outline">
                          <MoreVertical className="h-4 w-4" />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent>
                        <DropdownMenuItem onClick={handleExport}>
                          <Download className="h-4 w-4 mr-2" />
                          导出主机
                        </DropdownMenuItem>
                        <DropdownMenuItem onClick={() => document.getElementById('import-input')?.click()}>
                          <Upload className="h-4 w-4 mr-2" />
                          导入主机
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                    <input
                      id="import-input"
                      type="file"
                      accept=".json"
                      className="hidden"
                      onChange={handleImport}
                    />
                    <Dialog open={hostDialogOpen} onOpenChange={setHostDialogOpen}>
                      <DialogTrigger asChild>
                        <Button onClick={() => {
                          setEditingHost(null);
                          setHostForm({ name: '', ipAddress: '', description: '', alertThreshold: 3, checkInterval: 5 });
                        }}>
                          <Plus className="h-4 w-4 mr-2" />
                          添加主机
                        </Button>
                      </DialogTrigger>
                      <DialogContent className="max-w-md">
                        <DialogHeader>
                          <DialogTitle>{editingHost ? '编辑主机' : '添加主机'}</DialogTitle>
                          <DialogDescription>
                            {editingHost ? '修改主机信息' : '添加一台新的监控主机'}
                          </DialogDescription>
                        </DialogHeader>
                        <div className="space-y-4">
                          <div className="space-y-2">
                            <Label htmlFor="name">主机名称</Label>
                            <Input
                              id="name"
                              value={hostForm.name}
                              onChange={(e) => setHostForm({ ...hostForm, name: e.target.value })}
                              placeholder="例如：Web 服务器"
                            />
                          </div>
                          <div className="space-y-2">
                            <Label htmlFor="ipAddress">IP 地址</Label>
                            <Input
                              id="ipAddress"
                              value={hostForm.ipAddress}
                              onChange={(e) => setHostForm({ ...hostForm, ipAddress: e.target.value })}
                              placeholder="例如：192.168.1.1"
                            />
                          </div>
                          <div className="space-y-2">
                            <Label htmlFor="description">描述（可选）</Label>
                            <Textarea
                              id="description"
                              value={hostForm.description}
                              onChange={(e) => setHostForm({ ...hostForm, description: e.target.value })}
                              placeholder="主机用途说明"
                            />
                          </div>
                          <div className="space-y-2">
                            <Label>告警阈值：连续 {hostForm.alertThreshold} 次失败后告警</Label>
                            <Slider
                              value={[hostForm.alertThreshold]}
                              onValueChange={([value]) => setHostForm({ ...hostForm, alertThreshold: value })}
                              min={1}
                              max={10}
                              step={1}
                            />
                            <p className="text-xs text-muted-foreground">避免网络抖动导致的误报</p>
                          </div>
                          <div className="space-y-2">
                            <Label>检测间隔：每 {hostForm.checkInterval} 分钟</Label>
                            <Slider
                              value={[hostForm.checkInterval]}
                              onValueChange={([value]) => setHostForm({ ...hostForm, checkInterval: value })}
                              min={1}
                              max={60}
                              step={1}
                            />
                          </div>
                        </div>
                        <DialogFooter>
                          <Button variant="outline" onClick={() => setHostDialogOpen(false)}>
                            取消
                          </Button>
                          <Button onClick={handleSaveHost} disabled={loading}>
                            {loading ? '保存中...' : '保存'}
                          </Button>
                        </DialogFooter>
                      </DialogContent>
                    </Dialog>
                  </div>
                </div>
                {/* 搜索栏 */}
                <div className="flex gap-2 mt-4">
                  <div className="relative flex-1">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                    <Input
                      placeholder="搜索主机名称、IP 或描述..."
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      className="pl-9"
                    />
                  </div>
                  <div className="flex gap-1">
                    <Button
                      variant={statusFilter === 'all' ? 'default' : 'outline'}
                      size="sm"
                      onClick={() => setStatusFilter('all')}
                    >
                      全部
                    </Button>
                    <Button
                      variant={statusFilter === 'online' ? 'default' : 'outline'}
                      size="sm"
                      onClick={() => setStatusFilter('online')}
                    >
                      在线
                    </Button>
                    <Button
                      variant={statusFilter === 'offline' ? 'default' : 'outline'}
                      size="sm"
                      onClick={() => setStatusFilter('offline')}
                    >
                      离线
                    </Button>
                  </div>
                </div>
              </CardHeader>
              <CardContent>
                {filteredHosts.length === 0 ? (
                  <div className="text-center py-8 text-muted-foreground">
                    {hosts.length === 0 
                      ? '暂无主机，点击上方"添加主机"按钮开始监控'
                      : '没有符合筛选条件的主机'}
                  </div>
                ) : (
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>状态</TableHead>
                        <TableHead>主机名称</TableHead>
                        <TableHead>IP 地址</TableHead>
                        <TableHead>响应时间</TableHead>
                        <TableHead>连续失败</TableHead>
                        <TableHead>最后检测时间</TableHead>
                        <TableHead className="text-right">操作</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {filteredHosts.map((host) => (
                        <TableRow key={host.id} className={!host.is_online ? 'bg-red-50 dark:bg-red-950/20' : ''}>
                          <TableCell>
                            <Badge variant={host.is_online ? 'default' : 'destructive'}>
                              {host.is_online ? (
                                <><Wifi className="h-3 w-3 mr-1" />在线</>
                              ) : (
                                <><WifiOff className="h-3 w-3 mr-1" />离线</>
                              )}
                            </Badge>
                          </TableCell>
                          <TableCell className="font-medium">{host.name}</TableCell>
                          <TableCell>{host.ip_address}</TableCell>
                          <TableCell>
                            <span className={getResponseTimeColor(host.last_response_time)}>
                              {formatResponseTime(host.last_response_time)}
                            </span>
                          </TableCell>
                          <TableCell>
                            {host.consecutive_failures > 0 ? (
                              <span className={host.consecutive_failures >= host.alert_threshold ? 'text-red-500 font-bold' : 'text-yellow-500'}>
                                {host.consecutive_failures}/{host.alert_threshold}
                              </span>
                            ) : (
                              <span className="text-muted-foreground">0</span>
                            )}
                          </TableCell>
                          <TableCell>
                            {host.last_check_time 
                              ? new Date(host.last_check_time).toLocaleString('zh-CN')
                              : '-'}
                          </TableCell>
                          <TableCell className="text-right">
                            <DropdownMenu>
                              <DropdownMenuTrigger asChild>
                                <Button variant="ghost" size="sm">
                                  <MoreVertical className="h-4 w-4" />
                                </Button>
                              </DropdownMenuTrigger>
                              <DropdownMenuContent>
                                <DropdownMenuItem onClick={() => openEditHostDialog(host)}>
                                  <Edit className="h-4 w-4 mr-2" />
                                  编辑
                                </DropdownMenuItem>
                                <AlertDialog>
                                  <AlertDialogTrigger asChild>
                                    <DropdownMenuItem onSelect={(e) => e.preventDefault()}>
                                      <Trash2 className="h-4 w-4 mr-2" />
                                      删除
                                    </DropdownMenuItem>
                                  </AlertDialogTrigger>
                                  <AlertDialogContent>
                                    <AlertDialogHeader>
                                      <AlertDialogTitle>确认删除</AlertDialogTitle>
                                      <AlertDialogDescription>
                                        确定要删除主机 "{host.name}" 吗？此操作无法撤销。
                                      </AlertDialogDescription>
                                    </AlertDialogHeader>
                                    <AlertDialogFooter>
                                      <AlertDialogCancel>取消</AlertDialogCancel>
                                      <AlertDialogAction onClick={() => handleDeleteHost(host.id)}>
                                        删除
                                      </AlertDialogAction>
                                    </AlertDialogFooter>
                                  </AlertDialogContent>
                                </AlertDialog>
                              </DropdownMenuContent>
                            </DropdownMenu>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          {/* 在线率统计 */}
          <TabsContent value="statistics">
            <Card>
              <CardHeader>
                <div className="flex items-center justify-between">
                  <CardTitle>在线率统计</CardTitle>
                  <div className="flex gap-2">
                    <Button
                      variant={statsPeriod === '24h' ? 'default' : 'outline'}
                      size="sm"
                      onClick={() => setStatsPeriod('24h')}
                    >
                      24 小时
                    </Button>
                    <Button
                      variant={statsPeriod === '7d' ? 'default' : 'outline'}
                      size="sm"
                      onClick={() => setStatsPeriod('7d')}
                    >
                      7 天
                    </Button>
                    <Button
                      variant={statsPeriod === '30d' ? 'default' : 'outline'}
                      size="sm"
                      onClick={() => setStatsPeriod('30d')}
                    >
                      30 天
                    </Button>
                  </div>
                </div>
              </CardHeader>
              <CardContent>
                {!statistics || statistics.hostStats.length === 0 ? (
                  <div className="text-center py-8 text-muted-foreground">
                    暂无统计数据，请先添加主机并执行检测
                  </div>
                ) : (
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>主机名称</TableHead>
                        <TableHead>IP 地址</TableHead>
                        <TableHead>当前状态</TableHead>
                        <TableHead>检测次数</TableHead>
                        <TableHead>在线次数</TableHead>
                        <TableHead>在线率</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {statistics.hostStats.map((stat) => (
                        <TableRow key={stat.id}>
                          <TableCell className="font-medium">{stat.name}</TableCell>
                          <TableCell>{stat.ipAddress}</TableCell>
                          <TableCell>
                            <Badge variant={stat.isOnline ? 'default' : 'destructive'}>
                              {stat.isOnline ? '在线' : '离线'}
                            </Badge>
                          </TableCell>
                          <TableCell>{stat.totalChecks}</TableCell>
                          <TableCell>{stat.onlineChecks}</TableCell>
                          <TableCell>
                            <div className="flex items-center gap-2">
                              <div className="w-24 h-2 bg-secondary rounded-full overflow-hidden">
                                <div
                                  className="h-full bg-primary transition-all"
                                  style={{ width: `${stat.onlineRate}%` }}
                                />
                              </div>
                              <span className="text-sm font-medium">{stat.onlineRate.toFixed(1)}%</span>
                            </div>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          {/* 通知配置 */}
          <TabsContent value="notifications">
            <Card>
              <CardHeader>
                <div className="flex items-center justify-between">
                  <div>
                    <CardTitle>通知配置</CardTitle>
                    <CardDescription>
                      支持企业微信、邮件、Telegram 等多种通知方式
                    </CardDescription>
                  </div>
                  <Dialog open={notificationDialogOpen} onOpenChange={setNotificationDialogOpen}>
                    <DialogTrigger asChild>
                      <Button onClick={() => {
                        setEditingNotification(null);
                        resetNotificationForm();
                      }}>
                        <Plus className="h-4 w-4 mr-2" />
                        添加配置
                      </Button>
                    </DialogTrigger>
                    <DialogContent className="max-w-lg">
                      <DialogHeader>
                        <DialogTitle>
                          {editingNotification ? '编辑通知配置' : '添加通知配置'}
                        </DialogTitle>
                        <DialogDescription>
                          选择通知方式并配置相关参数
                        </DialogDescription>
                      </DialogHeader>
                      <div className="space-y-4">
                        <div className="space-y-2">
                          <Label htmlFor="notifyName">配置名称</Label>
                          <Input
                            id="notifyName"
                            value={notificationForm.name}
                            onChange={(e) => setNotificationForm({ ...notificationForm, name: e.target.value })}
                            placeholder="例如：运维告警群"
                          />
                        </div>
                        
                        <div className="space-y-2">
                          <Label>通知方式</Label>
                          <Select value={notificationType} onValueChange={(v) => setNotificationType(v as NotificationType)}>
                            <SelectTrigger>
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="wechat">
                                <div className="flex items-center gap-2">
                                  <MessageSquare className="h-4 w-4 text-green-500" />
                                  企业微信
                                </div>
                              </SelectItem>
                              <SelectItem value="email">
                                <div className="flex items-center gap-2">
                                  <Mail className="h-4 w-4 text-blue-500" />
                                  邮件
                                </div>
                              </SelectItem>
                              <SelectItem value="telegram">
                                <div className="flex items-center gap-2">
                                  <Send className="h-4 w-4 text-sky-500" />
                                  Telegram
                                </div>
                              </SelectItem>
                            </SelectContent>
                          </Select>
                        </div>

                        {/* 企业微信配置 */}
                        {notificationType === 'wechat' && (
                          <div className="space-y-2">
                            <Label htmlFor="webhookUrl">Webhook URL</Label>
                            <Input
                              id="webhookUrl"
                              value={notificationForm.webhookUrl}
                              onChange={(e) => setNotificationForm({ ...notificationForm, webhookUrl: e.target.value })}
                              placeholder="https://qyapi.weixin.qq.com/cgi-bin/webhook/send?key=xxx"
                            />
                            <p className="text-xs text-muted-foreground">
                              在企业微信群中添加机器人获取 Webhook URL
                            </p>
                          </div>
                        )}

                        {/* 邮件配置 */}
                        {notificationType === 'email' && (
                          <>
                            <div className="space-y-2">
                              <Label htmlFor="smtpHost">SMTP 服务器</Label>
                              <Input
                                id="smtpHost"
                                value={notificationForm.smtpHost}
                                onChange={(e) => setNotificationForm({ ...notificationForm, smtpHost: e.target.value })}
                                placeholder="smtp.qq.com 或 smtp.gmail.com"
                              />
                            </div>
                            <div className="space-y-2">
                              <Label htmlFor="smtpPort">SMTP 端口</Label>
                              <Input
                                id="smtpPort"
                                type="number"
                                value={notificationForm.smtpPort}
                                onChange={(e) => setNotificationForm({ ...notificationForm, smtpPort: parseInt(e.target.value) || 465 })}
                                placeholder="465 (SSL) 或 587 (TLS)"
                              />
                              <p className="text-xs text-muted-foreground">
                                465 为 SSL 加密，587 为 TLS 加密
                              </p>
                            </div>
                            <div className="space-y-2">
                              <Label htmlFor="smtpUser">SMTP 用户名</Label>
                              <Input
                                id="smtpUser"
                                value={notificationForm.smtpUser}
                                onChange={(e) => setNotificationForm({ ...notificationForm, smtpUser: e.target.value })}
                                placeholder="your@email.com"
                              />
                            </div>
                            <div className="space-y-2">
                              <Label htmlFor="smtpPassword">SMTP 密码/授权码</Label>
                              <Input
                                id="smtpPassword"
                                type="password"
                                value={notificationForm.smtpPassword}
                                onChange={(e) => setNotificationForm({ ...notificationForm, smtpPassword: e.target.value })}
                                placeholder="邮箱密码或授权码"
                              />
                              <p className="text-xs text-muted-foreground">
                                QQ邮箱、163邮箱等需使用授权码而非登录密码
                              </p>
                            </div>
                            <div className="space-y-2">
                              <Label htmlFor="fromEmail">发件人邮箱</Label>
                              <Input
                                id="fromEmail"
                                value={notificationForm.fromEmail}
                                onChange={(e) => setNotificationForm({ ...notificationForm, fromEmail: e.target.value })}
                                placeholder="noreply@example.com"
                              />
                            </div>
                            <div className="space-y-2">
                              <Label htmlFor="toEmails">收件人邮箱</Label>
                              <Input
                                id="toEmails"
                                value={notificationForm.toEmails}
                                onChange={(e) => setNotificationForm({ ...notificationForm, toEmails: e.target.value })}
                                placeholder="多个邮箱用逗号分隔"
                              />
                            </div>
                          </>
                        )}

                        {/* Telegram 配置 */}
                        {notificationType === 'telegram' && (
                          <>
                            <div className="space-y-2">
                              <Label htmlFor="botToken">Bot Token</Label>
                              <Input
                                id="botToken"
                                value={notificationForm.botToken}
                                onChange={(e) => setNotificationForm({ ...notificationForm, botToken: e.target.value })}
                                placeholder="123456789:ABCdefGHIjklMNOpqrsTUVwxyz"
                              />
                              <p className="text-xs text-muted-foreground">
                                通过 @BotFather 创建机器人获取 Token
                              </p>
                            </div>
                            <div className="space-y-2">
                              <Label htmlFor="chatId">Chat ID</Label>
                              <Input
                                id="chatId"
                                value={notificationForm.chatId}
                                onChange={(e) => setNotificationForm({ ...notificationForm, chatId: e.target.value })}
                                placeholder="-1001234567890"
                              />
                              <p className="text-xs text-muted-foreground">
                                群组或频道的 Chat ID，可通过 @userinfobot 获取
                              </p>
                            </div>
                          </>
                        )}

                        <div className="flex items-center justify-between">
                          <Label htmlFor="isEnabled">启用通知</Label>
                          <Switch
                            id="isEnabled"
                            checked={notificationForm.isEnabled}
                            onCheckedChange={(checked) => 
                              setNotificationForm({ ...notificationForm, isEnabled: checked })
                            }
                          />
                        </div>
                      </div>
                      <DialogFooter>
                        <Button variant="outline" onClick={() => setNotificationDialogOpen(false)}>
                          取消
                        </Button>
                        <Button onClick={handleSaveNotification} disabled={loading}>
                          {loading ? '保存中...' : '保存'}
                        </Button>
                      </DialogFooter>
                    </DialogContent>
                  </Dialog>
                </div>
              </CardHeader>
              <CardContent>
                {notificationConfigs.length === 0 ? (
                  <div className="text-center py-8 text-muted-foreground">
                    暂无通知配置，点击上方"添加配置"按钮开始配置
                  </div>
                ) : (
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>配置名称</TableHead>
                        <TableHead>类型</TableHead>
                        <TableHead>配置信息</TableHead>
                        <TableHead>状态</TableHead>
                        <TableHead className="text-right">操作</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {notificationConfigs.map((config) => {
                        const typeInfo = getNotificationTypeInfo(config.type);
                        const Icon = typeInfo.icon;
                        
                        return (
                          <TableRow key={config.id}>
                            <TableCell className="font-medium">{config.name}</TableCell>
                            <TableCell>
                              <div className="flex items-center gap-2">
                                <Icon className={`h-4 w-4 ${typeInfo.color}`} />
                                {typeInfo.name}
                              </div>
                            </TableCell>
                            <TableCell className="max-w-xs truncate text-muted-foreground">
                              {config.type === 'wechat' && config.webhook_url && (
                                <span>{config.webhook_url.replace(/key=.+/, 'key=***')}</span>
                              )}
                              {config.type === 'email' && config.to_emails && (
                                <span>{config.to_emails}</span>
                              )}
                              {config.type === 'telegram' && config.chat_id && (
                                <span>Chat ID: {config.chat_id}</span>
                              )}
                            </TableCell>
                            <TableCell>
                              <Badge variant={config.is_enabled ? 'default' : 'secondary'}>
                                {config.is_enabled ? (
                                  <><Bell className="h-3 w-3 mr-1" />已启用</>
                                ) : (
                                  <><BellOff className="h-3 w-3 mr-1" />已禁用</>
                                )}
                              </Badge>
                            </TableCell>
                            <TableCell className="text-right">
                              <DropdownMenu>
                                <DropdownMenuTrigger asChild>
                                  <Button variant="ghost" size="sm">
                                    <MoreVertical className="h-4 w-4" />
                                  </Button>
                                </DropdownMenuTrigger>
                                <DropdownMenuContent>
                                  <DropdownMenuItem onClick={() => openEditNotificationDialog(config)}>
                                    <Edit className="h-4 w-4 mr-2" />
                                    编辑
                                  </DropdownMenuItem>
                                  <DropdownMenuItem onClick={() => handleTestNotification(config.id)}>
                                    <Bell className="h-4 w-4 mr-2" />
                                    测试通知
                                  </DropdownMenuItem>
                                  <AlertDialog>
                                    <AlertDialogTrigger asChild>
                                      <DropdownMenuItem onSelect={(e) => e.preventDefault()}>
                                        <Trash2 className="h-4 w-4 mr-2" />
                                        删除
                                      </DropdownMenuItem>
                                    </AlertDialogTrigger>
                                    <AlertDialogContent>
                                      <AlertDialogHeader>
                                        <AlertDialogTitle>确认删除</AlertDialogTitle>
                                        <AlertDialogDescription>
                                          确定要删除配置 "{config.name}" 吗？此操作无法撤销。
                                        </AlertDialogDescription>
                                      </AlertDialogHeader>
                                      <AlertDialogFooter>
                                        <AlertDialogCancel>取消</AlertDialogCancel>
                                        <AlertDialogAction onClick={() => handleDeleteNotification(config.id)}>
                                          删除
                                        </AlertDialogAction>
                                      </AlertDialogFooter>
                                    </AlertDialogContent>
                                  </AlertDialog>
                                </DropdownMenuContent>
                              </DropdownMenu>
                            </TableCell>
                          </TableRow>
                        );
                      })}
                    </TableBody>
                  </Table>
                )}
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>

        {/* 系统配置对话框 */}
        <Dialog open={systemConfigDialogOpen} onOpenChange={setSystemConfigDialogOpen}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <Settings className="h-5 w-5" />
                系统设置
              </DialogTitle>
              <DialogDescription>
                配置自动检测和通知相关设置
              </DialogDescription>
            </DialogHeader>
            {systemConfig && (
              <div className="space-y-6">
                <div className="flex items-center justify-between">
                  <div className="space-y-0.5">
                    <Label>启用自动检测</Label>
                    <p className="text-sm text-muted-foreground">
                      定时自动检测所有主机的在线状态
                    </p>
                  </div>
                  <Switch
                    checked={systemConfig.auto_check_enabled}
                    onCheckedChange={(checked) => 
                      setSystemConfig({ ...systemConfig, auto_check_enabled: checked })
                    }
                  />
                </div>
                
                <div className="space-y-3">
                  <Label>全局检测间隔</Label>
                  <div className="flex items-center gap-4">
                    <Slider
                      value={[systemConfig.global_check_interval]}
                      onValueChange={([value]) => 
                        setSystemConfig({ ...systemConfig, global_check_interval: value })
                      }
                      min={1}
                      max={60}
                      step={1}
                      className="flex-1"
                    />
                    <span className="w-24 text-sm font-medium">
                      每 {systemConfig.global_check_interval} 分钟
                    </span>
                  </div>
                  <p className="text-xs text-muted-foreground">
                    定时任务调用时使用的默认检测间隔，可在每台主机单独设置
                  </p>
                </div>

                <div className="flex items-center justify-between">
                  <div className="space-y-0.5">
                    <Label>恢复时发送通知</Label>
                    <p className="text-sm text-muted-foreground">
                      主机从离线恢复为在线时发送恢复通知
                    </p>
                  </div>
                  <Switch
                    checked={systemConfig.notify_on_recovery}
                    onCheckedChange={(checked) => 
                      setSystemConfig({ ...systemConfig, notify_on_recovery: checked })
                    }
                  />
                </div>

                <div className="p-4 bg-muted rounded-lg">
                  <h4 className="font-medium mb-2 flex items-center gap-2">
                    <Clock className="h-4 w-4" />
                    定时检测说明
                  </h4>
                  <p className="text-sm text-muted-foreground">
                    系统提供定时检测 API 端点：<code className="bg-background px-1 rounded">POST /api/cron/check</code>
                  </p>
                  <p className="text-sm text-muted-foreground mt-1">
                    请使用外部 cron 服务（如 cron-job.org）定期调用此端点实现自动检测。
                  </p>
                </div>
              </div>
            )}
            <DialogFooter>
              <Button variant="outline" onClick={() => setSystemConfigDialogOpen(false)}>
                取消
              </Button>
              <Button onClick={handleSaveSystemConfig} disabled={loading}>
                {loading ? '保存中...' : '保存设置'}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
    </div>
  );
}
