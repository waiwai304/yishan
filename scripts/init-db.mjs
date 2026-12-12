#!/usr/bin/env node
/**
 * 一闪·灵光 · 数据库初始化脚本
 *
 *   npm run db:init     建表（sql/schema.sql）+ 写入默认系统配置 / 套餐 / 默认管理员。幂等，可重复执行。
 *   npm run db:reset    ⚠️  删除全部业务表并重新初始化（用户、作品、积分等数据将被清空，不可恢复）。
 *
 * 连接信息读取 .env：DB_HOST / DB_PORT / DB_USER / DB_PASSWORD / DB_NAME
 * 默认管理员读取 .env：ADMIN_USERNAME / ADMIN_EMAIL / ADMIN_PASSWORD（缺省 admin / admin@example.com / admin123）
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import 'dotenv/config';
import mysql from 'mysql2/promise';
import bcrypt from 'bcryptjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const RESET = process.argv.includes('--reset');

const DB_NAME = process.env.DB_NAME || 'yishan';
const dbConfig = {
  host: process.env.DB_HOST || '127.0.0.1',
  port: Number(process.env.DB_PORT || 3306),
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || '',
  charset: 'utf8mb4',
};

const DEFAULT_ADMIN = {
  username: (process.env.ADMIN_USERNAME || 'admin').trim(),
  email: (process.env.ADMIN_EMAIL || 'admin@example.com').trim(),
  password: process.env.ADMIN_PASSWORD || 'admin123',
  points: 9999,
  avatar: 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=150&auto=format&fit=crop&q=80',
};

const DEFAULT_CATEGORIES = ['智能硬件', '企业服务', '餐饮美食', '创意广告', '其他'];

const DEFAULT_PACKAGES = [
  {
    id: 'free',
    name: '免费版',
    price: 0,
    originalPrice: null,
    billing: '永久免费',
    points: 0,
    badge: '新用户首选',
    isPremium: false,
    isRecommended: false,
    features: [
      '注册即送初始积分',
      'AI 对话生成网页',
      '在线 HTML 编辑器（粘贴 / 上传 / 拖拽）',
      '作品库与公开分享链接',
      '邀请好友赚积分',
    ],
  },
  {
    id: 'pro',
    name: '专业版',
    price: 30,
    originalPrice: 39.9,
    billing: '/月',
    points: 30000,
    badge: '热门推荐',
    isPremium: true,
    isRecommended: true,
    features: [
      '包含免费版全部权益',
      '每月 30,000 积分',
      'AI 生成优先通道',
      '自定义模型接入',
      '模板市场优先推荐',
    ],
  },
  {
    id: 'flagship',
    name: '企业尊享版',
    price: 158,
    originalPrice: 199,
    billing: '/月',
    points: 199000,
    badge: '旗舰精选',
    isPremium: true,
    isRecommended: false,
    features: [
      '包含专业版全部权益',
      '每月 199,000 积分',
      '专属客户支持',
      '品牌定制展示',
      '批量协作席位',
    ],
  },
];

// 全部业务表（--reset 时在关闭外键检查后统一删除）
const ALL_TABLES = [
  'work_review_logs',
  'ai_generation_histories',
  'sessions',
  'point_logs',
  'referrals',
  'works',
  'forbidden_words',
  'html_security_policies',
  'ai_models',
  'packages',
  'system_config',
  'users',
];

function createId(prefix) {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

function quoteIdent(name) {
  return `\`${String(name).replace(/`/g, '``')}\``;
}

async function ensureDatabase() {
  const conn = await mysql.createConnection(dbConfig);
  try {
    const [rows] = await conn.query('SELECT SCHEMA_NAME AS name FROM INFORMATION_SCHEMA.SCHEMATA WHERE SCHEMA_NAME = ?', [DB_NAME]);
    if (Array.isArray(rows) && rows.length > 0) {
      console.log(`· 数据库已存在：${DB_NAME}`);
      return;
    }
    await conn.query(
      `CREATE DATABASE ${quoteIdent(DB_NAME)} CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`
    );
    console.log(`· 已创建数据库：${DB_NAME}`);
  } catch (error) {
    if (error && (error.code === 'ER_DBACCESS_DENIED_ERROR' || error.code === 'ER_ACCESS_DENIED_ERROR')) {
      console.error(`\n✖ 当前账号无权创建数据库「${DB_NAME}」。请先手动执行：`);
      console.error(`    CREATE DATABASE ${quoteIdent(DB_NAME)} CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;`);
      console.error('  并授予该账号相应权限后重试。\n');
    }
    throw error;
  } finally {
    await conn.end();
  }
}

async function main() {
  console.log(RESET ? '\n⚠  重置模式：将删除全部业务表并重新初始化！\n' : '\n一闪·灵光 · 数据库初始化\n');
  await ensureDatabase();

  const pool = mysql.createPool({ ...dbConfig, database: DB_NAME, multipleStatements: true });

  try {
    if (RESET) {
      await pool.query('SET FOREIGN_KEY_CHECKS = 0');
      for (const table of ALL_TABLES) {
        await pool.query(`DROP TABLE IF EXISTS ${quoteIdent(table)}`);
      }
      await pool.query('SET FOREIGN_KEY_CHECKS = 1');
      console.log('· 已清空全部业务表');
    }

    // 1) 基础表结构
    const schemaSql = fs.readFileSync(path.join(root, 'sql', 'schema.sql'), 'utf8');
    await pool.query(schemaSql);
    console.log('· 基础表结构已就绪（sql/schema.sql）');

    // 2) 系统配置
    const [configRows] = await pool.query('SELECT id FROM system_config WHERE id = 1 LIMIT 1');
    if (configRows.length === 0) {
      await pool.query(
        `INSERT INTO system_config (
           id, initial_points, page_gen_points_cost, image_gen_points_cost, invite_reward_points,
           publish_work_reward_points, submit_template_review_cost, template_approved_reward_points,
           market_template_use_cost, categories_json, ai_provider_name, ai_protocol, ai_base_url,
           ai_api_key, ai_model, updated_at
         ) VALUES (1, 100, 20, 15, 30, 0, 0, 5, 0, ?, 'DeepSeek', ?, ?, ?, ?, NOW())`,
        [
          JSON.stringify(DEFAULT_CATEGORIES),
          process.env.AI_PROTOCOL || 'openai',
          process.env.AI_API_BASE_URL || 'https://api.deepseek.com/anthropic',
          process.env.AI_API_KEY || null,
          process.env.AI_MODEL || 'deepseek-v4-flash',
        ]
      );
      console.log('· 已写入默认系统配置（积分规则 / 分类 / AI 接入）');
    } else {
      console.log('· 系统配置已存在，跳过');
    }

    // 3) 套餐
    const [packageCountRows] = await pool.query('SELECT COUNT(*) AS total FROM packages');
    if (Number(packageCountRows[0]?.total || 0) === 0) {
      for (const pkg of DEFAULT_PACKAGES) {
        await pool.query(
          `INSERT INTO packages (
             id, name, price, original_price, billing, points, badge,
             is_premium, is_recommended, features_json, created_at, updated_at
           ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NOW(), NOW())`,
          [
            pkg.id,
            pkg.name,
            pkg.price,
            pkg.originalPrice,
            pkg.billing,
            pkg.points,
            pkg.badge,
            pkg.isPremium ? 1 : 0,
            pkg.isRecommended ? 1 : 0,
            JSON.stringify(pkg.features),
          ]
        );
      }
      console.log(`· 已写入 ${DEFAULT_PACKAGES.length} 个默认套餐`);
    } else {
      console.log('· 套餐已存在，跳过');
    }

    // 4) 默认管理员
    const [adminRows] = await pool.query('SELECT username FROM users WHERE is_admin = 1 LIMIT 1');
    if (adminRows.length === 0) {
      const [conflictRows] = await pool.query(
        'SELECT id FROM users WHERE LOWER(username) = LOWER(?) OR LOWER(email) = LOWER(?) LIMIT 1',
        [DEFAULT_ADMIN.username, DEFAULT_ADMIN.email]
      );
      if (conflictRows.length > 0) {
        console.warn(`· 已存在同名普通用户「${DEFAULT_ADMIN.username}」，跳过默认管理员创建（可修改 ADMIN_USERNAME / ADMIN_EMAIL 后重试）`);
      } else {
        const adminId = createId('u');
        const passwordHash = await bcrypt.hash(DEFAULT_ADMIN.password, 10);
        await pool.query(
          `INSERT INTO users (
             id, username, email, password_hash, avatar, points, referrer_id,
             is_admin, is_premium, package_id, custom_categories_json,
             login_attempts, is_locked, email_code, created_at, updated_at
           ) VALUES (?, ?, ?, ?, ?, ?, NULL, 1, 0, 'free', '[]', 0, 0, NULL, NOW(), NOW())`,
          [adminId, DEFAULT_ADMIN.username, DEFAULT_ADMIN.email, passwordHash, DEFAULT_ADMIN.avatar, DEFAULT_ADMIN.points]
        );
        await pool.query(
          `INSERT INTO point_logs (id, user_id, username, type, amount, description, created_at)
           VALUES (?, ?, ?, 'register', ?, '初始化默认管理员，系统赠送初始积分', NOW())`,
          [createId('pl'), adminId, DEFAULT_ADMIN.username, DEFAULT_ADMIN.points]
        );
        console.log('· 已创建默认管理员账号');
      }
    } else {
      console.log(`· 已存在管理员「${adminRows[0].username}」，跳过默认管理员创建`);
    }

    console.log('\n──────────────────────────────────────────');
    console.log('  默认管理员账号（仅首次初始化时创建）');
    console.log(`  用户名：${DEFAULT_ADMIN.username}`);
    console.log(`  邮　箱：${DEFAULT_ADMIN.email}`);
    console.log(`  密　码：${DEFAULT_ADMIN.password}`);
    console.log('──────────────────────────────────────────');
    if (DEFAULT_ADMIN.password === 'admin123') {
      console.warn('  ⚠  当前使用默认密码，首次登录后请立即修改；或在 .env 中设置 ADMIN_PASSWORD 后重新初始化。\n');
    } else {
      console.log('');
    }
    console.log('其余表（AI 模型 / HTML 安全策略 / 违禁词 / 生成历史等）由服务首次启动时自动创建。');
    console.log('接下来：npm run dev  （或 npm run build && npm start）\n');
  } finally {
    await pool.end();
  }
}

main().catch((error) => {
  console.error('\n✖ 初始化失败：', error?.message || error);
  process.exit(1);
});
