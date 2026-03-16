# 主机监控系统

一个基于 Next.js 的主机在线状态监控系统，实时监控主机在线状态，支持多种通知方式。

## ✨ 功能特性

- 🔍 **实时监控** - Ping 检测主机在线状态，显示响应时间
- 📊 **在线率统计** - 支持查看 24小时/7天/30天 的在线率统计
- 🔔 **多通知方式** - 支持企业微信、邮件、Telegram 告警通知
- ⚙️ **告警阈值** - 连续失败 N 次后才触发告警，避免误报
- ⏰ **定时检测** - 支持外部 cron 服务定时检测
- 📥 **导入导出** - 支持 JSON 格式导入导出主机列表
- 🐳 **Docker 部署** - 一键 Docker 部署，数据持久化
- 💾 **SQLite 数据库** - 无需外部数据库服务，开箱即用

## 📸 界面预览

系统包含三个主要功能模块：
- **主机管理** - 添加、编辑、删除、检测主机
- **通知配置** - 配置企业微信/邮件/Telegram 通知
- **统计分析** - 查看在线率统计和历史记录

## 🚀 快速开始

### 方式一：本地开发

```bash
# 1. 安装依赖
pnpm install

# 2. 启动开发服务器
pnpm dev

# 3. 访问 http://localhost:5000
```

### 方式二：Docker 部署

```bash
# 使用 Docker Compose（推荐）
docker-compose up -d --build

# 或使用 Docker
docker build -t host-monitor .
docker run -d -p 5000:5000 -v host-monitor-data:/app/data host-monitor
```

### 方式三：生产构建

```bash
# 构建
pnpm build

# 启动
pnpm start
```

## ⚙️ 配置说明

### 环境变量（可选）

创建 `.env.local` 文件：

```bash
# 可选：自定义数据库目录（默认 ./data）
DB_DIR=/app/data

# 可选：定时检测安全令牌（用于外部 cron 调用）
CRON_SECRET=your-secret-token
```

### 定时检测配置

系统内置自动检测功能，无需配置外部 cron 服务：

1. **系统设置** - 在界面上配置全局检测间隔（分钟）
2. **主机级别** - 每台主机可单独设置检测间隔
3. **智能调度** - 每分钟检查是否需要执行检测

也可以使用外部 cron 服务（如 [cron-job.org](https://cron-job.org)）定期调用：

```
POST http://your-domain/api/cron/check
Authorization: Bearer your-secret-token
```

#### 调度器状态 API

```
GET /api/scheduler   # 查看调度器状态
POST /api/scheduler  # 手动启动调度器
```


建议检测间隔：5-10 分钟

## 📖 使用指南

### 添加主机

1. 点击「添加主机」按钮
2. 填写主机名称、IP 地址、描述
3. 设置告警阈值（连续失败多少次触发告警）
4. 设置检测间隔（分钟）

### 配置通知

#### 企业微信
1. 在企业微信中创建群机器人
2. 获取 Webhook 地址
3. 在「通知配置」中添加企业微信类型配置

#### 邮件（SMTP 直连）
1. 填写 SMTP 服务器地址（如 `smtp.qq.com`、`smtp.gmail.com`）
2. 填写 SMTP 端口（465 为 SSL，587 为 TLS）
3. 填写 SMTP 用户名（邮箱地址）
4. 填写 SMTP 密码或授权码
   - QQ邮箱、163邮箱等需使用授权码而非登录密码
   - Gmail 需使用应用专用密码
5. 填写发件人邮箱和收件人邮箱

常用邮箱 SMTP 配置：
| 邮箱 | SMTP 服务器 | 端口 | 说明 |
|------|------------|------|------|
| QQ邮箱 | smtp.qq.com | 465 | 需使用授权码 |
| 163邮箱 | smtp.163.com | 465 | 需使用授权码 |
| Gmail | smtp.gmail.com | 587 | 需使用应用专用密码 |
| Outlook | smtp.office365.com | 587 | 使用账号密码 |

#### Telegram
1. 创建 Telegram Bot 并获取 Bot Token
2. 获取 Chat ID
3. 在「通知配置」中添加 Telegram 类型配置

### 导入导出

支持 JSON 格式导入导出主机列表，方便批量管理。

导出格式示例：
```json
{
  "exportedAt": "2024-01-01T00:00:00.000Z",
  "hosts": [
    {
      "name": "Google DNS",
      "ip_address": "8.8.8.8",
      "description": "Google Public DNS"
    }
  ]
}
```

## 🛠️ 技术栈

- **框架**: Next.js 16 (App Router)
- **前端**: React 19 + TypeScript
- **UI**: shadcn/ui + Tailwind CSS 4
- **数据库**: SQLite (better-sqlite3)
- **部署**: Docker

## 📁 项目结构

```
src/
├── app/                    # Next.js App Router
│   ├── api/               # API 路由
│   │   ├── hosts/         # 主机管理 API
│   │   ├── notification-config/  # 通知配置 API
│   │   ├── statistics/    # 统计 API
│   │   └── system-config/ # 系统配置 API
│   ├── layout.tsx         # 根布局
│   └── page.tsx           # 主页面
├── components/ui/         # shadcn/ui 组件
├── lib/                   # 工具库
│   ├── notification-service.ts  # 通知服务
│   ├── ping.ts           # Ping 检测
│   └── scheduler.ts      # 定时检测调度器
├── storage/database/      # 数据库
│   ├── sqlite-client.ts   # SQLite 客户端
│   └── types.ts          # 数据类型
└── types/                 # TypeScript 类型定义
```

## 📝 API 接口

| 接口 | 方法 | 说明 |
|------|------|------|
| `/api/hosts` | GET/POST | 获取/创建主机 |
| `/api/hosts/[id]` | GET/PUT/DELETE | 主机详情/更新/删除 |
| `/api/hosts/check` | POST | 触发检测 |
| `/api/hosts/export` | GET | 导出主机 |
| `/api/hosts/import` | POST | 导入主机 |
| `/api/notification-config` | GET/POST | 获取/创建通知配置 |
| `/api/statistics` | GET | 获取统计数据 |
| `/api/system-config` | GET/POST | 系统配置 |
| `/api/scheduler` | GET/POST | 调度器状态/启动 |
| `/api/cron/check` | POST | 定时检测（外部 cron 调用）|

## 📄 License

MIT License

## 🤝 贡献

欢迎提交 Issue 和 Pull Request！
