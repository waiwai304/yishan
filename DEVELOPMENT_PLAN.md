# 智能化产品发布平台 (Product Launch Platform) ✦ 全栈开发与生产级重构方案

本手册详细介绍了本项目的设计初衷、当前技术栈状态、生产级的后端架构框架选型、关系型数据库（Schema）设计，以及如何开发标准生产接口完整接入/升级当前的前端交互内容。

---

## 一、 项目概述

本项目是一个 **“智能化产品发布平台 (Product Launch Platform)”**，采用 iOS/苹果极简高质感设计语言，支持通过积分机制实现自适应产品推广网页一键生成、发布与推广指标追踪。其核心用户体验围绕以下三个支柱展开：

1. **AI 智绘页面生成引擎**：用户输入简短需求（如：“智能运动手表推广页”、“极简 SaaS 看板”），平台智能扣减相应积点，调用 `Gemini-3.5-flash` 输出完整响应式的 Tailwind + HTML 代码。
2. **大模型多媒体配套设计**：一键智能补齐或利用 `Gemini-2.5-flash-image` 生成适配的高品质宣传背景画卷，极大地缩短产品冷启动时间。
3. **互动与贡献积分机制**：内置可爱的“橙子吉祥物（Orange Mascot）”交互。支持快捷账号登录切换、邀请返利逻辑、大模型套餐积分订阅，并提供全功能的系统后台管理台（可精细调整用户点数、增加套餐及审核发布页面）。

---

## 二、 生产级后端架构与技术选型

当前项目在开发环境（Preview）中采用 **Express + `db.json` 文件极简模拟引擎**。为了在生产环境中承载高并发、保障数据事务安全性、处理敏感凭证（如 Gemini API 密钥和支付秘钥），必须迁移到生产级后端服务中。

### 1. 服务框架选型推介
*   **首选方案：Node.js (NestJS / Express) + TypeScript**
    *   **理由**：与前端 100% 同构，可以无缝共用 `/src/types.ts` 等类型定义。尤其是 **NestJS**，作为企业级渐进式 Node.js 框架，天然提供了依赖注入、成熟的基础接口结构、管道验证、安全守卫（Auth Guards），对团队长期维护非常友好。
*   **高并发备选方案：Go (Gin / Fiber)**
    *   **理由**：如果平台页面高频发布、指标埋点追踪（Views/Clicks）压力偏大，Go 语言自带的原生并发协程（Goroutines）可以极高性价比地承载瞬时流量。

### 2. 数据库选型
*   **首选：PostgreSQL (关系型数据库)**
    *   **理由**：项目数据模型之间的关联性较强。例如：新用户注册需绑定邀请人（外键自关联）、积分变更记录（PointLog 须强对账）、用户订阅与套餐计划（高一致性事务保证）、作品分类等。使用 NoSQL 会导致积分对账和级联更新等原子操作极为繁杂，因此关系型数据库是最佳选择。

### 3. ORM (对象关系映射) 选型
*   **Prisma ORM**：提供完备的 TypeScript 类型生成支持与直观的数据库模式描述性声明，对快速开发和数据库迁移极为擅长。
*   **Drizzle ORM**：极简、零开销、完全零依赖，与原生 SQL 无缝契合，执行速度最快。

---

## 三、 生产级数据库设计 (SQL Database Schema)

以下为平台在 PostgreSQL 中的生产模型 schema 设计参考，已全盘对齐当前项目的全部核心业务字段。

```sql
-- 1. 用户主表 (users)
CREATE TABLE users (
    id VARCHAR(64) PRIMARY KEY,
    username VARCHAR(100) UNIQUE NOT NULL,
    email VARCHAR(150) UNIQUE NOT NULL,
    password_hash VARCHAR(255) NOT NULL, -- 加密后的密码散列
    avatar_url TEXT,                     -- 头像地址
    points INT DEFAULT 100 NOT NULL,     -- 剩余总积分
    is_admin BOOLEAN DEFAULT FALSE NOT NULL,
    is_premium BOOLEAN DEFAULT FALSE NOT NULL,
    package_id VARCHAR(64) DEFAULT 'free', -- 关联当前订购套餐ID
    referrer_id VARCHAR(64),             -- 邀请人ID (自关联外键)
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP NOT NULL,
    
    FOREIGN KEY (referrer_id) REFERENCES users(id) ON DELETE SET NULL
);

-- 2. 系统分类表 (categories)
CREATE TABLE categories (
    id VARCHAR(64) PRIMARY KEY,
    name VARCHAR(100) UNIQUE NOT NULL,
    is_system BOOLEAN DEFAULT TRUE NOT NULL, -- 是否系统预设
    user_id VARCHAR(64),                      -- 允许用户自定义创建子分类时关联的用户
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP NOT NULL,
    
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL
);

-- 3. AI 创造成果表 (works)
CREATE TABLE works (
    id VARCHAR(64) PRIMARY KEY,
    user_id VARCHAR(64) NOT NULL,
    username VARCHAR(100) NOT NULL,
    title VARCHAR(200) NOT NULL,
    description TEXT,
    html_content TEXT NOT NULL,           -- 大模型生成的完整HTML结构
    background_style TEXT,                -- 背景背景图/渐变色样式
    views INT DEFAULT 0 NOT NULL,         -- 曝光计数
    clicks INT DEFAULT 0 NOT NULL,        -- 操作埋点点击数
    is_market BOOLEAN DEFAULT FALSE NOT NULL, -- 是否公开发布到推荐市场
    category_id VARCHAR(64),              -- 分类ID
    is_recommended BOOLEAN DEFAULT FALSE NOT NULL, -- 管理员推荐标识
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP NOT NULL,
    
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (category_id) REFERENCES categories(id) ON DELETE SET NULL
);

-- 4. 积分收支交易日志 (point_logs)
CREATE TABLE point_logs (
    id VARCHAR(64) PRIMARY KEY,
    user_id VARCHAR(64) NOT NULL,
    username VARCHAR(100) NOT NULL,
    type VARCHAR(32) NOT NULL,            -- 类型 (register/invite/page_gen/image_gen/admin_adjust/upgrade_premium等)
    amount INT NOT NULL,                  -- 收支大小 (例如: -20, +100)
    description TEXT NOT NULL,            -- 提示文案
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP NOT NULL,
    
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

-- 5. 渠道推荐关系对账单 (referrals)
CREATE TABLE referrals (
    id VARCHAR(64) PRIMARY KEY,
    inviter_id VARCHAR(64) NOT NULL,       -- 邀请人ID
    invitee_id VARCHAR(64) NOT NULL,       -- 受邀注册人ID
    invitee_name VARCHAR(100) NOT NULL,
    invitee_email VARCHAR(150) NOT NULL,
    points_earned INT DEFAULT 30 NOT NULL, -- 此次获得的提成点数数
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP NOT NULL,
    
    FOREIGN KEY (inviter_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (invitee_id) REFERENCES users(id) ON DELETE CASCADE
);

-- 6. 付费订购计划套餐表 (packages)
CREATE TABLE packages (
    id VARCHAR(64) PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    price DECIMAL(10, 2) NOT NULL,        -- 人民币价格 / 月
    original_price DECIMAL(10, 2),        -- 划线价
    billing VARCHAR(32) NOT NULL,         -- 计费账期 (如 '/月')
    points INT NOT NULL,                  -- 订阅获得积点奖励数额 (如 30000)
    badge VARCHAR(64),                    -- 角标 (如 '热门推介')
    is_premium BOOLEAN DEFAULT TRUE NOT NULL,
    is_recommended BOOLEAN DEFAULT FALSE NOT NULL,
    features TEXT[] NOT NULL              -- 功能点描述数组
);

-- 7. 账号安全临时防爆锁存状态 (users_lock_state)
-- 用于由于连续密码输错5次限制登录，绑定安全验证码的临时操作
CREATE TABLE users_lock_state (
    user_id VARCHAR(64) PRIMARY KEY,
    login_attempts INT DEFAULT 0 NOT NULL, -- 连续输错次数
    is_locked BOOLEAN DEFAULT FALSE NOT NULL,
    email_code VARCHAR(16),                -- 虚拟动态解锁验证码
    locked_until TIMESTAMP WITH TIME ZONE, -- 锁闭倒计时 (如: 10分钟)
    
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);
```

---

## 四、 后端接口开发列表：完美接入现有前端核心

为了使前端应用从 mock 数据顺利迁移，需要由真实后端完整实现以下接口。

### 1. 登录与入站认证服务 (Auth Core)

*   **1.1 注册账号**  
    *   **Method | Path**：`POST /api/auth/register`
    *   **载荷 (Payload)**：`{ username, email, password, referrerCode? }`
    *   **业务逻辑**：
        1. 验证用户名/邮箱唯一性。
        2. 将 `password` 转换为盐化散列值（如用 bcrypt 进行 `hashSync(password, 10)`）。
        3. 若填写了 `referrerCode` 且系统验证主表存在该成员名，为双方注入邀请赠送积分（配置库默认 `+30`），并分别插入多条积分记录。
    *   **返回 (Response)**：
        ```json
        { "message": "注册成功！", "user": { "id": "u-xxx", "username": "xxx", "points": 130 } }
        ```

*   **1.2 登录认证与防暴力破解锁闭**  
    *   **Method | Path**：`POST /api/auth/login`
    *   **载荷 (Payload)**：`{ usernameOrEmail, password, emailCode? }`
    *   **关键安全规则**：
        1. 检测用户表锁定标记。若是被封堵状态：
            *   如未提供解封 `emailCode`，返回 HTTP 423（已锁定），并附加前端所需的虚拟解密邮箱信息，通过第三方邮件通道（如 SendGrid/Nodemailer）发送验证码。
            *   校验 `emailCode` 通道，若正确，清除重试计数并返回成功。
        2. 若正常登录密码比对错误，对数据库尝试次数 `+1`。如果达到或超出 5 次错误，执行限制机制。
    *   **返回 (Response)**：
        ```json
        { "message": "登录成功", "user": { "id": "...", "points": 250, "isAdmin": false } }
        ```

*   **1.3 修改个人资料及自定义分类**  
    *   **Method | Path**：`POST /api/auth/update-profile`
    *   **载荷 (Payload)**：`{ userId, email?, password?, avatar?, customCategories? }`

---

### 2. AI 创作调用网关 (AI Generation Proxy)

由于 API 密钥需要高强度加密、需要防护直接在网页中泄漏，所有对 OpenAI/Gemini 大模型的交互应当由 **Server 端中转拦截**。

*   **2.1 生成 HTML 站点页面代码**  
    *   **Method | Path**：`POST /api/generate-page`
    *   **载荷 (Payload)**：`{ prompt, userId, themeColors? }`
    *   **后端流转逻辑**：
        1. 中途截获请求，从数据库验证其 `user.points` 是否大于消耗费率（通常每次消耗 20 点）。若积分枯竭抛出 `HTTP 403 (积点不足)`。
        2. **积分扣减扣款**：从主表扣除 20 点积分。
        3. 创建出账积分日志记录 (`point_logs.add({ type: "page_gen", amount: -20 })`)。
        4. 携带内置的系统级提示语（System Prompt，用来规范 Tailwind CDN 输出、页面组件和 iOS 卡片式风格），向 `@google/genai` 客户端模型 `gemini-3.5-flash` 发起内容生成工作。
        5. 对代码做正则清洗，剔除外部可能包含的 markdown (\`\`\`html) 标志。如果异常则降级为后端预置的内容模板。
        6. **返回数据同步**：返回最新的 `html` 高级代码、剩余点数。

*   **2.2 艺术背景生图**  
    *   **Method | Path**：`POST /api/generate-image`
    *   **载荷 (Payload)**：`{ prompt, userId }`
    *   **后端流转逻辑**：
        1. 获取用户属性，验证并直接扣除 15 点积分。
        2. 向 `gemini-2.5-flash-image` 大模型调用生图流，并将得到的 Base64 格式的媒体资源或自研的 OSS 云存储 CDN 指针下发。

---

### 3. 作品库生命周期 (Works Lifecycle)

*   **3.1 获取完整状态树 (状态对账整合)**  
    *   **Method | Path**：`GET /api/db/get-all`
    *   **功能**：对当前前端，由于各模块由同一个总状态管控，这个接口扮演核心枢纽。当主界面渲染时直接回传数据库里的完整 `users` 资料、系统 `packages` 系列、积分日志、作品集以及当前的全局配置，以便应用瞬时加载。
*   **3.2 添加作品库 / 投放到公共广场**  
    *   **Method | Path**：`POST /api/works/add`
    *   **载荷 (Payload)**：`{ userId, title, description, html, background, category?, categoryId?, isMarket }`
*   **3.3 修改与删除作品**  
    *   **Method | Path**：`POST /api/works/update` 与 `POST /api/works/delete`
*   **3.4 埋点与曝光性能追踪 (Views & Clicks)**  
    *   **Method | Path**：`POST /api/works/track`
    *   **载荷 (Payload)**：`{ workId, type: 'view' | 'click' }`
    *   **功能**：免授权匿名接口。当任一访客在平台的内置 iframe 模拟器中打开或点击了预约/购买按钮时，发送埋点通知。后端异步对 `works.views` / `works.clicks` 自增 `+1`，方便大盘展示转化率。

---

### 4. 充值特权与大模型套餐升级管线 (Points & Billing Package)

*   **4.1 积分扣除升级尊享权益**  
    *   **Method | Path**：`POST /api/points/deduct-upgrade`
    *   **载荷 (Payload)**：`{ userId, cost: 250 }`
    *   **描述**：用户使用日常积累的积分，自助升级尊享套件（is_premium 直接变更为 `true`）。

*   **4.2 新增套餐订阅通道**  
    *   **Method | Path**：`POST /api/points/purchase`
    *   **载荷 (Payload)**：`{ userId, packageId }`
    *   **说明**：在真实环境下，此处应当注入第三方的虚拟收银台（如 Stripe 或微信支付），支付成功后触发积分下发回调，为用户追加庞大积点上限（如 `+199000` 额度）。

---

### 5. 管理员控制面板特权服务 (Admin Core)

*   **5.1 批量运维及核定功能**  
    *   **Method | Path**：`POST /api/db/admin-update`
    *   **载荷 (Payload)**：根据业务 `action` 分流：
        *   `adjust-points`：强行增减用户多余点数，需要写入管理员描述。
        *   `delete-user` / `delete-work`：删除违规网站及封禁破坏者。
        *   `update-config`：更新新手大礼包数额、生成消耗数额。
        *   `add-package` / `update-package` / `delete-package`：动态调整前端购买面板显示的订阅组合及产品单价。

---

## 五、 后端对接与无缝迁移指引

后端程序开发完成后，您仅需对前端 `/src/App.tsx` 中的全局远程请求拦截基础路径（Base API）和本地 State 初始化代码进行如下调整：

1.  **修改前端服务总库指针**：
    将前端请求基地址从 Preview 统一调整为您实际在云端部署的微服务域名地址。
2.  **安全性防护配置及跨域**：
    在生产后端开启跨域设置（CORS），并保证：
    ```typescript
    app.use(cors({ origin: ["您的生产客户端域名"] }));
    ```
3.  **大盘实时持久化**：
    用原生 SQL 取代原生的 `db.json` 文件。利用 Drizzle/Prisma 等 ORM，使每个请求直接连接生产级的 PostgreSQL，享用瞬时、强一致性的生产级运行效能。
