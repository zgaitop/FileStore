# FileStore

GitHub: <https://github.com/zgaitop/FileStore>

<p align="center">
  <img src="icon.png" width="120" alt="FileStore Logo" style="border-radius: 20px;">
</p>

<h1 align="center">FileStore 网盘</h1>

<p align="center">
  基于 Cloudflare Pages 的免费自建网盘 · 无需 VPS · 永久免费 · 多通道无限存储
</p>

<p align="center">
  <a href="#-功能特性">功能特性</a> ·
  <a href="#-部署指南">部署指南</a> ·
  <a href="STORAGE.md">存储通道配置</a> ·
  <a href="#-截图">截图</a> ·
  <a href="#-技术栈">技术栈</a> ·
  <a href="#-赞赏">赞赏</a>
</p>

<p align="center">
  <sub><i>🌍 语言 / Language: <b>中文</b> | <a href="#english-version">English</a></i></sub>
</p>

---

<p align="center">
  <img src="screenshot.png" width="800" alt="FileStore Screenshot">
</p>

---

## 🌟 项目简介

FileStore 是一个基于 **Cloudflare Pages** 搭建的免费自建网盘。无需购买 VPS，利用 Cloudflare 免费额度 + Telegram / Cloudflare R2 / S3 / Discord / HuggingFace / WebDAV 等多个存储通道，实现 **近乎无限的存储空间**。

### 为什么选择 FileStore？

- **完全免费** — 无需 VPS，Cloudflare Pages 免费托管
- **无限存储** — 多通道组合，Telegram 通道无容量上限
- **多用户** — 支持多用户注册，每个用户独立存储空间
- **组共享** — 创建组，组内成员共享文件
- **好友系统** — 添加好友，私聊发送文件
- **文件分享** — 生成分享链接，支持提取码和有效期
- **管理后台** — 完整的管理面板，用户/通道/配额一站管理
- **手机适配** — 完美适配手机端，随时随地管理文件

## ✨ 功能特性

| 功能 | 说明 |
|------|------|
| 📤 多通道上传 | Telegram / R2 / S3 / Discord / HuggingFace / WebDAV |
| 👥 多用户系统 | 用户名 + 密码登录，独立存储配额 |
| 🔑 密码与锁定 | 管理员设置用户密码；连续 5 次输错锁定 24 小时，管理员可解锁 |
| 🏠 组共享网盘 | 创建组、加入组、组内共享文件 |
| 💬 好友私聊 | 搜索用户、添加好友、实时聊天 |
| 🔗 文件分享 | 提取码 + 有效期 + 浏览/下载统计 + 分享页用户名脱敏 |
| 📁 文件夹管理 | 多级文件夹、拖拽移动、批量操作 |
| 🎨 深色/浅色主题 | 自动跟随系统或手动切换 |
| 📱 手机适配 | 完整移动端支持 |
| 🔍 在线预览 | 图片/视频/音频/文本在线预览 |
| 📊 操作日志 | 90 天操作记录，全链路追踪 |
| 🔐 管理后台 | 用户管理、通道配置、系统设置 |
| 🛡 API Token | 管理员创建 upload/list/delete/share/manage 权限 Token，创建后只显示一次 |
| ⚙ 系统设置 | 站点标题、描述、默认上传通道、公告、上传大小限制，保存后回写表单和前台页面 |

## 🚀 部署指南

### 前置条件

- [Cloudflare 账号](https://dash.cloudflare.com/)（免费即可）
- [GitHub 账号](https://github.com/)
- 至少一个存储通道的账号（推荐 Telegram Bot）

### 快速部署

1. **Fork 本仓库** 或 **上传代码到你的 GitHub**

2. **登录 [Cloudflare Dashboard](https://dash.cloudflare.com/)**
   - 进入 Workers 和 Pages → 创建应用程序 → Pages → 连接到 Git
   - 选择你 Fork 的仓库，点击部署
   - 构建设置：
     - **Build command:** `npm install`
     - **Build output directory:** `frontend-dist`
     - **Node.js version:** `18` 或 `20`

3. **配置数据库与绑定**
   - 创建 Cloudflare D1 数据库，按文件名顺序执行 `database/migrations/` 中尚未执行的 SQL，并绑定为 `img_d1`。
   - 可选：绑定 KV 命名空间为 `img_url`（旧版 KV 存储模式）。
   - 在 Pages 项目的服务绑定中添加 `SELF`，指向上线后的同一个 Pages 服务；否则部分分享下载会失败。
   - 最新的 `0011_add_user_password_security.sql` 会增加用户密码盐、登录失败次数和锁定时间字段，升级已有部署时需要执行。

4. **配置环境变量**（在 Pages 项目 → 设置 → 环境变量）

   至少配置一个存储通道才能上传文件，推荐 Telegram：

   | 变量名 | 说明 | 必需 |
   | :--- | :--- | :---: |
   | `TG_BOT_TOKEN` | Telegram Bot Token | 推荐 |
   | `TG_CHAT_ID` | Telegram 频道 ID | 推荐 |

   其他通道见 [存储通道配置](STORAGE.md)。

   登录相关环境变量（可选）：

   | 变量名 | 说明 | 必需 |
   | :--- | :--- | :---: |
   | `BASIC_USER` | 管理员初始用户名 | 可选（推荐） |
   | `BASIC_PASS` | 管理员初始密码，建议在后台「安全设置」中配置后保存为 PBKDF2 哈希 | 可选（推荐） |
   | `AUTH_CODE` | 旧版全局用户认证码回退 | 可选 |
   | `RESET_KEY` | 应急重置认证配置的密钥，用于 `/api/auth/resetAuth?key=...`；使用后建议更换或移除 | 可选 |

5. **重新部署** — 添加环境变量、绑定或迁移后需在项目 → 部署中点击"重新部署"

### 首次登录

- 访问你的 Pages 域名
- 普通用户使用管理员在「用户管理」里创建的账号，输入用户名和密码登录
- 管理后台：访问 `/admin.html` 登录管理员账号

### 密码与账号安全

- 普通用户密码由管理员在后台「用户管理」中设置或重置；用户登录页不再允许无密码进入。
- 密码长度为 6-32 个字符，首尾不能包含空格。
- 同一账号连续输错 5 次后锁定 24 小时；锁定期间管理员可在用户管理中解锁。
- 登录成功后会把失败次数清零；被禁用或删除的账号，其现有会话立即失效。
- 用户登录使用独立的 `user_session` Cookie，管理后台使用 `admin_session` Cookie；两者均为 `HttpOnly`、`SameSite=Strict`。
- 所有网盘登录后接口都会校验会话是否存在、是否过期、对应用户是否仍为启用状态，并用会话解析出的当前账号执行操作。
- 管理后台的「安全设置」可修改管理员用户名/密码、旧版全局认证码、速率限制。修改管理员密码后所有管理员会话失效，需要重新登录。
- 推荐在部署时通过环境变量 `BASIC_USER`、`BASIC_PASS` 设置管理员初始凭据；未配置时，首次访问 `/admin.html` 登录会建立管理员会话，请登录后立即在「安全设置」中设置账号密码。
- 旧版全局认证码仍可通过 `AUTH_CODE` 或「安全设置」配置，作为没有用户记录时的兼容回退；普通多用户登录请使用各自账号密码。

### 系统设置

后台「系统设置」中的站点标题、站点描述、默认上传通道、页面公告、上传大小限制会保存到数据库：

- 刷新后台页面后，表单会重新读取并回写当前值。
- 站点标题、描述、公告会应用到前台登录页和主页面；默认上传通道会作为前台上传选择器的初始值。
- 上传大小限制（MB）会通过 `/api/channels` 返回给前台上传校验；留空或 0 表示不限制。
- 设置使用合并保存，只更新表单提交的字段，不会清空其他页面配置和存储通道配置。

### API Token 安全说明

后台「API TOKEN」只允许管理员会话或带 `manage` 权限的管理员 Token 访问：

- Token 权限包括 `upload`、`list`、`delete`、`share`、`manage`；`share` 用于 `/api/file/shares*`，Token 调用时必须用 `username` 指定分享归属用户；`manage` 等同完整后台权限，请只签发给可信自动化程序。
- 完整 Token 只在创建成功时显示一次；服务端只保存 SHA-256 哈希，之后不能再次查看，请立即保存。
- Token 使用 `Authorization: Bearer <token>`（或直接传 token）调用接口；泄露后请在后台删除并重新创建。
- Token 的权限按接口要求校验；普通用户会话不能签发、查看或删除 API Token。
- WebDAV 会使用内部 Token，但不会展示在 Token 列表中；启用 WebDAV 时必须同时配置 WebDAV 用户名和密码。
- 完整审计记录见 [SECURITY-AUDIT.md](SECURITY-AUDIT.md)。

## 📸 截图

<p align="center">
  <img src="screenshot.png" width="800" alt="FileStore 界面截图">
</p>

## 🛠 技术栈

- **前端:** 原生 HTML/CSS/JavaScript（零框架依赖，单文件架构）
- **后端:** Cloudflare Pages Functions（边缘计算）
- **数据库:** Cloudflare D1（SQLite）
- **存储:** Cloudflare R2 / Telegram Bot API / S3 / Discord / HuggingFace / WebDAV
- **部署:** Cloudflare Pages（免费托管）

## 📂 项目结构

```
FileStore/
├── frontend-dist/          # 前端文件
│   ├── index.html          # 网盘主页面
│   └── admin.html          # 管理后台
├── functions/              # 后端 API（Pages Functions）
│   ├── api/                # API 路由
│   │   ├── auth/           # 登录认证
│   │   ├── manage/         # 管理后台 API
│   │   ├── groups/         # 组系统 API
│   │   ├── friends/        # 好友系统 API
│   │   ├── chat/           # 私聊 API
│   │   └── ...
│   ├── upload/             # 文件上传处理
│   └── utils/              # 工具函数
├── database/               # 数据库迁移脚本
│   └── migrations/
├── package.json
├── LICENSE                 # MIT License
└── _routes.json
```

## 🤝 贡献

欢迎提交 Issue 和 Pull Request！

1. Fork 本仓库
2. 创建你的特性分支 (`git checkout -b feature/AmazingFeature`)
3. 提交你的更改 (`git commit -m 'Add some AmazingFeature'`)
4. 推送到分支 (`git push origin feature/AmazingFeature`)
5. 打开一个 Pull Request

## 📄 License

本项目基于 [MIT License](LICENSE) 开源。

## 💰 觉得好的话可以点击下边的微信赞赏码给偶打点钱喵~

<p align="center">
  <img src="donate.png" width="200" alt="微信赞赏码">
</p>

<p align="center">谢谢泥喵~ 😺</p>

---

<p align="center">
  如果这个项目对你有帮助，欢迎给个 ⭐ Star 支持一下！
</p>

---

<a id="english-version"></a>

# 🌍 English Version

<p align="center">
  <sub><i>Language: <a href="#">中文</a> | <b>English</b></i></sub>
</p>

<p align="center">
  <a href="#-features">Features</a> ·
  <a href="#-deployment-guide">Deployment</a> ·
  <a href="STORAGE.md">Storage Channels</a> ·
  <a href="#-screenshot">Screenshot</a> ·
  <a href="#-tech-stack">Tech Stack</a>
</p>

## 🌟 Introduction

FileStore is a **free self-hosted cloud storage** solution built on **Cloudflare Pages**. No VPS required. Forever free. Powered by multiple storage channels (Telegram, R2, S3, Discord, HuggingFace, WebDAV) for **near-infinite storage space**.

### Why FileStore?

- **Completely Free** — No VPS needed, hosted on Cloudflare Pages free tier
- **Infinite Storage** — Multi-channel combo, Telegram channel has no size limit
- **Multi-User** — User registration with independent storage quotas
- **Group Sharing** — Create groups, share files among group members
- **Friend System** — Add friends, private chat, send files
- **File Sharing** — Share links with optional passcode and expiration
- **Admin Panel** — Full management dashboard for users, channels, and settings
- **Mobile Friendly** — Fully responsive design for mobile devices

## ✨ Features

| Feature | Description |
|---------|-------------|
| 📤 Multi-Channel Upload | Telegram / R2 / S3 / Discord / HuggingFace / WebDAV |
| 👥 Multi-User System | Username + password login, independent storage quotas |
| 🔑 Password & Lockout | Admin-set user passwords; 5 failed attempts lock the account for 24 hours |
| 🏠 Group Sharing | Create/join groups, share files within groups |
| 💬 Private Chat | Search users, add friends, real-time messaging |
| 🔗 File Sharing | Passcode + expiration + view/download stats + masked usernames on share pages |
| 📁 Folder Management | Multi-level folders, drag & drop, batch operations |
| 🎨 Dark/Light Theme | Auto-follow system or manual toggle |
| 📱 Mobile Support | Full mobile responsiveness |
| 🔍 Online Preview | Image/video/audio/text preview |
| 📊 Activity Logs | 90-day operation history |
| 🔐 Admin Panel | User management, channel config, system settings |
| 🛡 API Tokens | Admin-created tokens with upload/list/delete/share/manage permissions, shown once |
| ⚙ System Settings | Site title, description, default upload channel, announcement, upload size limit persist and render in the UI |

## 🚀 Deployment Guide

### Prerequisites

- [Cloudflare Account](https://dash.cloudflare.com/) (free tier works)
- [GitHub Account](https://github.com/)
- At least one storage channel account (Telegram Bot recommended)

### Quick Deploy

1. **Fork this repo** or **upload code to your GitHub**

2. **Login to [Cloudflare Dashboard](https://dash.cloudflare.com/)**
   - Go to Workers and Pages → Create application → Pages → Connect to Git
   - Select your forked repo, click deploy
   - Build settings:
     - **Build command:** `npm install`
     - **Build output directory:** `frontend-dist`
     - **Node.js version:** `18` or `20`

3. **Configure Database and Bindings**
   - Create a Cloudflare D1 database, execute the SQL files in `database/migrations/` in filename order, and bind it as `img_d1`.
   - Optional: bind a KV namespace as `img_url` for the legacy KV storage mode.
   - Add a service binding named `SELF` pointing to the same Pages service; share downloads rely on it.
   - The latest migration `0011_add_user_password_security.sql` adds password salt and lockout fields; apply it when upgrading.

4. **Configure Environment Variables** (in Pages project → Settings → Environment variables)

   At least one storage channel is required. Telegram is recommended:

   | Variable | Description | Required |
   | :--- | :--- | :---: |
   | `TG_BOT_TOKEN` | Telegram Bot Token | Recommended |
   | `TG_CHAT_ID` | Telegram Channel ID | Recommended |

   Other channels: see [Storage Channel Configuration](STORAGE.md).

   Optional authentication variables:

   | Variable | Description | Required |
   | :--- | :--- | :---: |
   | `BASIC_USER` | Initial admin username | Optional (recommended) |
   | `BASIC_PASS` | Initial admin password; configure it in Admin → Security so it is stored as PBKDF2 | Optional (recommended) |
   | `AUTH_CODE` | Legacy global user passcode fallback | Optional |
   | `RESET_KEY` | Emergency auth reset key for `/api/auth/resetAuth?key=...`; rotate or remove after use | Optional |

5. **Redeploy** — After adding environment variables, bindings, or migrations, go to Deployments and click "Retry deployment"

### First Login

- Visit your Pages domain
- Normal users sign in with the username and password created by an admin under Users.
- Admin panel: visit `/admin.html` and sign in as an administrator.

### Passwords and Account Security

- Admins set or reset user passwords in the admin panel; the user login page no longer allows passwordless entry.
- Passwords are 6-32 characters and cannot start or end with whitespace.
- Five failed attempts lock the account for 24 hours; an admin can unlock it from the user list.
- A successful login clears the failure counter. Disabled or deleted users lose access immediately.
- User and admin sessions use separate `HttpOnly`, `SameSite=Strict` cookies (`user_session` and `admin_session`).
- Every signed-in API reads the current account from a validated server-side session; expired, revoked, or stale session mappings are rejected.
- Admin → Security changes the admin username/password, legacy global passcode, and rate limit. Changing the admin password revokes all admin sessions and requires signing in again.
- Set `BASIC_USER` and `BASIC_PASS` during deployment when possible. If no admin username/password are configured, the first admin login establishes an admin session; set a password in Security immediately afterward.

### System Settings

Admin → System Settings stores the site title, site description, default upload channel, announcement, and upload size limit in the database. Values are reloaded into the form after refresh and applied to the user login/main pages and upload selector. Saves merge with existing settings instead of clearing other page or storage-channel configuration.

### API Token Security

- The API Token page requires an administrator session or a manage-scoped admin token.
- Scopes are `upload`, `list`, `delete`, `share`, and `manage`; `share` is for `/api/file/shares*` and requires a `username` to identify the share owner; `manage` grants full admin capability, so issue it only to trusted automation.
- The full token is shown once at creation. Only its SHA-256 hash is stored, so it cannot be revealed later.
- Send it as `Authorization: Bearer <token>` (or as the raw token). Delete and recreate a leaked token.
- WebDAV uses a hidden internal token and requires a configured WebDAV username and password.
- Full audit notes: [SECURITY-AUDIT.md](SECURITY-AUDIT.md).

## 📸 Screenshot

<p align="center">
  <img src="screenshot.png" width="800" alt="FileStore Screenshot">
</p>

## 🛠 Tech Stack

- **Frontend:** Vanilla HTML/CSS/JavaScript (zero framework dependency)
- **Backend:** Cloudflare Pages Functions (edge computing)
- **Database:** Cloudflare D1 (SQLite)
- **Storage:** Cloudflare R2 / Telegram Bot API / S3 / Discord / HuggingFace / WebDAV
- **Hosting:** Cloudflare Pages (free)

## 📂 Project Structure

```
FileStore/
├── frontend-dist/          # Frontend files
│   ├── index.html          # Main page
│   └── admin.html          # Admin panel
├── functions/              # Backend API (Pages Functions)
│   ├── api/                # API routes
│   │   ├── auth/           # Authentication
│   │   ├── manage/         # Admin API
│   │   ├── groups/         # Group system API
│   │   ├── friends/        # Friend system API
│   │   ├── chat/           # Private chat API
│   │   └── ...
│   ├── upload/             # Upload processing
│   └── utils/              # Utility functions
├── database/               # Database migrations
│   └── migrations/
├── package.json
├── LICENSE                 # MIT License
└── _routes.json
```

## 🤝 Contributing

Issues and Pull Requests are welcome!

1. Fork the repo
2. Create your feature branch (`git checkout -b feature/AmazingFeature`)
3. Commit changes (`git commit -m 'Add some AmazingFeature'`)
4. Push to branch (`git push origin feature/AmazingFeature`)
5. Open a Pull Request

## 📄 License

This project is licensed under the [MIT License](LICENSE).

## 💰 Support

If you find this project helpful, consider buying me a coffee!

<p align="center">
  <img src="donate.png" width="200" alt="WeChat Donate">
</p>

<p align="center">Thank you! 😺</p>

---

<p align="center">
  If this project helps you, please give it a ⭐ Star!
</p>
