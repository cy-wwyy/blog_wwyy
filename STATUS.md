# 项目状态与交接说明

> 更新时间：2026-12-20。新会话请先读 `CLAUDE.md`（长期约定），再读本文件（当前进度、流程与注意事项）。

## 交接快照（下一窗口：打磨细节）

- 当前阶段：功能已全部实现并提交；生产 Compose 栈（`http://localhost`）正在运行（`db` / `backend` / `frontend` / `proxy` 均 Up，镜像已是最新代码），宿主机 dev 服务当前未启动。后台管理员 `arya` / `123456`，当前前台主题 `flavor`。
- **重要：开发库不要随意重跑 `seed_demo --reset`**。站点标题、作者名、描述等已在后台改为「微云」相关文案，头像/简介为空（前端用首字「微」回退）；重置会覆盖这些设置并重新生成演示内容。
- 验收截图在 `.scratch/acceptance/`（68 张，已按当前「微云」身份 + 小螃蟹 + 新封面刷新），小螃蟹特写在 `.scratch/acceptance/crab/`；`.scratch/` 已加入 `.gitignore`，仅本地保留。
- 如需热更新开发：按下方「开发流程」停 `frontend backend proxy` 容器，在宿主机起 `uv run fastapi dev` 与 `npm run dev`，访问 `http://localhost:3000`。
- 下一窗口建议的打磨清单（按优先级）：
  1. **残留的「述尔」占位身份**：`frontend/src/themes/harmony/HarmonyQuoteWidget.tsx` 每日一句作者写死为「述尔」；`backend/scripts/seed_demo.py` 的 SEO keywords、关于页正文、友链「述尔」（以及库里关于页/友链等演示内容）仍含「述尔」，应改为「微云」或改成从站点作者名读取。
  2. **主题视觉细节**：对照参考站（are.ink / biibii.cn）逐页微调间距、字号、移动端与明暗色细节；检查无头像时的首字回退在 Flavor 顶栏/侧栏、Harmony 作者卡中的观感。
  3. **小螃蟹**：举牌动作出现频率可适当提高（目前随机 3–6 个动作里加权出现）；移动端尺寸/触控反馈；与灯箱/搜索浮层/评论区弹层的层级；无落脚线页面的兜底位置。
  4. **Lexical 编辑器**：表格目前是原始 Markdown 块（可加提示或可视化）、脚注/HTML 块编辑体验、自动保存草稿、预览与正文同步滚动。
  5. **内容与占位替换**：演示文章/配图/友链头像均来自参考站占位，上线前替换；`/about` 与文章正文里的旧人设文案统一。
  6. **上线准备**：`COOKIE_SECURE=true`、HTTPS、`SITE_BASE_URL`、备份、替换演示图片。

## 项目概况

- 单作者个人博客 `blog_wwyy`，中文界面。
- 技术栈：FastAPI（Python 3.14，uv）+ Next.js 16 App Router（Node 24，npm，TypeScript，Tailwind 4，shadcn/ui on **Base UI**）+ PostgreSQL 18 + Caddy（proxy），四个容器由 Docker Compose 管理。
- 代码仓库：`git@github.com:cy-wwyy/blog_wwyy.git`，分支 `master`。
- 认证：httpOnly Cookie `blog_session` + 数据库 sessions 表（SHA-256 token hash，argon2 密码哈希，`SameSite=Lax` + Origin 同源校验）；登录支持「30 天内免登录」。
- 开发库管理员（本地 dev）：`arya` / `123456`，邮箱 `xxb9611@outlook.com`；由 `backend/scripts/create_admin.py` 创建。真实数据库密码等在未跟踪的 `.env` 中，不要在文档/提交里写任何凭据。
- 前台与后台主题完全独立：后台固定 Ocean 主题（`[data-area="admin"]`），前台使用主题注册表（当前两套内置主题，见下）。

## 已完成进度

### 基础设施
- 后端/前端/Docker 骨架、4 服务 Compose、Caddy 路由（`/api*` → backend:8000，其余 → frontend:3000）、`.env.example`。
- 前端：Next.js 16（cacheComponents、partialPrefetching、standalone output）、`proxy.ts` 未登录访问 `/admin*` 重定向 `/login`、`src/lib/auth-server.ts` 服务端校验当前用户。
- 后端 `enforce_same_origin` 中间件（不安全方法校验 Origin 与 Host）；新增 `EXTRA_ALLOWED_ORIGINS`（默认空，生产不生效）：本地 dev 通过 Next 3000 端口 rewrite 访问后端时加入 `http://localhost:3000,http://127.0.0.1:3000`（已写入本地 `.env`，`.env.example` 有注释说明）。
- 媒体文件存储：本地目录 `UPLOAD_DIR`（dev 默认 `backend/uploads`；Docker 为 `/data/uploads` 并挂载 `uploads` 卷），通过 `/api/v1/media/files/{storage_key}` 公开访问。

### 数据库（SQLModel + Alembic）
- 既有表：`users`、`sessions`、`categories`（parent_id 树、sort_order）、`tags`、`media`、`posts`（status draft/published，visibility public/unlisted/private，password_hash，slug，summary，content，category_id，cover_media_id，published_at）、`post_tags`、`site_settings`（key + JSONB）、`notifications`。
- 新增：`posts.is_pinned`、`posts.views`；`pages`、`memos`、`shelf_items`（book/movie/series，status wishlist/doing/done，rating 1–10）、`friend_links`、`comments`（先审后发，pending/approved/rejected，parent_id 一层回复）、`post_likes`、`comment_likes`（均按 visitor_hash 去重）。
- 迁移：`b874bfbd6755_init` → `8d6980c5e3e8_create_core_tables` → `cf92050cef22_add_notifications` → `748183f2107b_add_content_models_and_post_fields`（均已升级开发库）。
- 测试库 `blog_test`：`tests/conftest.py` 每次测试会话自动创建、跑迁移、结束时 DROP。

### 认证与个人资料
- 接口：`POST /api/v1/auth/login`、`POST /api/v1/auth/logout`、`GET /api/v1/auth/me`、`PATCH /api/v1/auth/me`（显示名/邮箱/简介）、`POST /api/v1/auth/change-password`。
- 登录页保持原有动画小人设计；登录成功创建 `login` 通知。

### 后端 API（全部已实现并有测试覆盖）
- **Markdown 渲染** `app/core/markdown.py`：markdown-it-py（commonmark + table/strikethrough + footnote/tasklists/deflist）、Pygments 代码块（`div.codeblock` + 行号 `.ln` + 语言标签）、标题 id、外链 `target=_blank rel=noopener noreferrer`、nh3 白名单清洗；摘要提取与阅读时长（约 300 字/分钟）。
- **公开接口** `/api/v1/public/*`：
  - `GET /site`（站点配置、社交链接、外观主题、作者）
  - `GET /home`（Hero 推荐、热门 4 篇、最新 10 篇、标签、最新评论、统计数）
  - `GET /posts`（分页，支持 category/tag 过滤）、`GET /posts/{slug}`（阅读数 +1、密码锁定、prev/next、相关推荐、liked 状态）、`POST /posts/{slug}/unlock`、`POST /posts/{slug}/like`
  - `GET /archives`、`GET /categories`（含子分类聚合计数与最近 3 篇）、`GET /categories/{slug}`、`GET /tags`（全部标签含计数）、`GET /tags/{slug}`、`GET /search`
  - `GET /pages/{slug}`、`GET /memos`、`GET /shelf`、`GET /links`
  - `GET /posts/{slug}/comments`、`POST /posts/{slug}/comments`（待审核、蜜罐、20 秒频率限制、写入 comment/reply 通知）、`POST /comments/{id}/like`
  - `GET /feed.xml`、`GET /sitemap.xml`
- **媒体**：`GET /api/v1/media/files/{storage_key}` 公开文件；`GET/POST/DELETE /api/v1/media`（需登录，Pillow 校验 JPG/PNG/WebP/GIF、≤10MB、解析宽高）。
- **后台接口**（均需登录）：
  - 文章：`GET/POST /api/v1/posts`（筛选/分页）、`GET/PATCH/DELETE /api/v1/posts/{id}`、`POST /api/v1/posts/preview`
  - 分类/标签：`/api/v1/categories`、`/api/v1/tags` CRUD（slug 自动生成、循环/占用校验、删除保护）
  - 页面/闪念/书影/友链：`/api/v1/pages`、`/memos`、`/shelf`、`/links` CRUD
  - 评论：`GET /api/v1/comments`（状态筛选、计数）、`PATCH /{id}`、`POST /{id}/reply`（作者回复直接通过）、`DELETE /{id}`
  - 设置：`GET /api/v1/settings`、`PUT /api/v1/settings/{site|social|appearance}`；`GET /api/v1/overview`
  - 通知接口沿用原有 `/api/v1/notifications*`。

### 前台（两套主题，共用同一套公开接口与数据）
- 主题注册表：`frontend/src/themes/registry.ts`（未知/缺省回退 `flavor`）；`site_settings.appearance = {"theme": "flavor" | "harmony"}`，在后台「外观主题」页切换；`frontend/src/themes/catalog.ts` 提供后台展示用的纯元数据。
- 公共路由在 `frontend/src/app/(public)/`：`/`、`/post`、`/post/[slug]`、`/archives`、`/categories`、`/category/[slug]`、`/tags`、`/tag/[slug]`、`/about`（pages slug=about）、`/page/[slug]`、`/memos`、`/shelf`、`/links`、`/search`；根路由 `src/app/feed.xml/route.ts`、`sitemap.xml/route.ts` 代理后端 XML。
- **Flavor（复刻 are.ink）**：黑纸白字 + 朱砂红 `#ff3546`；深色默认可切浅色（`localStorage` 键 `blog-theme-mode`，`<html data-mode>`）；固定 56px 半透明顶栏、头像站名、6 项导航（博客/关于带通栏下拉二级菜单）、搜索浮层（⌘/Ctrl+K、↑↓/Enter/Esc）、移动端整屏抽屉菜单；首页通栏 Hero（`site.hero_image_url` 或推荐文章封面）、热门文章桌面四宫格 / 手机聚光灯轮播（自动轮播 + 红色进度线）、最新文章列表 + 侧栏（头像、签名、前 12 标签）；文章页沉浸题图、正文排版、代码块复制、图片灯箱、THE END、标签、点赞、推荐阅读、上下篇、评论；归档/分类/标签/闪念/书影/友链/关于/搜索页面均已实现同语言样式。
- **HarmonyHues（复刻 biibii.cn）**：浅灰底 `#f2f3f4` + 蓝 `#165dff` + 圆角卡片与柔和阴影；浅色默认可切深色；悬浮点阵圆角导航（下拉/移动端菜单/搜索/主题切换）；轮播头图 + 三栏卡片流（移动端两列）；右侧栏小组件（日期问候 + 每日一句「换一句」、热门文章排行 + 进度条、最新评论、标签云）；文章页卡片题图（面包屑/标题/元信息）+ 正文卡片 + 侧栏作者资料卡（文章/分类/评论/标签统计）+ 热门文章 + 标签云；其余页面按卡片语言实现。
- 共享交互组件：`SearchOverlay`、`PublicComments`（先审后提示、一级回复、评论点赞、昵称/邮箱/网站本地记忆）、`PostLikeButton`、`PasswordGate`、`ArticleEnhancer`（代码复制、图片灯箱）。
- **Clawd 像素小螃蟹**（`src/components/public/clawd-crab.tsx`，挂在 `(public)/layout.tsx`）：所有前台主题共用，后台不显示。Canvas 程序化像素精灵，自动扫描页面横向分割线/卡片与图片底边作为落脚面，排除顶部固定导航遮挡；随机从边缘升起，执行行走/奔跑/张望/挥手/跳跃/举牌/跳舞/思考/敲电脑/看书/晕眩等动作后沉下；视线跟随指针、靠近时挥手或逃开、点击会跳起撒彩纸、连续戳 3 次会晕；举牌文字常量 `sign="微云"`（传参自 layout）；尊重 `prefers-reduced-motion`；路由切换时销毁重建。Flavor 的存档/关于页标题线与 Harmony 的 `.hm-page-header` 补了底边线作为落脚面。
- 日期统一按 `Asia/Shanghai` 格式化，避免 SSR/客户端水合不一致。

### 管理后台（保持 Ocean 主题）
- 侧边栏新增：页面、评论、闪念、书影、友链。
- `/admin` 概览：真实统计卡片（文章/待审评论/媒体/总阅读/分类标签/页面闪念）、最近文章、内容入口、快捷入口、最近通知。
- `/admin/posts`：搜索（防抖）、状态/可见性/分类筛选、分页、行内发布/撤回/查看前台/编辑/删除（确认弹窗）。
- `/admin/posts/new`、`/admin/posts/[id]`：标题、slug、**Lexical 编辑器**（Meta 开源；`@lexical/markdown` 双向转换 Markdown，自定义 `ImageNode` 与 `RawBlockNode` 保证图片与 Markdown 表格无损往返；工具栏含撤销/重做、正文/H2/H3/引用/代码块、加粗/斜体/下划线/删除线/行内代码、无序/有序/任务列表、链接 Dialog、插入图片（媒体库）、Markdown 快捷输入；编辑/分栏/预览三种视图，预览调用后端渲染接口）、发布设置（状态/可见性/置顶/分类/密码设置与清除）、封面临时选择/移除、标签多选与快速新建、摘要。
- `/admin/categories`（树形缩进、父分类/排序/上下级循环校验、删除保护）、`/admin/tags`（搜索、增删改）、`/admin/media`（多图上传、预览、复制地址、删除）、`/admin/comments`（状态筛选/计数、通过/拒绝/回复/删除）、`/admin/pages`（Markdown 编辑、发布开关）、`/admin/memos`、`/admin/shelf`（类型/状态/评分/日期/封面/短评）、`/admin/links`（头像媒体库选择、排序、启用开关）、`/admin/settings`（站点信息、SEO、头像/首页头图选择、首页推荐文章来源、社交链接）、`/admin/appearance`（两套主题卡片切换 + 预览）、`/admin/profile`（资料与修改密码）。
- 通用组件：`ConfirmDialog`、`MediaPickerDialog`（上传/选择/分页）、`AdminPager`；Base UI toast 已挂载到 `Providers`。

### 演示数据与验收
- 种子脚本：`backend/scripts/seed_demo.py`（**仅开发用**）。会重置内容表并创建：管理员 `arya`/`123456`（显示名「微云」）、站点设置（主题 flavor、站点标题「微云」、头图、推荐文章 `indie-blog-is-not-dead`；头像/简介为空使用首字回退）、8 分类、56 标签（全部挂到文章）、12 篇已发布 + 草稿/不列出/私密/密码(`123456`) 测试文章、关于页、6 条闪念、6 条书影、6 条友链、评论（已通过/待审/回复/作者回复/点赞）、点赞与通知。占位图片在 `backend/scripts/seed_assets/`（取自参考站 CDN，仅用于本地视觉验收，上线前应替换）；其中封面 `clawd-crab.webp` 的举牌文字已改为「微云」。
- 用法：`cd backend && uv run python -m scripts.seed_demo --reset`；Docker 内：`sg docker -c "docker compose run --rm backend python -m scripts.seed_demo --reset"`（同时填充 `uploads` 卷）。
- 验收截图：`.scratch/acceptance/`（68 张 PNG，桌面 1440 / 移动 390，Flavor 深/浅、HarmonyHues 浅/深，全部前台页面 + 全部后台页面 + 编辑器；由生产 Compose 栈 `http://localhost` 截取）。小螃蟹截图在 `.scratch/acceptance/crab/`（两套主题首页小螃蟹 + 举牌「微云」特写）。

### 测试与工具
- 后端：`cd backend && uv run pytest`，共 **46 个测试通过**（新增 `tests/test_markdown.py`、`tests/api/test_content.py`，覆盖分类/标签/文章生命周期与可见性/密码/点赞/评论审核回复点赞/页面/闪念/书影/友链/设置/搜索归档/媒体上传/资料改密/概览/feed/sitemap；`tests/test_origin.py` 新增 extra origin 测试）。`uv run ruff check .` 与 `uv run ty check` 通过。
- 前端：`npx tsc --noEmit`、`npm run lint`、`npm run build` 通过；Playwright E2E 共 **11 个通过**（`e2e/admin.spec.ts` 已更新文章页断言，`login.spec.ts`、`notifications.spec.ts`）；已在 Docker 栈 `http://localhost` 跑通。
- 类型生成：后端运行后 `cd frontend && npm run generate-api`。
- 已安装项目级 skills：`.claude/skills/fastapi`、`.claude/skills/shadcn`、`.claude/skills/frontend-design`，`skills-lock.json` 已跟踪。

## 开发流程（用户已确认）

- **阶段内不重建镜像，用宿主机热更新开发**：
  1. 保留 db 容器，停掉业务容器：`sg docker -c "docker compose stop frontend backend proxy"`（db 端口 `127.0.0.1:5432` 已映射到宿主机）。
  2. 后端：`cd backend && uv run fastapi dev`（8000，热重载）；前端：`cd frontend && npm run dev`（3000，`/api` rewrite 到 `localhost:8000`）；访问 `http://localhost:3000`。需要迁移时 `uv run alembic upgrade head`。登录等不安全方法已通过 `.env` 的 `EXTRA_ALLOWED_ORIGINS` 放行 3000 源。
  3. 需要 API 类型更新时运行 `npm run generate-api`。
- **阶段结束再重建（只重建改动的服务）**：`sg docker -c "docker compose up -d --build --wait backend"` / `frontend`（或一起），然后跑后端 pytest 与前端 E2E（E2E 走 Caddy `http://localhost`，依赖已构建镜像）。

## 本机环境注意

- 当前 shell 进程不在 `docker` 组内，Docker 命令需用 `sg docker -c "..."` 包裹。
- Docker CLI 的 compose/buildx 插件位于 `~/.docker/cli-plugins`（系统包缺失，手动安装）。
- `compose.yml` 中 backend/frontend 保留 `build.network: host`：此虚拟机有本地 DNS 代理会拦截容器内 DNS，导致构建无法解析域名；云服务器上无害。
- `compose.override.yml` 将 db(5432) 和 backend(8000) 仅发布到 `127.0.0.1`。
- 不要提交：`.env`、`reference/`、`docs/agents/`、`.vscode/`、`.venv/`、`node_modules/`、`.next/`、`test-results/`；`backend/uploads/` 已加入 `.gitignore`。
- 不要在本仓库或日志中保存任何线上/Halo 凭据。

## 关键约束（详见 `CLAUDE.md`）

- 后端横向分层：`app/api/routes`、`app/core`、`app/models.py`、`app/crud.py`；Python 依赖与工具一律走 `uv`；SQLModel + Alembic + psycopg3；Ruff + ty + pytest。
- 前端所有 UI 必须先查 `frontend/src/components/ui`，组合现有 shadcn 组件，缺失时 `npx shadcn@latest add <component>`，不允许手写相似样式。
- 组件基座是 **Base UI**：用 `render` 属性（不是 `asChild`），toast 用 Base UI `toast.add()`；`Select` 若未给 `items` prop，`SelectValue` 需显式写中文子节点，否则显示原始 value。
- shadcn 规则：语义化颜色 token、`gap-*` 代替 `space-y-*`、`size-*`、表单用 `FieldGroup`/`Field`、`data-invalid`/`aria-invalid`、按钮内图标加 `data-icon`、Dialog/Sheet/Drawer 必须有 Title。
- 后台固定 Ocean 主题（`[data-area="admin"]` tokens + `.admin-*` 工具类）；前台主题 CSS 全部限定在 `.theme-flavor` / `.theme-harmony` 下，互不影响。
- 文章正文存 Markdown，后端用 markdown-it-py + mdit-py-plugins + nh3 渲染；后台编辑器使用 Lexical（Markdown 往返，表格以原始 Markdown 块保留，图片用自定义节点）。
- 单一事实来源：领域术语见 `GLOSSARY.md`，长期约定见 `CLAUDE.md`。

## 后续路线（建议）

- 近期打磨项见文首「交接快照」中的打磨清单。
- 中期增强：文章目录（TOC）、站内统计（PV/UV）、评论邮件/更多反垃圾、更多内置主题；为管理后台主要 CRUD 与前台主题切换补充 E2E。

## 已知事项 / 踩坑记录

- Next 16 的 `cacheComponents` 下，动态取数/读取 `params`/`searchParams` 的页面需要每页导出 `export const instant = false`（或数据包在独立 Suspense 内）；公开页面与 `/admin/posts/[id]` 已加。
- Next 16 的路由 Activity 会在 DOM 中保留上一路由（隐藏），E2E 用宽松选择器可能匹配多个元素；定位列表/页面元素时需限定到当前可见容器（参考 `e2e/notifications.spec.ts` 中 `listCard` 的写法）。
- Base UI `Button` 配合 `render={<Link />} nativeButton={false}` 渲染出的 `<a>` 带 `role="button"`，E2E 中按 `button` 角色定位；概览页快捷入口因此避免使用以「通知」开头的按钮文案，以免与顶栏通知铃铛的 `/^通知/` 选择器冲突。
- 日期显示统一用 `frontend/src/lib/format.ts`（固定 `Asia/Shanghai`），不要在组件里直接用 `new Date(...).getDate()` 等本地时区方法，否则 SSR 与客户端水合会不一致。
- React 19 ESLint 规则 `react-hooks/set-state-in-effect` 禁止在 effect 中同步 setState：路由变化重置菜单用 render 期间比较 `prevPathname` 的派生状态写法；DOM 测量/读取 localStorage 放进 `requestAnimationFrame`；SearchOverlay 通过 `key` 重挂载重置状态。
- Lexical 编辑器首次挂载时父组件状态可能尚未从接口数据初始化，编辑页用 `ready` 状态确保数据回填后才挂载 `LexicalEditor`；Markdown 表格不走 Lexical 表格节点，而是预处理成占位符后替换为 `RawBlockNode`，导出时仍为原 Markdown。
- E2E 登录会写入开发库通知数据；`e2e/notifications.spec.ts` 开头会先 `read-all` 清理未读再构造确定性数据。开发库中可能累积历史 sessions/notifications，属正常测试残留；跑截图前可用 seed 脚本重置。
- 小螃蟹依赖页面横向边线落脚，扫描时排除 `hr` 与接近页面底色的边框，并排除 fixed/sticky 顶部容器；新增主题需要保证有可用的横向分割线或卡片/图片底边，且主题 CSS 作用域与 `.clawd-crab-root` 的 z-index 层级协调（小螃蟹在正文之上、弹窗/灯箱之下）。
- 开发库/后台演示数据来自 seed 脚本，主题当前为 `flavor`；站点标题/作者名/描述已在后台改为「微云」相关文案，非必要不要重跑 `seed_demo --reset`。
