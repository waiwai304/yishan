#!/usr/bin/env node
/**
 * 写入示例作品（可选）
 *
 *   npm run db:demo
 *   node scripts/seed-demo.mjs --base http://127.0.0.1:5175 --account admin --password admin123
 *
 * 流程：复制示例封面到 uploads/demo → 以管理员身份登录 → 通过 /api/works/add 发布示例页面
 *      → 通过内容审核并设为模板 / 推荐。幂等：同名作品已存在则跳过。
 * 前提：已执行 npm run db:init，且服务已启动（npm run dev 或 npm start）。
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import 'dotenv/config';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const argv = process.argv.slice(2);
const getArg = (name) => {
  const index = argv.indexOf(`--${name}`);
  return index >= 0 ? argv[index + 1] : undefined;
};

const BASE = (getArg('base') || process.env.DEMO_BASE_URL || `http://127.0.0.1:${process.env.PORT || 5175}`).replace(/\/+$/, '');
const ACCOUNT = getArg('account') || process.env.ADMIN_USERNAME || 'admin';
const PASSWORD = getArg('password') || process.env.ADMIN_PASSWORD || 'admin123';

async function api(route, { body, token, method } = {}) {
  const res = await fetch(BASE + route, {
    method: method || (body ? 'POST' : 'GET'),
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(`${route} -> HTTP ${res.status}: ${data.error || res.statusText}`);
  }
  return data;
}

async function main() {
  console.log(`\n一闪·灵光 · 写入示例作品（${BASE}）\n`);

  // 1) 复制示例封面到 uploads/demo（服务端静态托管 /uploads）
  const assetsDir = path.join(root, 'scripts', 'demo-assets');
  const targetDir = path.join(root, 'uploads', 'demo');
  fs.mkdirSync(targetDir, { recursive: true });
  for (const file of fs.readdirSync(assetsDir)) {
    fs.copyFileSync(path.join(assetsDir, file), path.join(targetDir, file));
  }
  console.log(`· 示例封面已复制到 uploads/demo`);

  // 2) 管理员登录
  const login = await api('/api/auth/login', { body: { usernameOrEmail: ACCOUNT, password: PASSWORD } });
  const token = login.token;
  const me = login.user;
  if (!me?.isAdmin) {
    throw new Error('示例作品需要管理员账号写入（用于通过内容审核）');
  }
  console.log(`· 已登录管理员「${me.username}」`);

  // 3) 已有作品（幂等）
  const state = await api('/api/db/get-all', { token });
  const existing = new Map((state.works || []).filter((w) => w.username === me.username).map((w) => [w.title, w]));

  // 4) 逐个发布示例作品
  const demos = JSON.parse(fs.readFileSync(path.join(root, 'scripts', 'demo-works.json'), 'utf8'));
  for (const item of demos) {
    let work = existing.get(item.title);
    if (work) {
      console.log(`· 已存在示例作品「${item.title}」，仅同步审核 / 推荐状态`);
    } else {
      const created = await api('/api/works/add', {
        token,
        body: {
          userId: me.id,
          title: item.title,
          description: item.description,
          html: item.html,
          background: item.background,
          category: item.category,
          isMarket: true,
        },
      });
      work = created.work;
      if (!work?.id) {
        throw new Error(`作品「${item.title}」创建后未返回 ID`);
      }
    }
    const workId = work.id;
    // 后台接口结构：{ action, payload: {...} }
    for (const action of [
      { action: 'approve-content-review', payload: { workId } },
      { action: 'set-work-template', payload: { workId, enabled: true } },
      { action: 'set-work-recommended', payload: { workId, enabled: true } },
    ]) {
      await api('/api/db/admin-update', { token, body: action });
    }
    const slug = work.shareSlug || '';
    console.log(`· 示例作品就绪「${item.title}」${slug ? ` → ${BASE}/w/${slug}` : ''}`);
  }

  console.log('\n完成。示例作品已进入「作品模板库」并设为推荐，可直接在首页浏览。\n');
}

main().catch((error) => {
  console.error('\n✖ 写入示例作品失败：', error?.message || error);
  process.exit(1);
});
