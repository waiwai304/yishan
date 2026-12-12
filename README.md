<p align="center">
  <img src="docs/images/logo-title.png" alt="一闪·灵光 YiShan LingGuang" width="520">
</p>

<p align="center">
  <strong>想法一闪，网页即现。</strong>在线 AI 网页生成器与 HTML 作品发布平台<br>
  An open-source AI web page generator & HTML work publishing platform.
</p>

<p align="center">
  <img src="https://img.shields.io/badge/React-19-149eca?logo=react&logoColor=white" alt="React 19">
  <img src="https://img.shields.io/badge/Vite-6-646cff?logo=vite&logoColor=white" alt="Vite 6">
  <img src="https://img.shields.io/badge/Express-4-000000?logo=express&logoColor=white" alt="Express">
  <img src="https://img.shields.io/badge/MySQL-5.7%2B%20%7C%208.0-4479a1?logo=mysql&logoColor=white" alt="MySQL">
  <img src="https://img.shields.io/badge/TypeScript-5.8-3178c6?logo=typescript&logoColor=white" alt="TypeScript">
</p>

![一闪·灵光 Banner](docs/images/banner.png)

## 项目简介

**一闪·灵光（YiShan LingGuang）** 是一款开箱即用的在线 AI 网页生成与作品发布平台：把想法用大白话说出来，或者直接粘贴 / 上传 / 拖拽一段 HTML，几秒钟即可得到 iOS 风格、移动端与 PC 双端自适应的 H5 宣传单页，并一键发布到作品库、生成专属分享链接。

平台内置积分体系（注册奖励、邀请返利、生成消耗）、作品模板库、内容审核中心与完整的后台管理台，适合独立开发者、产品经理、营销与自媒体创作者快速产出产品演示页、活动落地页与小程序宣传页。

## 功能特性

- **AI 智绘发布**：接入任意 OpenAI 兼容的大模型（默认 DeepSeek），多轮对话式生成完整 HTML 页面，流式输出。
- **在线 HTML 编辑器**：粘贴、上传、拖拽 HTML 文件，沙箱实时预览（手机窄屏 / 桌面宽屏 / 全屏）。
- **作品库与模板库**：作品一键入库，公开后自动生成 `/w/<短码>` 分享链接；优秀作品可提交为模板供他人一键套用。
- **积分体系**：注册奖励、邀请返利、生成 / 生图消耗、发布奖励、模板审核奖励，规则全部可在后台配置。
- **套餐订阅**：免费 / 专业 / 企业多档套餐，后台可增删改。
- **内容安全**：违禁词库、HTML 安全策略（严格 / 宽松模式，规则可编辑）、外链识别、作品公开审核流程。
- **后台管理台**：用户与积分管理、作品审核、AI 模型管理（多模型、按模型计费）、生成历史、系统配置、管理员权限。
- **账号安全**：bcrypt 密码散列、会话令牌、连续登录失败锁定与邮箱验证码解锁。
- **源码保护**：开发 / 生产模式下均禁止通过 HTTP 访问 `server.ts`、`scripts/`、`sql/`、`.env` 等源码与配置文件（统一返回 404）。
- **SEO 友好**：爬虫专属的 SSR 落地页、动态 `robots.txt` / `sitemap.xml`（自动收录公开作品）、JSON-LD 结构化数据。

## 界面截图

| 首页 · AI 智绘发布 | 作品模板库 |
| --- | --- |
| ![首页](docs/screenshots/home-desktop.png) | ![作品模板库](docs/screenshots/market-logged.png) |

| 登录 / 注册 | 套餐订阅 |
| --- | --- |
| ![登录](docs/screenshots/login-modal.png) | ![套餐订阅](docs/screenshots/purchase-modal.png) |

| 后台管理台 · 用户与积分 | 系统配置 · AI 模型 |
| --- | --- |
| ![后台管理](docs/screenshots/admin-dashboard.png) | ![AI 模型配置](docs/screenshots/admin-config.png) |

| 公开作品页（桌面端） | 移动端自适应 |
| --- | --- |
| ![公开作品页](docs/screenshots/work-public-desktop.png) | <img src="docs/screenshots/work-public-mobile.png" alt="移动端作品页" width="260"> |

> 截图来自全新初始化的实例（执行 `npm run db:demo` 写入了 3 个示例作品），不含任何真实用户数据。

## 技术栈

| 层 | 技术 |
| --- | --- |
| 前端 | React 19、TypeScript、Tailwind CSS v4、motion（Framer Motion）、lucide-react |
| 构建 | Vite 6、esbuild（服务端打包） |
| 服务端 | Node.js（≥ 20.19）、Express、tsx（开发模式热运行） |
| 数据库 | MySQL 5.7+ / 8.0（mysql2） |
| AI | OpenAI 兼容 Chat Completions 协议（默认 DeepSeek）；可选 Gemini 生图兜底 |
| 其他 | bcryptjs（密码）、multer（头像上传）、dotenv |

## 快速开始

### 环境要求

- Node.js ≥ 20.19
- MySQL 5.7+ 或 8.0

### 安装与启动

```bash
# 1. 安装依赖
npm install

# 2. 配置环境变量
cp .env.example .env
#    编辑 .env：填写数据库账号密码，设置 HTML_ENC_KEY、SITE_URL

# 3. 初始化数据库（建表 + 默认配置 / 套餐 / 管理员，幂等可重复执行）
npm run db:init

# 4. 启动
npm run dev            # 开发模式（Vite 中间件，热更新），默认 http://localhost:5175
```

生产部署：

```bash
npm run build          # 构建前端到 dist/，并打包服务端为 dist/server.cjs
NODE_ENV=production npm start
```

> 开发模式会通过 Vite 开发中间件对外提供源码文件，**请仅在本地使用**；线上务必以 `NODE_ENV=production npm start` 运行。

### （可选）写入示例作品

```bash
# 需先启动服务；以管理员身份发布 3 个示例页面并加入模板库
npm run db:demo
```

## 默认账号

初始化后会创建一个默认管理员账号（仅在库中不存在管理员时创建）：

| 项目 | 默认值 |
| --- | --- |
| 用户名 | `admin` |
| 邮箱 | `admin@example.com` |
| 密码 | `admin123` |

- 首次登录后请立即在「个人配置与流水」中修改密码。
- 也可在执行 `npm run db:init` 前通过 `.env` 的 `ADMIN_USERNAME` / `ADMIN_EMAIL` / `ADMIN_PASSWORD` 自定义。
- 普通用户可直接在首页注册。

## 环境变量

复制 `.env.example` 为 `.env` 后按需修改：

| 变量 | 必填 | 说明 | 默认值 |
| --- | --- | --- | --- |
| `PORT` | 否 | 服务监听端口 | `5175` |
| `SITE_URL` | 否 | 站点对外地址，用于 SEO canonical / og:url / sitemap / robots，结尾不带斜杠 | `http://localhost:<PORT>` |
| `DELETED_WORK_REDIRECT_URL` | 否 | 作品被删除 / 不存在时公开页的跳转地址 | `/`（站点首页） |
| `DB_HOST` | 否 | MySQL 地址 | `127.0.0.1` |
| `DB_PORT` | 否 | MySQL 端口 | `3306` |
| `DB_USER` | 否 | MySQL 用户名 | `root` |
| `DB_PASSWORD` | **是** | MySQL 密码 | 空 |
| `DB_NAME` | 否 | 数据库名（`db:init` 会自动创建） | `yishan` |
| `HTML_ENC_KEY` | **生产必填** | 作品 HTML 存储加密密钥，请设置为随机长字符串；**投入使用后请勿更改**，否则已加密作品无法解密 | 内置开发密钥（启动时会告警） |
| `ADMIN_USERNAME` | 否 | 默认管理员用户名 | `admin` |
| `ADMIN_EMAIL` | 否 | 默认管理员邮箱 | `admin@example.com` |
| `ADMIN_PASSWORD` | 否 | 默认管理员密码 | `admin123` |
| `AI_PROTOCOL` | 否 | 大模型协议 | `openai` |
| `AI_API_BASE_URL` | 否 | OpenAI 兼容接口地址 | `https://api.deepseek.com/anthropic` |
| `AI_API_KEY` | 使用 AI 必填 | 大模型 API Key（也可启动后在后台「系统配置 → AI 模型」填写） | 空 |
| `AI_MODEL` | 否 | 模型名 | `deepseek-v4-flash` |
| `AI_REQUEST_TIMEOUT_MS` | 否 | 大模型请求超时 | `300000` |
| `GEMINI_API_KEY` | 否 | 旧版 Gemini 生图 / 页面兜底，不需要可留空 | 空 |

## 常用脚本

| 命令 | 说明 |
| --- | --- |
| `npm run dev` | 开发模式启动（tsx 运行 `server.ts`） |
| `npm run build` | 构建前端 + 打包服务端到 `dist/` |
| `npm start` | 以生产模式运行 `dist/server.cjs` |
| `npm run lint` | TypeScript 类型检查 |
| `npm run db:init` | 初始化 / 升级数据库结构并写入默认数据（幂等） |
| `npm run db:reset` | ⚠️ 清空全部业务表并重新初始化（不可恢复） |
| `npm run db:demo` | 写入 3 个示例作品（可选） |

## 项目结构

```
.
├── server.ts              # Express 服务端：API、鉴权、AI 调用、SEO 路由
├── src/                   # React 前端
│   ├── App.tsx            # 主应用（发布、作品库、模板库、推广、个人中心）
│   ├── components/        # 后台管理台、登录弹窗、套餐弹窗、吉祥物等组件
│   └── types.ts           # 前后端共享类型
├── sql/schema.sql         # 基础表结构
├── scripts/
│   ├── init-db.mjs        # 数据库初始化脚本
│   ├── seed-demo.mjs      # 示例作品写入脚本
│   ├── demo-works.json    # 示例作品数据
│   └── demo-assets/       # 示例作品封面图
├── public/                # 静态资源（favicon、og 封面、robots、sitemap）
├── uploads/               # 运行期上传文件（头像等，不入库）
├── docs/                  # README 配图与界面截图
└── DEVELOPMENT_PLAN.md    # 架构设计与接口规划文档
```

## 部署须知

1. **以生产模式运行**：`npm run build && NODE_ENV=production npm start`，并用 pm2 / systemd 守护进程。
2. **反向代理**：Nginx 将域名转发到 `127.0.0.1:<PORT>`，并传递 `X-Forwarded-For`；站点启用 HTTPS。
3. **设置 `SITE_URL`**：与对外访问域名保持一致，重建后 `index.html` 中的 canonical / og:url 即为正式域名。
4. **持久化目录**：`uploads/` 为用户上传文件目录，请挂载到持久化存储并定期备份。
5. **密钥**：`HTML_ENC_KEY` 一旦启用请勿变更；`.env` 不要提交到版本库。
6. **SEO**：`index.html` 中保留了百度站点验证等占位 meta，可按需替换为自己的站点验证码。

## 文档

- [架构设计与接口规划](DEVELOPMENT_PLAN.md)

## 许可

本仓库暂未附带开源许可证（License）。如需二次分发或商用，请先与作者联系取得授权。

<p align="center">
  <img src="docs/images/mascot.png" alt="一闪·灵光吉祥物" width="180">
</p>
