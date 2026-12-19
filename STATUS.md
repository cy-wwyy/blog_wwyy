# 项目状态与交接说明

> 更新时间：2026-12-19。新会话请先读 `CLAUDE.md`（长期约定），再读本文件（当前进度、流程与注意事项）。

## 项目概况

- 单作者个人博客 `blog_wwyy`，中文界面，风格参考「微云的小屋」。
- 技术栈：FastAPI（Python 3.14，uv）+ Next.js 16 App Router（Node 24，npm，TypeScript，Tailwind 4，shadcn/ui on **Base UI**）+ PostgreSQL 18 + Caddy（proxy），四个容器由 Docker Compose 管理。
- 代码仓库：`git@github.com:cy-wwyy/blog_wwyy.git`，分支 `master`。
- 认证：httpOnly Cookie `blog_session` + 数据库 sessions 表（SHA-256 token hash，argon2 密码哈希，`SameSite=Lax` + Origin 同源校验）；登录支持「30 天内免登录」。
- 开发库管理员（本地 dev）：`arya` / `123456`，邮箱 `xxb9611@outlook.com`；由 `backend/scripts/create_admin.py` 创建。真实数据库密码等在未跟踪的 `.env` 中，不要在文档/提交里写任何凭据。

## 已完成进度

### 基础设施
- 后端/前端/Docker 骨架、4 服务 Compose、Caddy 路由（`/api*` → backend:8000，其余 → frontend:3000）、`.env.example`。
- 前端：Next.js 16（cacheComponents、partialPrefetching、standalone output）、`proxy.ts` 未登录访问 `/admin*` 重定向 `/login`、`src/lib/auth-server.ts` 服务端校验当前用户。
- 后端 `enforce_same_origin` 中间件（不安全方法校验 Origin 与 Host）。

### 数据库（SQLModel + Alembic）
- 表：`users`、`sessions`、`categories`（parent_id 树、sort_order）、`tags`、`media`、`posts`（status draft/published，visibility public/unlisted/private，password_hash，slug，summary，content，category_id，cover_media_id，published_at）、`post_tags`、`site_settings`（key + JSONB）、`notifications`。
- 迁移：`b874bfbd6755_init` → `8d6980c5e3e8_create_core_tables` → `cf92050cef22_add_notifications`（均已升级开发库）。
- 测试库 `blog_test`：`tests/conftest.py` 每次测试会话自动创建、跑迁移、结束时 DROP。

### 认证与登录页
- 接口：`POST /api/v1/auth/login`、`POST /api/v1/auth/logout`、`GET /api/v1/auth/me`。
- 登录页复刻参考风格的四个动画小人（鼠标跟随、眨眼、输入窥视、密码可见时回避/偷看）、中文文案、zod 校验（用户名 4–50、密码 4–20）、错误提示位于输入框下方、记住我 30 天。
- 登录成功会创建一条 `login` 类型通知（标题「新登录」，内容含 IP 和解析后的系统/浏览器，原始 UA 存入 `details`）。

### 管理后台（`/admin`）
- 设计：固定使用复刻自 Halo console Ocean 主题的配色与动效（tokens 挂在 `[data-area="admin"]`；渐变流动背景 20s、Canvas 粒子网络 + 气泡、玻璃卡片、粉黄渐变 banner）。后台不随前台主题切换。
- 布局：`AdminShell`（SidebarProvider + 侧边栏 + 顶栏 + 内容区）、侧边栏（内容：概览/通知/文章/分类/标签/媒体；设置：站点设置/外观主题/个人资料；底部查看前台）、顶栏（面包屑 + 通知铃铛 + 账号下拉，含退出登录）。
- 页面：
  - `/admin` 概览：banner「今天写点什么？/ 新建文章」、「最近文章」空态、「内容入口」快捷链接、「最近通知」面板（真实数据）。
  - `/admin/notifications` 通知页（真实功能）：全部/未读筛选（ToggleGroup）、分页（每页 12）、单条标为已读、全部标为已读、删除、加载/错误/空状态。
  - 顶栏通知铃铛（Popover）：未读数角标、最近 6 条、逐条标为已读、全部已读、查看全部通知；未读数 30 秒轮询，操作后失效重取。
  - 其余为占位页（功能开发中）：`/admin/posts`、`/admin/posts/new`、`/admin/categories`、`/admin/tags`、`/admin/media`、`/admin/settings`、`/admin/appearance`、`/admin/profile`。

### 后端通知接口（均需登录）
- `GET /api/v1/notifications`：`unread_only`、`limit`（1–100）、`offset`，返回 `items` / `total` / `unread_count`。
- `GET /api/v1/notifications/unread-count`
- `POST /api/v1/notifications/{id}/read`
- `POST /api/v1/notifications/read-all`
- `DELETE /api/v1/notifications/{id}`
- 类型枚举：`login | comment | reply | like | system`（后续评论/回复/点赞可直接复用）。

### 测试与工具
- 后端：`cd backend && uv run pytest`，共 31 个测试通过（`tests/api/test_auth.py`、`tests/api/test_notifications.py`、`tests/test_origin.py`、`tests/test_security.py` 等）。`uv run ruff check .` 与 `uv run ty check` 均通过；仓库目前不强制 `ruff format`。
- 前端：`npx tsc --noEmit`、`npm run lint` 通过；Playwright E2E 共 11 个通过（`e2e/login.spec.ts`、`e2e/admin.spec.ts`、`e2e/notifications.spec.ts`）。
- 类型生成：后端运行后 `cd frontend && npm run generate-api`（openapi-typescript 输出 `src/lib/api/schema.d.ts`）。
- 已安装项目级 skills：`.claude/skills/fastapi`、`.claude/skills/shadcn`、`.claude/skills/frontend-design`，`skills-lock.json` 已跟踪。

## 开发流程（用户已确认）

- **阶段内不重建镜像，用宿主机热更新开发**：
  1. 保留 db 容器，停掉业务容器：`sg docker -c "docker compose stop frontend backend proxy"`（db 端口 `127.0.0.1:5432` 已映射到宿主机）。
  2. 后端：`cd backend && uv run fastapi dev`（8000，热重载）；前端：`cd frontend && npm run dev`（3000，`/api` 已 rewrite 到 `localhost:8000`）；访问 `http://localhost:3000`。需要迁移时 `uv run alembic upgrade head`。
  3. 首次切到本地 dev 时需验证 Next dev `/api` rewrite 下登录是否通过后端 Origin/Host 校验；若被 403 拦截，再加仅 dev 生效的 origin 白名单，不影响生产配置。
- **阶段结束再重建（只重建改动的服务）**：`sg docker -c "docker compose up -d --build --wait backend"` / `frontend`（或一起），然后跑后端 pytest 与前端 E2E（E2E 走 Caddy `http://localhost`，依赖已构建镜像）。
- **生成 API 类型**：需要运行中的后端（容器或本地 8000）。

## 本机环境注意

- 当前 shell 进程不在 `docker` 组内，Docker 命令需用 `sg docker -c "..."` 包裹。
- Docker CLI 的 compose/buildx 插件位于 `~/.docker/cli-plugins`（系统包缺失，手动安装）。
- `compose.yml` 中 backend/frontend 保留 `build.network: host`：此虚拟机有本地 DNS 代理会拦截容器内 DNS，导致构建无法解析域名；云服务器上无害。
- `compose.override.yml` 将 db(5432) 和 backend(8000) 仅发布到 `127.0.0.1`。
- 不要提交：`.env`、`reference/`、`docs/agents/`、`.vscode/`、`.venv/`、`node_modules/`、`.next/`、`test-results/`。
- 不要在本仓库或日志中保存任何线上/Halo 凭据。

## 关键约束（详见 `CLAUDE.md`）

- 后端横向分层：`app/api/routes`、`app/core`、`app/models.py`、`app/crud.py`；Python 依赖与工具一律走 `uv`；SQLModel + Alembic + psycopg3；Ruff + ty + pytest。
- 前端所有 UI 必须先查 `frontend/src/components/ui`，组合现有 shadcn 组件，缺失时 `npx shadcn@latest add <component>`，不允许手写相似样式。
- 组件基座是 **Base UI**：用 `render` 属性（不是 `asChild`），toast 用 Base UI `toast.add()`。
- shadcn 规则：语义化颜色 token、`gap-*` 代替 `space-y-*`、`size-*`、表单用 `FieldGroup`/`Field`、`data-invalid`/`aria-invalid`、按钮内图标加 `data-icon`、Dialog/Sheet/Drawer 必须有 Title。
- 后台固定 Ocean 主题（`[data-area="admin"]` tokens + `.admin-*` 工具类）；前台主题规划：内置主题注册表，每个主题 = 布局变体组件 + 自己的设计 tokens（颜色/字体/圆角/间距），通过 `site_settings` 的 `appearance`（`{"theme": "<id>"}`）切换，未知 id 回退默认主题。
- 文章正文存 Markdown，后端用 markdown-it-py + mdit-py-plugins + nh3 渲染；文章编辑先用 textarea + 后端预览接口。
- 单一事实来源：领域术语见 `GLOSSARY.md`，长期约定见 `CLAUDE.md`。

## 后续路线（建议顺序）

1. **核心 MVP 后台**：分类树 CRUD（父子层级、排序）、标签 CRUD、文章 CRUD（草稿/发布、可见性、密码保护、slug、摘要、分类/标签关联）+ Markdown 编辑器与服务端预览接口、个人资料/修改密码。
2. **媒体库**：上传、列表、删除，文章封面选择。
3. **站点设置与外观主题**：`site_settings` 读写界面、`appearance` 主题切换、前台主题注册表与默认主题（曾记录的 Mochi 参考配色：`#2563eb`、`#f8fafc`、`#0f172a`、网格 `#cbd5e147`、圆角 `.75rem`、Plus Jakarta Sans / JetBrains Mono）。
4. **前台公开页面**：首页、文章详情、归档、分类/标签页、关于；独立页面需要新增 `pages` 表。
5. **互动功能**：自建评论（通知类型 `comment`/`reply`）、点赞（`like`），复用现有 notifications 表与铃铛。
6. **上线准备**：`COOKIE_SECURE=true`、HTTPS、备份与部署。

## 已知事项 / 踩坑记录

- Next 16 的路由 Activity 会在 DOM 中保留上一路由（隐藏），E2E 用宽松选择器可能匹配多个元素；定位列表/页面元素时需限定到当前可见容器（参考 `e2e/notifications.spec.ts` 中 `listCard` 的写法）。
- Base UI `Button` 配合 `render={<Link />} nativeButton={false}` 渲染出的 `<a>` 带 `role="button"`，E2E 中按 `button` 角色定位；这是当前项目通用写法。
- E2E 登录会写入开发库通知数据；`e2e/notifications.spec.ts` 开头会先 `read-all` 清理未读再构造确定性数据。开发库中可能累积历史 sessions/notifications，属正常测试残留。
