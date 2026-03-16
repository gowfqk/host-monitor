import Database from 'better-sqlite3';
import path from 'path';
import fs from 'fs';

let db: Database.Database | null = null;

/**
 * 获取数据库目录路径
 */
function getDbDir(): string {
  // 优先使用环境变量
  if (process.env.DB_DIR) {
    return process.env.DB_DIR;
  }
  
  // 生产环境使用 /app/data
  if (process.env.NODE_ENV === 'production') {
    return '/app/data';
  }
  
  // 开发环境使用项目目录下的 data
  return path.join(process.cwd(), 'data');
}

/**
 * 获取数据库文件路径
 */
function getDbPath(): string {
  return path.join(getDbDir(), 'host-monitor.db');
}

/**
 * 确保数据库目录存在
 */
function ensureDbDir(): void {
  const dbDir = getDbDir();
  
  try {
    if (!fs.existsSync(dbDir)) {
      fs.mkdirSync(dbDir, { recursive: true });
      console.log(`Created database directory: ${dbDir}`);
    }
  } catch (error) {
    console.error(`Failed to create database directory: ${dbDir}`, error);
    throw error;
  }
}

/**
 * 初始化数据库表
 */
function initTables(db: Database.Database): void {
  try {
    // 主机信息表
    db.exec(`
      CREATE TABLE IF NOT EXISTS hosts (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL,
        ip_address TEXT NOT NULL,
        description TEXT,
        is_online INTEGER NOT NULL DEFAULT 0,
        last_check_time TEXT,
        last_response_time INTEGER,
        alert_threshold INTEGER NOT NULL DEFAULT 3,
        consecutive_failures INTEGER NOT NULL DEFAULT 0,
        check_interval INTEGER NOT NULL DEFAULT 5,
        created_at TEXT NOT NULL DEFAULT (datetime('now', 'localtime')),
        updated_at TEXT
      );
    `);

    // 主机索引
    db.exec(`
      CREATE INDEX IF NOT EXISTS idx_hosts_ip_address ON hosts(ip_address);
      CREATE INDEX IF NOT EXISTS idx_hosts_is_online ON hosts(is_online);
    `);

    // 主机状态历史记录表
    db.exec(`
      CREATE TABLE IF NOT EXISTS host_status_history (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        host_id INTEGER NOT NULL,
        is_online INTEGER NOT NULL,
        response_time INTEGER,
        check_time TEXT NOT NULL DEFAULT (datetime('now', 'localtime')),
        FOREIGN KEY (host_id) REFERENCES hosts(id) ON DELETE CASCADE
      );
    `);

    // 历史记录索引
    db.exec(`
      CREATE INDEX IF NOT EXISTS idx_host_status_history_host_id ON host_status_history(host_id);
      CREATE INDEX IF NOT EXISTS idx_host_status_history_check_time ON host_status_history(check_time);
    `);

    // 通知配置表
    db.exec(`
      CREATE TABLE IF NOT EXISTS notification_config (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL DEFAULT 'default',
        type TEXT NOT NULL DEFAULT 'wechat',
        is_enabled INTEGER NOT NULL DEFAULT 1,
        webhook_url TEXT,
        smtp_host TEXT,
        smtp_port INTEGER,
        smtp_user TEXT,
        smtp_password TEXT,
        from_email TEXT,
        to_emails TEXT,
        bot_token TEXT,
        chat_id TEXT,
        created_at TEXT NOT NULL DEFAULT (datetime('now', 'localtime')),
        updated_at TEXT
      );
    `);

    // 通知配置索引
    db.exec(`
      CREATE INDEX IF NOT EXISTS idx_notification_config_name ON notification_config(name);
      CREATE INDEX IF NOT EXISTS idx_notification_config_type ON notification_config(type);
    `);

    // 系统配置表
    db.exec(`
      CREATE TABLE IF NOT EXISTS system_config (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        auto_check_enabled INTEGER NOT NULL DEFAULT 1,
        global_check_interval INTEGER NOT NULL DEFAULT 5,
        notify_on_recovery INTEGER NOT NULL DEFAULT 1,
        created_at TEXT NOT NULL DEFAULT (datetime('now', 'localtime')),
        updated_at TEXT
      );
    `);

    // 初始化默认系统配置
    const existingConfig = db.prepare('SELECT id FROM system_config LIMIT 1').get() as { id: number } | undefined;
    if (!existingConfig) {
      db.exec(`
        INSERT INTO system_config (id, auto_check_enabled, global_check_interval, notify_on_recovery)
        VALUES (1, 1, 5, 1);
      `);
    }

    console.log('Database tables initialized successfully');
  } catch (error) {
    console.error('Failed to initialize database tables:', error);
    throw error;
  }
}

/**
 * 获取数据库实例
 */
export function getDb(): Database.Database {
  if (!db) {
    try {
      ensureDbDir();
      const dbPath = getDbPath();
      console.log(`Database path: ${dbPath}`);
      
      db = new Database(dbPath);
      
      // 启用外键约束
      db.pragma('journal_mode = WAL');
      db.pragma('foreign_keys = ON');
      
      // 初始化表结构
      initTables(db);
    } catch (error) {
      console.error('Failed to initialize database:', error);
      throw error;
    }
  }
  return db;
}

/**
 * 关闭数据库连接
 */
export function closeDb(): void {
  if (db) {
    try {
      db.close();
      db = null;
      console.log('Database connection closed');
    } catch (error) {
      console.error('Failed to close database:', error);
    }
  }
}

/**
 * 格式化日期时间
 */
export function formatDateTime(date: Date = new Date()): string {
  return date.toISOString().replace('T', ' ').substring(0, 19);
}
