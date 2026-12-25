# 项目状态与交接说明

> 更新时间：2026-12-25（最新提交 `abb5b11` 已推送并同步线上；前端组件化/函数化抽离重构已部署，仅重建 frontend；本地开发环境已停止）。新会话请先读 `CLAUDE.md`（长期约定），再读本文件（当前进度、流程与注意事项）。

## 当前环境与交接状态（2026-12-25）

- Git：工作区干净，`master` 与 `origin/master` 同步，最新提交 `abb5b11`（前端组件化抽离重构，已部署）；生产 `/opt/blog_wwyy` 当前 HEAD `abb5b11`。
- 线上：`https://weiyun.xin` 四容器（db/backend/frontend/proxy）健康运行；部署前生产 DB 备份在服务器 `/root/blog-db-backup-20261222-174548.sql.gz`；最新部署仅重建 `frontend`（无后端/迁移改动），冒烟 `/api/v1/health` ok、首页/登录页等 200、`/admin*` 307、前后端日志无报错；线上 AI 供应商/模型配置仍为空，需要在线上后台「AI 配置」填写后才能使用 Copilot/测试连接。
- 本地开发环境：**已全部停止**（本地后端 `fastapi dev`、前端 `npm run dev`、Docker `blog_wwyy-db-1` 均已停；3000/8000/5432 无监听；未触碰其他无关进程）。恢复开发时按 CLAUDE.md：启动本地 db 容器（`sg docker -c "docker compose up -d db"`）→ `cd backend && uv run fastapi dev`（8000）→ `cd frontend && npm run dev`（3000），访问 `http://localhost:3000`；需要迁移时 `uv run alembic upgrade head`（开发库当前已在 `b1c2d3e4f5a6` head）。
- 验证基线：后端 `ruff` / `ty` / `pytest`（90 passed）；前端 `tsc --noEmit` / `lint` / `npm run build` 通过；Playwright E2E 11 passed（`PLAYWRIGHT_BASE_URL=http://localhost:3000`）。
- Copilot 最新行为：650ms 防抖、Tab 接受后自动触发下一段、Esc 忽略、`Alt+\` 手动触发、请求中右下角 loading；后端限流默认 30 次/分钟、上游失败冷却 5 秒、同上下文缓存 2 分钟（前后端均有缓存）；ghost text 在 MDXEditor 富文本与 CodeMirror 源码/差异模式均可用。

## 前端组件化 / 函数化抽离重构（2026-12-25，已提交并部署）

- 提交 `abb5b11 Extract shared frontend components and split large admin views` 已推送 `origin/master`；生产 `/opt/blog_wwyy` 已同步，仅重建 `frontend` 镜像并 `docker compose -f compose.yml -f compose.prod.yml up -d --wait frontend`（backend/db/proxy 未重启，无新迁移）。
- 线上冒烟：`/api/v1/health` 返回 ok；`/`、`/login`、`/post`、`/guestbook`、`/albums`、`/footprints` 200；`/admin`、`/admin/ai`、`/admin/settings`、`/admin/posts` 307 到 `/login`；frontend 启动日志正常、backend 近 5 分钟无 error/exception。
- 一、公共工具收拢：新增 `lib/categories.ts`（分类树/扁平化/预排序，替换编辑器、分类管理、两套主题分类页与 HarmonyNav 的 5 份实现）、`lib/avatar.ts`（3 份 `avatarColor`）、`formatBytes` 并入 `lib/format.ts`、`shelfStatusLabel` 并入 `lib/labels.ts`；通知项相对时间改用 `relativeTime`；Flavor/Harmony 的 `About` 与 `PageView` 重复组件合并。
- 二、媒体选择器统一：`media-picker-dialog.tsx` 导出单选 `MediaPickerDialog` 与新增多选 `MediaMultiPickerDialog`（支持 `existingIds`、未引用筛选、全选、确认计数、`AdminPager`）；删除相册/足迹内重复的 `AlbumPhotoPickerDialog`/`PointPhotoPickerDialog`；新增 `useMediaUploader`（媒体库、单/多选选择器共用上传与 toast）。
- 三、大视图拆分：`settings-appearance-profile-views.tsx` 拆为 `settings-view.tsx`（站点/社交/通知三段 + `useSettingSaver`）/`appearance-view.tsx`/`profile-view.tsx`；AI 配置拆为 `ai-settings-model.ts`（纯逻辑/级联删除/模型合并）、`ai-models-tab.tsx`、`ai-features-tab.tsx`、`ai-rag-tab.tsx`、`ai-provider-dialog.tsx`、`ai-model-dialog.tsx`、`ai-kb-dialog.tsx`、`ai-app-dialog.tsx`；文章编辑器拆出 `post-editor-utils.ts`（统一快照/payload 构建/本地草稿存取）、`post-settings-sheet.tsx`、`post-revision-sheet.tsx`，并新增共享 `SeoFields`（页面弹窗复用）；足迹拆出 `journey-form-dialog.tsx`、`point-form-dialog.tsx`、`footprint-widgets.tsx`、`journey-detail-view.tsx`；相册拆出 `album-form-dialog.tsx`、`album-photo-card.tsx`、`album-detail-view.tsx`；Markdown 编辑器拆出 `markdown-editor-config.ts`、`editor-toolbar.tsx`、`copilot-ghost.tsx`、`use-rich-copilot.ts`、`lib/copilot-rich.ts`；新增 `CoverImagePicker`（相册/行程/书影复用）、`AdminQueryState`/`AdminEmptyState`、`runAdminAction`、`useDebouncedValue`、`useItemSelection`。
- 四、评论/留言板：前台新增 `lib/comment-storage.ts`、`themes/shared/comment-form.tsx`、`comment-thread.tsx`，`PublicComments`/`PublicGuestbook` 复用同一表单与节点组件；后台新增 `moderation-components.tsx`（状态筛选/批量操作条/审核卡片/回复弹窗），`comments-view.tsx`/`guestbook-view.tsx` 改用共享组件与 hooks。
- 验证：`npx tsc --noEmit`、`npm run lint`、`npm run build` 通过；后端 `uv run pytest -q` 90 passed；Playwright E2E 11 passed（首次失败仅为 Next dev 冷编译 `/admin/posts` 超 5s 断言，热编译后全过）；临时浏览器冒烟 6/6（设置/外观/资料、AI 配置 tabs 与弹窗、编辑器设置 Sheet + 封面选择器、相册/足迹弹窗、评论/留言板后台、媒体库、公开页与评论/留言表单）及流程验证 2/2（AI 供应商发现模型→选择→保存→刷新持久化→还原原始配置；新建草稿→跳转编辑页→彻底删除清理），临时脚本已删除。
- 备注：2026-12-25 本地网络无法直连 GitHub（TCP 22 不可达），提交通过生产服务器推送 `origin/master`；本地 dockerd 默认 `journald` 日志驱动不可用，测试时用临时 compose override 以 `json-file` 重建了本地 `db` 容器（数据卷 `blog_wwyy_pgdata` 保留）。

## AI 配置入口（2026-12-23）

- 调研 Halo：AI 功能不是系统原生，而是官方应用市场插件——`AI 助手`（app-riNgb，要求 Halo ≥ 2.26.0），依赖统一的模型基础插件 `AI Foundation`（app-acslk9nu，管理供应商 / 模型 / 代理）；`AI 助手` 插件设置负责功能开关与模型绑定，知识库 / 问答应用 / 前台场景在 Console 的「智能问答」菜单。Copilot、文章属性生成、文章总结免费；Editor Agent 与新建知识库 / 问答应用需专业版/商城版许可证。
- 本站新增独立 `/admin/ai`「AI 配置」入口页（侧栏「设置」分组 + 顶栏面包屑），仅做配置入口，暂不接入编辑器、文章生成、搜索或前台问答：
  - 模型服务：全局代理、供应商（名称 / 类型 / Base URL / API Key / 启用）与模型（所属供应商 / 模型 ID / 显示名称 / capabilities / 启用）。
  - 助手功能：Copilot、文章属性生成（可勾选生成字段）、文章自动总结、Editor Agent、RAG 智能问答的启用开关与模型绑定，并标注免费 / 需许可证。
  - 智能问答：知识库（嵌入模型 / 向量维度 / 内容范围）、问答应用（知识库 / 聊天模型 / 开场白 / 系统提示词 / Top K / 相似度阈值 / 启用），以及搜索弹窗 / 全局悬浮气泡 / 编辑器问答面板的「待接入」入口预留。
- 后端：新增 `AISettings` 等模型（`providers` / `models` / `features` / `knowledge_bases` / `qa_apps`，含引用与 URL 校验），注册为 `site_settings` 的 `ai` 键并仅在 `AdminSettingsPublic.ai` 返回（公开 `/public/site` 不暴露；API Key 也不是公开字段）；前端 `schema.d.ts` 已重新生成。
- 供应商测试与模型发现（2026-12-23 追加）：新增 `GET` 探测逻辑 `app/core/ai_provider.py` 与 `POST /api/v1/ai/providers/test`（测试连接，返回 success/message/latency_ms/model_count）、`POST /api/v1/ai/providers/models`（获取可用模型列表，失败 422）；支持 OpenAI 兼容 `/models`、无版本前缀时回退 `/v1/models`、Ollama 原生 `/api/tags`，支持全局代理与 Bearer API Key，区分 401/403 认证失败、超时、连接错误、404 等中文提示。前端供应商卡片提供「测试连接 / 获取模型」，弹窗内也可测试并拉取模型列表，支持搜索、勾选/全选/清空，保存后自动添加到模型列表并按 ID 推断 chat/embedding/rerank/image 能力（已有模型保留能力设置）。
- 验证：`backend/tests/api/test_ai_settings.py`（默认值、持久化、部分更新、公开接口隔离、非法引用 / URL / 代理 422）与 `backend/tests/api/test_ai_provider.py`（连接测试、模型发现、回退、Ollama、401/404/代理错误、Copilot 续写请求/回退/错误）；Playwright 使用本地 mock 供应商验证测试连接成功/401 失败、拉取 3 个模型并勾选 2 个保存刷新后仍存在、能力推断正确；验证数据已重置为默认空配置。
- 编辑器 Copilot 集成（2026-12-23）：后端新增 `POST /api/v1/ai/copilot/complete`，读取 `features.copilot` 开关与绑定模型，校验模型/供应商启用状态，通过 OpenAI 兼容 `/chat/completions`（无版本前缀回退 `/v1/chat/completions`）调用所选模型；上下文带 `<CURSOR>` 标记，限制前文 4000 字/后文 1000 字，提示词要求只输出续写内容并清理整段代码围栏、重复前导换行；上游错误返回明确中文 502。前端在 MDXEditor 富文本模式（DOM 选区上下文 + 固定定位 ghost text + `insertMarkdown` 插入）与源码/差异 CodeMirror 模式（StateField/Decoration/ViewPlugin + `Tab` 接受、`Esc` 忽略、输入/移动光标/失焦取消）均接入内联补全：停顿 650ms 触发、AbortController 取消旧请求、IME 组合输入期间不触发、失败静默不打断编辑、Copilot 未启用时不发请求。Playwright 用本地 mock 验证富文本与源码模式 ghost text 展示、Tab 插入、Esc 忽略，以及请求包含 `mock-chat` 模型与 `<CURSOR>` 上下文。

## 后台侧边栏精简与备份恢复入口（2026-12-22）

- 草稿箱合并进「文章」：移除了侧边栏/快捷入口/面包屑中的独立草稿箱项；文章页新增「全部 / 已发布 / 草稿 / 定时发布」标签切换（支持 `/admin/posts?status=draft`），`/admin/drafts` 重定向到草稿筛选。
- 删除「内容导入」功能：移除后端 `admin_import.py`、`core/markdown_import.py`、`MarkdownImport*` 模型/配置与 `pyyaml` 依赖，移除前端导入页面/视图/hook 及侧栏入口；`frontend/src/lib/api/schema.d.ts` 已重新生成。
- 新增独立「备份恢复」后台页 `/admin/backup`（侧边栏入口替换原内容导入位置）：保留当前博客 JSON 备份、Markdown 压缩包导出、JSON 备份合并/覆盖恢复、定时备份快照管理与下载/删除；原「站点设置」中的备份卡片已移除，统一到该页面。
- 修复统计热门排行同阅读量时的排序稳定性（按 post_id 作为次序 tie-breaker）。
- 验证：后端 ruff/ty 与 pytest 通过；前端 `tsc --noEmit`、`lint` 通过；浏览器验证侧边栏、草稿筛选、`/admin/drafts` 跳转、备份恢复页与旧导入接口 404。

## Copilot 成本与体验优化（2026-12-23，已提交并部署）

- 后端：`core/ai_copilot.py` 新增 `CopilotGuard`（内存滑动窗口限流默认 30 次/分钟、上游失败冷却默认 5 秒、同用户同上下文 2 分钟响应缓存，LRU 64 条）；`POST /api/v1/ai/copilot/complete` 在调用上游前先查缓存，限流/冷却返回 429 + `Retry-After`，上游失败进入冷却；新增 `COPILOT_RATE_LIMIT_PER_MINUTE`、`COPILOT_ERROR_COOLDOWN_SECONDS` 环境变量（`.env.example`、`compose.yml` 已透传）。新增测试覆盖缓存命中、限流、失败冷却。
- 前端：`lib/copilot.ts` 增加 2 分钟/24 条响应缓存与 `setLoading` bridge；富文本与源码模式增加请求中的右下角「AI 续写中…」浮动提示；新增 `Alt+\` 手动立即触发续写（富文本 keydown / CodeMirror DOM keydown，均绕过 650ms 防抖），ghost text 提示同步显示快捷键；Tab 接受后仍自动继续下一段。
- 验证：Playwright 用延迟 500ms 的 mock 供应商验证自动触发 loading、手动 `Alt+\` 触发、源码模式手动触发、loading 消失，且恢复原有 AI 配置（先备份后 finally 还原）。
- 部署：提交 `86ad046` 已推送到 `origin/master` 并部署到线上 `/opt/blog_wwyy`（重建 backend/frontend，无新迁移）；冒烟 `/api/v1/health` ok、首页 200、`/admin/ai` 307、容器内 `COPILOT_RATE_LIMIT_PER_MINUTE=30` / `COPILOT_ERROR_COOLDOWN_SECONDS=5`、backend 日志无报错。

## 功能批次部署记录（2026-12-23）

- 提交并推送：`949bcb2 Add blog feature batch, AI configuration, and editor Copilot` → `origin/master`。
- 线上部署（`/opt/blog_wwyy`，`compose.yml` + `compose.prod.yml`）：部署前备份生产数据库到 `/root/blog-db-backup-20261222-174548.sql.gz`；`git pull --ff-only` 到 `949bcb2`；重建 `backend` / `frontend` 镜像；执行 `alembic upgrade head`（`d4e7a1c9b2f6` → `b1c2d3e4f5a6`，含移除友链表、pg_trgm 搜索索引、软删除、订阅、快照、版本、SEO/重定向、referrer、安全会话/审计、默认主题 HarmonyHues）；`up -d --wait` 后四个服务正常。
- 线上冒烟：`/api/v1/health` 返回 ok；首页 200、`www` 301；`/api/v1/public/site` 主题为 `harmony`；`/admin/ai` 未登录 307；`/atom.xml` 200；`/api/v1/public/og/site.png` 200；`POST /api/v1/ai/providers/test` 未登录 401；首页安全头（HSTS/nosniff/X-Frame-Options/Referrer-Policy/Permissions-Policy）存在；backend 日志无报错。
- 线上 AI 供应商/模型配置尚未在后台重新填写（本地开发库的临时验证配置与线上无关）。

## 默认主题改为 HarmonyHues 浅色（2026-12-22）

- 默认公开主题改为 `harmony`（HarmonyHues），默认浅色模式：后端 `AppearanceSettings.theme` 默认值、`seed_demo.py`、前端 `themes/catalog.ts` 与 `themes/registry.ts` 的 `DEFAULT_THEME_ID` 均已更新。
- 新增数据迁移 `b1c2d3e4f5a6_default_theme_harmony.py`：将已有 `site_settings.appearance.theme` 为 `flavor` 或空值的站点迁移为 `harmony`（保留 tokens），已应用到开发库。
- 验证：新浏览器上下文打开首页为 `.theme-harmony`、`data-mode="light"`、背景 `rgb(243, 241, 237)`；后端 ruff/ty 与 `test_content.py` 通过，前端 `tsc --noEmit`、`lint` 通过。
- 语言切换入口已按用户要求隐藏，默认固定中文。

## 功能补齐批次（2026-12-22，待用户统一验收）

按 `.scratch/feature-batch-checklist.md` 逐项完成并逐项做了后端测试与 Playwright/HTTP 验证（每项验证脚本在 `.scratch/verify/f01..f22*.cjs`）：

- 内容与互动：pg_trgm 全文搜索相关度/分页/摘要片段；文章回收站（软删除/恢复/彻底删除/清空）；定时发布立即发布与取消；页面/闪念预览 token 与发布开关；图片 WebP/AVIF 多尺寸变体、alt/caption、批量删除、孤立媒体清理、图片说明与图集布局；Mermaid/KaTeX/视频与外链嵌入；评论分页、Markdown、表情、关键词/链接/频率限制、评论者删除、回复邮件通知；RSS 全文/分类/标签、Atom、JSON Feed；邮件双确认订阅、退订、后台列表与新文章通知；动态 OG 图；稍后读、字号、分享二维码与更多渠道；备份导入/恢复与定时快照及后台管理；媒体后台批量操作与草稿箱；版本历史扩展到页面/闪念/相册/书影；单篇/页面 SEO 覆盖、301 重定向管理、sitemap 提交；单篇趋势/来源 Referer/周期热门统计；登录失败限流、会话设备管理、操作审计日志。
- 站点与工程：自定义 CSS/head/导航链接/主题 token 覆盖；Markdown zip 导入（已于同日按用户要求整体移除，改为独立备份恢复入口）；安全响应头（Next/后端，含 HSTS 按 https 判断）、GitHub Actions CI（`.github/workflows/ci.yml`）、可选 `SENTRY_DSN` 错误上报、请求 ID 与结构化请求日志、前端错误边界上报（`/api/v1/public/client-errors`）；旧媒体地址重定向（OSS 模式 301 到 OSS URL，legacy `.jpg/.png/.gif` → `.webp`，本地模式旧地址缺文件时 301 到 `.webp`）；最小可用 i18n 框架（`src/lib/i18n`，`zh`/`en` 字典、cookie `blog_locale`、`LocaleProvider`/`useTranslations`，已接入两套主题导航/页脚/搜索/分享/字号/主题切换；内容本身仍保持原文语言；按用户要求当前隐藏语言切换入口并固定默认中文，框架保留待后续启用）。
- 新增后端依赖：`sentry-sdk`、`httpx`（`pyyaml` 已随内容导入功能移除）；前端新增 `mermaid`、`katex`、`qrcode`（此前各项已加）。新增迁移已全部 `uv run alembic upgrade head` 到开发库；`frontend/src/lib/api/schema.d.ts` 已重新生成。
- 验证：`cd backend && uv run ruff check app scripts tests`、`uv run ty check app`、`uv run pytest`（83 passed）；`cd frontend && npx tsc --noEmit`、`npm run lint` 均通过；22 项浏览器/HTTP 验证全部通过（当时使用本地 dev server；当前本地环境已停止，见顶部状态）。

## 友链功能移除（2026-12-22）

- 用户决定不再需要「友链」功能，整个板块删除。
- 后端：删除 `FriendLink` 模型及所有 `FriendLink*` schema、`admin_content.py` 的 `/api/v1/links*` CRUD 与 `_validate_url`、`public.py` 的 `GET /api/v1/public/links` 与 sitemap 中的 `/links`、`admin_backup.py` 导出中的 `friend_links`、`admin_settings.py` 概览中的 `friend_links` 计数；`seed_demo.py` 不再生成友链（同时删除只用于友链头像的 `_make_avatar`），媒体迁移/转换脚本中的 FriendLink 引用一并清理。
- 迁移：新增 `e7b3d1f4a2c8_remove_friend_links.py`（`d4e7a1c9b2f6` → 新），删除 `friend_links` 表；已 `uv run alembic upgrade head` 到开发库。
- 前端：删除 `/links`、`/admin/links` 路由页；删除 Flavor / HarmonyHues 的 Links 页面组件、主题类型 `Links`、Flavor 顶栏与页脚、两套主题对应 CSS；后台删除侧栏/面包屑/概览快捷入口及 `use-content.ts` 友链 hooks、`public-api.ts` 的 `getLinks`；`shelf-links-views.tsx` 去掉 `AdminLinksView` 后改名为 `shelf-view.tsx`。`frontend/src/lib/api/schema.d.ts` 已按新后端 OpenAPI 重新生成。
- 测试：`test_content.py` 移除友链断言并改名为 `test_pages_memos_shelf_settings_and_feeds`；`GLOSSARY.md` 删除 Friend link 词条。按约定未运行测试，由用户验收。

## 相册缩略图与动态加载（2026-12-22）

- 后端缩略图：`app/core/media.py` 在上传时用 Pillow 生成最长边 640 的 WebP 缩略图（`UPLOAD_DIR/thumbnails/<hex>.webp`，质量 80；GIF 取首帧，JPEG 按 EXIF 方向转正），失败仅记 warning 不影响上传；删除媒体时同步删除缩略图。新增 `GET /api/v1/media/thumbnails/{storage_key}`，旧媒体首次访问时按需懒生成（`ensure_thumbnail`），生成失败回退原图；无需数据库迁移。
- 接口字段：`MediaPublic` 新增 `thumbnail_url`；`AlbumPhotoPublic` / `AlbumPhotoAdminRead` 新增 `thumbnail_url`；`AlbumPublic`（含 admin/detail）新增 `cover_thumbnail_url`。`frontend/src/lib/api/schema.d.ts` 已重新生成。
- 相册分页：公开详情 `GET /api/v1/public/albums/{slug}` 新增 `include_photos` 查询参数（默认 true 保持兼容）；新增 `GET /api/v1/public/albums/{slug}/photos?page=&page_size=`（默认 24，返回 `AlbumPhotoListResponse`）。
- 前台：`/albums/[slug]` SSR 只取相册元数据与第一页照片（24 张）；`AlbumGallery` 用缩略图展示，IntersectionObserver 滚动到底部自动加载下一页（600px 预加载，含加载中/失败重试状态），灯箱仍用原图并在接近末尾时预取下一页，计数器显示总数；两套主题相册卡片与封面用 `cover_thumbnail_url`。新增 `frontend/src/lib/albums.ts`（`ALBUM_PHOTOS_PAGE_SIZE = 24`）。
- 后台：媒体库、所有媒体选择器（含相册/足迹/封面等）、相册卡片/封面/照片卡片改用 `thumbnail_url ?? url`，灯箱与大图预览仍用原图；后台相册详情照片卡片按 24 张一批渐进渲染（滚动到底自动加载，提供「加载更多」按钮兜底），排序仍基于全量数据。
- 测试：`test_content.py` 补充缩略图 URL/接口/删除断言；`test_features.py` 补充相册缩略图字段、`include_photos=false` 与分页接口断言（未运行，按约定由用户验收）。

## 媒体迁移阿里云 OSS（2026-12-22）

- 配置：`MEDIA_STORAGE=local|oss`（默认 local，测试/本地不变）；OSS 相关 env：`OSS_ENDPOINT`、`OSS_BUCKET`、`OSS_ACCESS_KEY_ID`、`OSS_ACCESS_KEY_SECRET`、`OSS_MEDIA_PREFIX=media`、`OSS_PUBLIC_BASE_URL`。`compose.yml` backend 已透传这些变量，`.env.example` 已加注释；线上服务器 `.env` 已配置（Bucket `arya-blog`，`oss-cn-shenzhen`，公共读）。
- 存储层：`app/core/media.py` 新增 `oss2` 依赖与 OSS 模式：上传时内存中生成 WebP 原图（≤2560 / q80）+ 640 缩略图，直接 `put_object` 到 `media/<hex>.webp`、`media/thumbnails/<hex>.webp`，对象带 `Content-Type: image/webp` 与 `Cache-Control: public, max-age=31536000, immutable`，**不再写本地文件**；删除媒体同步删除两个 OSS 对象；`media_url()` / `media_thumbnail_url()` 在 OSS 模式返回 OSS 绝对地址，数据库仍只存 `storage_key`。旧路由 `/api/v1/media/files/*`、`/thumbnails/*` 保留给 local 模式（不跳转；线上旧地址直接 404）。
- 迁移脚本：`backend/scripts/migrate_media_to_oss.py`（默认 dry-run，`--apply` 上传并校验大小、重写 DB 中旧媒体 URL 引用，`--delete-local` 删除本地文件，支持并发 `--workers`）。2026-12-22 已对线上执行：189 张媒体上传 378 个对象（原图 132.8 MB + 缩略图 9.3 MB），全部校验通过；随后重建 backend 使用 OSS 配置，确认 OSS 公共读直链与 API/页面均返回 OSS URL；uploads 卷本地文件（189 原图 + 189 缩略图）已删除。生产 DB 无 Post/Page/Memo/FriendLink 引用需重写（仅相册引用媒体 ID）。
- 验证：`uv run ruff check app scripts tests` 通过；在线上 backend 容器内用内存中 16×12 PNG 冒烟 `save_media_file` → OSS 对象存在、本地无文件 → `delete_media_file` 对象删除；Playwright 移动端相册页 12 张 SSR 图片全部来自 `arya-blog.oss-cn-shenzhen.aliyuncs.com` 并全部加载成功，水合后切为 18 张窗口化 masonry（两列 9/9），无控制台错误。旧地址未保留跳转（按要求直接用新地址）。

## 相册渲染重构与 WebP 压缩（2026-12-22）

- 前台相册墙改为确定性 JS masonry（`frontend/src/themes/shared/album-masonry.ts`）：按图片宽高比（和说明文字估算高度）把照片按顺序分配到当前最矮的一列；分页追加只往列尾加新图，已有图片位置不变，刷新结果稳定。两套主题 CSS 去掉 `columns`，改为 flex 列容器（`--album-gap` / `--album-item-gap`），修掉移动端"先填满左列再右列"和追加/刷新后重新平衡导致顺序变化的问题。
- 窗口化渲染：`AlbumGallery` 监听 scroll/resize（rAF 节流），只挂载视口内照片 + 上方约 4 张、下方约 8 张缓冲区，其余用 spacer 维持总高度和滚动条；SSR 首屏先渲染骨架（无 `<img>`），客户端测量容器宽度/列数后再渲染真实列；可见图片 `loading="eager"`，缓冲区 `loading="lazy"`；灯箱仍按完整相册顺序切换并保留原图展示（接近末尾时预取下一页）。
- 上传压缩：`app/core/media.py` 把上传图片统一转成 WebP（最长边 2560、质量 80；非动态图按 EXIF 转正后剥离元数据，动态 GIF/WebP 转动态 WebP），保存为 `<hex>.webp` 并生成 640 缩略图；`save_media_file` 改为返回 `SavedMedia`（storage_key/宽高/大小/mime），上传接口与 `seed_demo.py` 已适配。`inspect_image` 仍负责上传前格式校验。
- 既有媒体转换：新增 `backend/scripts/convert_media_to_webp.py`（默认 dry-run，`--apply` 执行）：逐个把原图转为 WebP、storage_key 改名为 `.webp`、更新 `media` 行宽高/大小/mime、重建缩略图、删除旧文件，并重写 `Post.content` / `Page.content` / `Memo.content` / `FriendLink.avatar_url` / `SiteSetting.value` 里的旧文件名引用。2026-12-22 已在线上服务器执行：189 张全部转换成功，534.6 MB → 132.8 MB，uploads 卷根目录 189 个 `.webp` + 189 张缩略图，`media` 表全部 `image/webp`，旧引用残留 0（按要求未备份原图）。
- 测试更新：`test_content.py` 上传断言改为 WebP 输出（mime/url/响应头与内容头），未运行。
- 性能排查（2026-12-22，Playwright 移动端 390×844 对线上实测）：服务器本机响应很快（HTML TTFB ~0.4s，JS/缩略图 ~0.2s，缩略图中位 46KB、189 张共 9.3MB）；但本机到服务器链路很差且抖动（TLS 0.5–2.8s、下载约 8–40KB/s）。首版窗口化 SSR 只输出骨架，首图必须等 15 个 JS chunk（约 237KB 压缩后）加载水合——实测 20s 内仍无图片，`loadEvent` 约 20.5s，图片约 20s 后才开始挂载。
- 性能修复（已部署 `8e59ce4`/`4ba56ae`/`882f9a0`）：SSR 预渲染前 12 个照片位（前 6 张为真实 `<img>`、`loading=eager` + `fetchPriority=high`，其余 6 个为占位块不再抢带宽），HTML 一到浏览器就开始下载可见图片；水合后再切换窗口化 masonry。`Providers`（TanStack Query/Toaster/Tooltip）从根布局移到 `/admin` 布局和 `/login`；`ClawdCrab` 延迟 1.2s 动态加载；`SearchOverlay` 只在打开时动态加载；公共页 JS chunk 从 15 个降到 10 个（含 CSS 压缩后约 268KB）。
- 复测（2026-12-22，部署后 Playwright 移动端）：首图元素 3.7s 进入 DOM、首图 4.4s 加载完成（修复前 20s 内无图），水合完成 22.9s（仍受本机到服务器极慢链路影响）；水合后窗口 18 张（两列各 9，可见+上下缓冲），滚动后窗口变为 15 张；全程 24 个缩略图请求、0 个原图、无控制台/页面错误。桌面 1440 同样无报错（三列 7/6/7）。

## 足迹板块（2026-12-20 新增）

- 定位：通用足迹系统（不是环华专用）。后台创建行程 → 逐个添加带经纬度/日期/说明/图片的标记点；前台用 3D 地球渲染点位，行程内点位按顺序连线；另支持不属于行程的「去过的地方」独立点位（只显示标记、不连线）。
- 数据：新表 `journeys`（title/slug/description/started_on/ended_on/cover_media_id/is_public）、`footprints`（journey_id 可空、sort_order、title、lat、lng、visited_on、note）、`footprint_photos`（footprint_id、media_id、sort_order，唯一约束）；图片复用媒体库，无 GPS/时间/EXIF 字段。迁移 `d4e7a1c9b2f6_add_footprints.py`（`c8f1d2e3a4b5` → 新），已 `uv run alembic upgrade head` 到开发库。
- 后端：后台 `GET/POST /api/v1/journeys`、`GET/PATCH/DELETE /api/v1/journeys/{id}`、`PUT /journeys/{id}/footprints/order`、`GET /api/v1/footprints`（独立点位）、`GET/POST /api/v1/footprints`、`GET/PATCH/DELETE /api/v1/footprints/{id}`（创建/更新可带 `media_ids` 同步多图）；公开 `GET /api/v1/public/footprints`（公开行程及点位 + 独立地点）、`GET /api/v1/public/footprints/{slug}`；媒体「未引用」纳入行程封面与点位图片；JSON 备份导出新增 `journeys`/`footprints`/`footprint_photos`；sitemap 新增 `/footprints` 与公开行程页。新增测试 `test_footprints_crud_public_and_media_usage`。
- 后台：`/admin/footprints` 行程卡片 + 「去过的地方」卡片，新建/编辑行程（名称、slug、简介、起止日期、封面、公开开关），创建后跳转 `/admin/footprints/[id]`；行程详情逐个添加/编辑/删除点位、上移下移调整连线顺序；点位表单支持精确 WGS84 经纬度、具体日期、说明、多图上传/媒体库多选；侧边栏、顶栏面包屑、概览「内容入口」加入口。
- 前台：`/footprints` 总览 + `/footprints/[slug]` 行程详情（两套主题），共享 `FootprintExplorer` / `FootprintGlobe` / `FootprintPointPhotos` / `FootprintContent`；ECharts GL 3D 地球（`echarts@6.1.0` + `echarts-gl@2.1.0`，客户端动态加载），自托管深色地球贴图与静态边界数据（`frontend/public/footprints/earth.jpg`、`map-data.json`：国界线、中国省界线、省名、主要城市标注）；行程按点位顺序用 `lines3D` 球面加密连线、`scatter3D` 点位，独立地点用金色菱形标记不连线；点击点位展示信息卡与图片灯箱；行程总览下方还有 SSR 行程卡片和独立地点卡片、详情页有 SSR 点位时间线。Flavor 顶栏/页脚、Harmony 侧栏/导航入口接通。`schema.d.ts` 已重新生成。
- 官方地图替换（2026-12-21）：`map-data.json` 的中国国界、特别边界线（含九段线）和中国省界已替换为天地图官方行政区划数据（数据更新时间 2026-10，审图号 GS(2024)0650号，仅供地图可视化使用）；国界/省界/特别线做了拓扑拼接、简化与球面加密，`chinaBorder` 单独一层显示；全球背景轮廓仍保留 Natural Earth（非官方，仅作境外背景）。服务端 key 已保存到本地被忽略的根目录 `.env` 的 `TIANDITU_SERVER_KEY`（`.env.example` 仅有空占位，`backend/app/core/config.py` 有读取字段），运行时前端不调用天地图接口、不依赖 key。本机直连/代理访问天地图 API 正常，但频繁请求后本机 IP 被 CloudWAF 418 拦截过；地图数据由天地图云中心行政区划 GeoJSON 解码生成。经 Playwright 截图确认地球点位、路线、国界省界与城市/省名已对齐，点击点位弹窗正常、控制台无报错。另修复球面贴合与拖动：ECharts GL 内置地球网格默认缩到 0.99 半径导致边界在侧边轻微悬浮，已通过内部 globe view 将 `_earthMesh` 缩放到与数据一致的半径；旋转灵敏度改为随相机高度动态缩放（放大后降低）并降低基础灵敏度/阻尼，改善放大后的拖动跳顿；地球提示显示「地图数据：天地图 · 审图号 GS（2024）0650号」。省名/主要城市名改为按**球面切平面**投影的 DOM 标签（CSS matrix 随地球旋转倾斜/压缩，近边缘渐隐、背面隐藏），不再使用 ECharts GL 朝向相机的 billboard 标签，解决转动时半隐半显/闪烁；代码审查另修复了 WebGL 不可用时的失败兜底、窗口 resize 后保持当前视角与灵敏度、跨日期变更线行程的 `fitView` 取景、图片灯箱焦点陷阱/背景 inert/共享滚动锁与遮罩点击关闭等。
- 未做：后台地图选点组件（高德/天地图 key 尚未接入，当前点位表单为精确经纬度输入）、省份填色、轨迹文件/高德路径导入、照片 GPS/时间、相册/文章关联、批量导入。
- 验证：代码审查后 `uv run ruff check app tests`、`uv run pytest`（55 passed）、`npx tsc --noEmit`、`npm run lint` 均通过；此前按用户要求用 Playwright 截图检查过地球标签与交互。

## 系列功能移除（2026-12-20）

- 用户决定不再需要「系列/专栏」功能，改在分类中单独建分类实现。
- 已删除：后端 `admin_series.py` 路由、`Series` 模型与所有 Series schema/字段（`posts.series_id`、`posts.series_order`、`PostCardPublic.series`、`PostDetailPublic.series_posts` 等）、`/api/v1/series*` 与 `/api/v1/public/series*` 接口、sitemap/备份导出中的系列内容；迁移 `c8f1d2e3a4b5_remove_series.py` 已升级开发库（删除 `series` 表、`posts.series_*` 列与外键索引）。
- 前端：删除 `/admin/series`、`/series`、`/series/[slug]` 页面、`series-view.tsx`、`use-series.ts`、`SeriesNav`、主题 SeriesList/SeriesPage 组件与系列 CSS；清理文章编辑器「所属系列/系列顺序」、侧栏/顶栏/概览/导航/页脚/卡片/详情页入口；Harmony 相册页底部「全部相册」改用 `.hm-album-home`。`schema.d.ts` 已重新生成；测试 `test_series_batch_and_sorting` 改为 `test_batch_and_sorting`。书影的「剧集」类型（`ShelfKind.series`）保留。

## 相册板块（2026-12-20 新增）

- 数据：新表 `albums`（title/slug/description/cover_media_id/created_at/updated_at）与 `album_photos`（album_id/media_id/caption/sort_order/created_at，`(album_id, media_id)` 唯一）；照片引用媒体库 `media`，不复制文件。迁移 `b7e4a2c9d1f3_add_albums.py`（`9a4c2f1d7e3b` → 新），已 `uv run alembic upgrade head` 到开发库。
- 后端：后台 `GET/POST /api/v1/albums`、`GET/PATCH/DELETE /api/v1/albums/{id}`、`POST /api/v1/albums/{id}/photos`（批量追加、自动跳过重复）、`PATCH/DELETE /api/v1/albums/{id}/photos/{photo_id}`（说明）、`PUT /api/v1/albums/{id}/photos/order`；公开 `GET /api/v1/public/albums`、`GET /api/v1/public/albums/{slug}`（封面优先 `cover_media_id`，否则第一张照片）。媒体「未引用」判断纳入相册封面与相册照片；JSON 备份导出新增 `albums`/`album_photos`；sitemap 新增 `/albums` 与各相册页。测试新增 `test_albums_crud_public_and_media_usage`（含 slug 超长碰撞与留空重新生成断言）。
- 后台：`/admin/albums` 相册卡片列表（新建/编辑弹窗含封面选择、删除确认），`/admin/albums/[id]` 照片管理（多选媒体库/多图上传添加、行内编辑说明失焦保存、前移/后移、设为封面、查看大图、移除确认）；侧边栏「内容」、顶栏面包屑、概览「内容入口」加入口。
- 前台：`/albums` 与 `/albums/[slug]`（`generateMetadata` 含封面 OG）；两套主题相册卡片 + 照片瀑布流，共享 `themes/shared/AlbumGallery.tsx` 灯箱（←/→ 切换、Esc/点遮罩关闭、说明与计数）；Flavor 顶栏/页脚新增「相册」，Harmony 侧栏「探索」新增「相册」，Harmony 侧栏/导航原有「相册」入口已接入真实页面。`schema.d.ts` 已重新生成。
- 未做：相册排序/分组/地点等字段。
- 代码审查修复：相册/行程照片变更后同步失效媒体库 `is_used` 缓存（删除媒体时反向失效相册/足迹缓存）；排序 mutation 用服务端返回详情立即更新缓存避免连点覆盖；照片说明改为草稿式受控并在失败时回滚；清空 slug 时发送空字符串触发重新生成；灯箱补充焦点陷阱/背景 inert/共享滚动锁。

## 本轮功能打磨（2026-12-20 第二轮，已提交并推送，待用户验收）

> 用户要求：足迹/相册先不做；其余按「一、内容/新功能 → 二、前台体验 → 三、后台/编辑器」逐项更新，由我自审核、用户最终验收。改动已提交（`cd37d6c Add content features, reading polish, and admin upgrades` 及后续状态文档提交）并推送到 `origin/polish/lexical-editor`；新迁移 `9a4c2f1d7e3b` 已 `alembic upgrade head` 到开发库；`frontend/src/lib/api/schema.d.ts` 已重新生成。未重建 Docker 镜像。

### 一、内容 / 新功能
- **阅读量修复 + 站内统计**：
  - `GET /api/v1/public/posts/{slug}` 不再产生副作用（刷新不再 +1）；新增 `POST /api/v1/public/posts/{slug}/view`，按「文章 + 访客指纹（IP+UA）+ 上海日期」在 `post_views` 表去重，同一访客同一天同一篇只计一次（`Post.views` 仅在首次计入时 +1）；作者本人访问、带访问密码的文章不计入。
  - 前台文章页阅读数改为共享 `PostViews`（客户端挂载时上报一次并更新显示），SSR 首屏显示数据库当前值。
  - 新表 `post_views`（post_id, visitor_hash, viewed_on 复合主键），首页「热门文章」改为近 30 天阅读量优先、再按总阅读量排序；`/public/home` 的 popular 逻辑在 `public.py` 内。
  - 后台概览新增今日访问（PV/独立访客）、近 7 日访问、近 14 天每日趋势柱状图（`daily_views`，含摘要表供读屏）；`OverviewResponse` 新增 `views_today/visitors_today/views_7d/visitors_7d/daily_views`。
- **定时发布 + 草稿预览**：复用 `published_at`：状态已发布且 `published_at` 在未来即「定时发布」，公开筛选统一排除未来时间（列表/详情/搜索/归档/feed/sitemap/分类/系列/上下篇均生效），到期自动可见。后台列表/概览显示「定时发布」徽章；编辑器设置里新增「发布时间（北京时间）」datetime-local（留空=立即发布）。草稿/定时预览：`GET /api/v1/public/preview/{post_id}?token=`（token 为 HMAC(post_id, VISITOR_HASH_SALT) 前 32 位，`PostAdminDetail.preview_token` 返回）；编辑器顶栏新增「预览」新标签页打开 `/preview/[id]?token=...`（预览页隐藏评论/点赞/分享/阅读计数，带右下角草稿提示）。**注意：更改 `VISITOR_HASH_SALT` 会让已有预览链接失效**。
- **系列/专栏**：新表 `series`，`posts.series_id`（SET NULL）+ `posts.series_order`；后台 `/admin/series` CRUD（名称/slug/简介，删除只解除关联）；公开 `GET /public/series`、`/public/series/{slug}`（按 `series_order` 升序）；前台新增 `/series`、`/series/[slug]`（两套主题页面）、文章卡片系列徽章、文章页系列导航框（`SeriesNav`），两套主题导航/页脚加「系列」入口；编辑器设置里选择系列与顺序。
- **留言板**：新表 `guestbook_messages` + 公开 `GET/POST /public/guestbook`（待审核、蜜罐、20 秒频率限制、一层回复、受 `comments_enabled` 开关控制、写通知并可触发外部通知）+ 后台 `/admin/guestbook`（搜索、状态筛选、批量通过/拒绝/删除、回复、回复模板）；前台 `/guestbook`（两套主题，共享 `PublicGuestbook` 复用评论样式）与导航/页脚入口。
- **文章历史版本**：新表 `post_revisions`；`PATCH /api/v1/posts/{id}` 修改已发布文章的标题/摘要/正文（或从草稿首次发布）时自动保存旧快照，每篇保留最近 20 条（自动清理）；接口 `GET /api/v1/posts/{id}/revisions`、`POST .../revisions/{rid}/restore`（恢复前先把当前内容另存为快照）、`DELETE .../revisions/{rid}`；编辑器顶栏「历史」打开右侧 Sheet：查看内容、恢复（确认弹窗）。
- **评论/留言通知增强**：`site_settings` 新键 `notify`（`NotificationSettings`：`webhook_enabled/webhook_url/email_enabled/email_to`）；后台站点设置新增「新评论通知」卡片；`app/core/notify.py` 在评论/留言创建后异步（daemon 线程）POST Webhook JSON（event/title/content/author/url/created_at）或发邮件；SMTP 通过后端环境变量 `SMTP_HOST/SMTP_PORT/SMTP_USERNAME/SMTP_PASSWORD/SMTP_FROM/SMTP_TLS/SMTP_SSL/SMTP_TIMEOUT` 配置（`.env.example` 已加注释示例），未配置 SMTP 时跳过邮件并记 warning。失败不影响请求。
- **数据导出/备份**：`GET /api/v1/backup/export.json`（全量 JSON：设置、分类、标签、系列、文章（不含 password_hash）、标签关联、历史版本、页面、闪念、书影、友链、评论、留言、媒体元数据）与 `GET /api/v1/backup/markdown.zip`（posts/*.md + pages/*.md 带 front matter、memos.md、README）；后台站点设置「数据备份」卡片一键下载。**只做了导出，未做导入；Markdown 包不含图片文件**。
- 占位身份清理：`HarmonyQuoteWidget` 的「述尔」和封面首字「述」改为「微云/微」；`seed_demo.py` 的 SEO 关键词、关于页文案、友链改为微云（未重跑 seed）。

### 二、前台体验（两套主题）
- **SEO / 分享基础**：`(public)/layout.tsx` 新增 `generateMetadata`（title 模板、description、keywords、OpenGraph、Twitter Card、canonical、RSS alternate，`metadataBase` 取 `site_url` 或 `NEXT_PUBLIC_SITE_URL/SITE_BASE_URL`，非法 URL 回退 localhost）+ 全站 `WebSite` JSON-LD；文章页 `generateMetadata`（article OG、canonical）+ `BlogPosting` JSON-LD；`/robots.txt` 路由（动态读取 `site_url`，屏蔽 `/admin`、`/login`、`/preview`，指向 sitemap）；`app/not-found.tsx` 404 与 `app/error.tsx` 错误页（`.site-error-*` 全局样式，支持 `data-mode` 浅色）。**未做动态 OG 图片生成**，直接用封面/头图/头像。
- **TOC + 阅读进度 + 标题锚点**：后端 `extract_toc` 从渲染结果提取 h2/h3 id 放入 `PostDetailPublic.toc`；共享 `ArticleToc`（滚动高亮）、`ReadingProgress` 顶部进度条（reduced-motion 隐藏）；`ArticleEnhancer` 给 h2/h3/h4 追加 hover `#` 锚点，点击复制带 hash 的当前 URL；两套主题文章页接入。
- **文章分享 + 最后更新**：`PostDetailPublic.updated_at` 在文章 meta 中显示更新日期（与发布日期不同时）；共享 `ShareBar`（复制链接、`navigator.share` 降级为复制、微博分享）；**未做二维码**。
- **图片体验**：`ArticleEnhancer` 设置 `decoding=async`，未加载图片淡入（`img-fade` / `is-loaded`），两套主题 CSS。
- **搜索增强**：`SearchOverlay` 增加最近搜索（localStorage `blog-recent-searches`，最多 6 条，可清除、点击回填）、热门标签建议（打开时取 `/public/tags`）、结果关键词高亮（共享 `Highlight`）；`/search` 页也高亮标题/摘要，无关键词时展示热门标签（页面服务端传 `tags`）。
- **主题切换三态**：`ThemeToggle` 支持 浅色/深色/跟随系统（localStorage 仍为 `blog-theme-mode`；`system` 用 `matchMedia` 解析并监听变化；根 `layout.tsx` 内联脚本同步处理 `system`；`data-theme-pref` + 显示器图标，两套主题 CSS 适配）。首次无存储仍用主题默认模式。
- **侧栏/页脚小玩意**：`runningDays` + `site_started_at` 页脚显示「已运行 N 天」；Harmony 侧栏新增「探索」小组件（随便看看/系列/留言板/RSS）与运行天数；Flavor 页脚新增「随便看看」和系列/留言链接；新增 `GET /public/random-post`；ICP 备案号显示在两套主题页脚；社交链接新增 X / 哔哩哔哩（后台可配，前台页脚/关于菜单展示）；Harmony 额外展示 GitHub/X/哔哩哔哩/邮箱。

### 三、后台 / 编辑器
- **文章列表**：多选复选框（当前页全选/批量发布/批量撤回/批量删除，删除有确认）；新增按标签筛选、排序（更新时间/发布时间/创建时间/阅读量）；表格状态列显示「定时发布」；后端 `POST /api/v1/posts/batch`（publish/draft/delete）与 `GET /api/v1/posts?sort=`；`PostAdminListItem.is_scheduled`。概览快捷入口加留言板/系列。
- **编辑器**：
  - 查找替换：启用 MDXEditor `searchPlugin`，工具栏新增放大镜按钮 + 查找栏（查找/计数/上一个/下一个/替换/全部替换/关闭），编辑区内 `Ctrl/Cmd+F` 打开、`Esc` 关闭；`globals.css` 新增 `.admin-find-bar/.admin-find-input/.admin-find-action` 与 640px 下更紧凑工具栏。
  - 发布设置新增「发布时间（北京时间）」「所属系列 / 系列顺序」；新增「发布检查」卡片（摘要/封面/分类或系列/标签缺失提示 + 定时发布提示）；摘要区新增「从正文提取」按钮（前端 `summarizeMarkdown` 120 字）。
  - 顶栏新增「预览」「历史」（历史 Sheet 见上）；`applyPostDetail` 统一回填；恢复版本会重建编辑器（key 含 editorKey）；保存后同步后端返回的 `published_at` 到输入框避免重复保存改写发布时间。
- **评论管理**：新增搜索（昵称/邮箱/内容，300ms 防抖）、按文章筛选（取最新 50 篇）、多选批量通过/拒绝/删除、回复弹窗新增常用回复模板（内置 3 条 + localStorage 自定义最多 10 条，「存为模板」）；后端评论列表支持 `q`、新增 `POST /api/v1/comments/batch`。
- **媒体库**：新增搜索文件名、排序（最新/最早/文件名/大小）、「仅看未使用」复选框、卡片「未引用」徽章；后端 `GET /api/v1/media` 支持 `q/sort/unused`，并计算 `MediaPublic.is_used`（检查文章封面、书影封面、文章/页面/闪念正文、站点设置文本中的 storage_key）。
- **站点设置**：新增 `site_url`、`site_started_at`、`icp_number`、`comments_enabled`（关闭后前台隐藏评论/留言表单且后端拒绝提交）、`analytics_script`（原始 HTML 注入前台页面底部，仅管理员可配）；社交链接增 `x_url/bilibili_url`；新增「新评论通知」与「数据备份」卡片；后台 `GET /api/v1/settings` 返回 `AdminSettingsPublic`（含 `notifications`），公开 `/public/site` 不暴露通知配置。`SettingsKeyUpdate` 支持 `notify`。
- 后台概览：统计卡片改为 4 列 8 张（新增今日访问/近7日访问），新增近 14 天趋势图（无外部图表库，按钮柱状可 hover/focus 显示当日数据、含 sr-only table）。

### 验收反馈调整
- Harmony 左侧导航移除「系列」「书影」「友链」三项；随后将「闪念」「留言板」收进「关于」二级菜单，关于子菜单现为 关于我、闪念、留言板（另保留社交链接）；顶层导航为 首页/足迹/相册/归档/关于/分类。相关页面路由与右侧栏/页脚入口仍在。

### 已决定不做 / 留作可选
- 足迹 / 相册（用户明确先不做）；脚注富文本（用户明确不做）。
- 动态 OG 图片生成、分享二维码、备份导入暂未做。
- 未替换演示文章/配图；未重跑 seed。

### 本轮自审核验（2026-12-20）
- 后端：`uv run ruff check app tests`、`uv run ty check` 通过；`uv run pytest -q` **53 passed**（新增 `tests/api/test_features.py`，覆盖访问去重/统计、定时发布、预览 token、系列/批量/排序、留言板、历史版本、评论批量/搜索、媒体筛选、通知设置、导出、评论开关；更新 `test_content.py` 中旧的 GET 自增阅读量断言）。
- 前端：`npx tsc --noEmit`、`npm run lint` 通过。
- 轻量 HTTP 冒烟（dev 3000）：`/`、`/post/demi`、`/series`、`/guestbook`、`/search?q=博客`、`/robots.txt`、`/sitemap.xml`、`/feed.xml` 均 200，未知路径 404 页正常；文章页含 reading-progress/post-share/PostViews 标记。
- **未做**：Playwright/浏览器截图、`next build`、Docker 镜像重建/容器栈验证；后台页面仅做了类型/静态检查，未在浏览器中逐页点验（待用户验收）。

## 交接快照（下一窗口：继续后台/前台打磨，注意用户要求开发期不主动验证）

- **当前分支与提交**：工作分支 `polish/lexical-editor`；`42fe8f2 Polish admin layout and redesign Harmony theme navigation`、`49d9c5b Apply Harmony theme UI review suggestions`、`2cdbbfb Warm up Harmony palette and update handoff notes` 以及第二轮功能打磨提交 `cd37d6c Add content features, reading polish, and admin upgrades`（含随后状态文档提交）均已 push，与 `origin/polish/lexical-editor` 同步；`master` 停在 `059a017`。评审分支 `review/harmony-ui-fixes` 已快进合并进当前分支（本地分支仍保留，可删）。
- **本轮主要改动（均已提交）**：
  1. 后台布局：`AdminPageHeader` 全部移除，内容区全宽、边距收紧；每个页面的操作按钮通过 `AdminPageActions`（`page-actions.tsx`，Context + Portal）显示到顶栏右侧；顶栏右侧顺序为「页面操作组 → 通知铃铛」，侧边栏底部只保留「查看前台」+ 用户账号菜单；侧边栏移除「通知」「分类」「标签」入口，分类/标签入口移到文章页顶栏「新建文章」左侧；面包屑当前页为 `<h1>`，分类/标签页面包屑显示 `后台 / 文章 / 分类`。
  2. 编辑器页：正文全宽单栏；原右侧栏内容收进顶栏「设置」按钮打开的右侧 `Sheet`（文章设置：Slug、发布设置字段、封面图、标签、摘要）；顶栏操作区为「保存状态 → 返回列表 → 设置 → 保存草稿 → 发布文章/保存并更新」；标题卡片只剩标题输入；删除编辑器占位文案；新增 `normalizeAdmonitionFences` 兼容后端接受的 `::: tip` / `:::tip 标题` 写法。
  3. HarmonyHues 主题：顶部导航改为左侧固定导航栏（232px：品牌 + 首页/足迹/相册/归档/闪念/书影/友链/关于/分类，分类在最后，无「文章」「标签」）；保留原悬浮点阵顶栏但只放搜索框（中）、明暗切换 + 登录按钮（右）；移动端为抽屉 + 顶栏菜单按钮；页脚只留版权；右侧栏标签云移到最新评论之前；「分类」不跳页，点击展开分类树（叶子显示文章数，父分类整行点击展开子分类，缩进已收紧）；新增 `/footprints`、`/albums` 占位页（两套主题主题组件已加，Flavor 仅占位）。
  4. 后端：`GET /api/v1/public/categories/{slug}` 额外包含直接挂在祖先（父）分类下的文章（不含兄弟分类），更新 `tests/api/test_content.py`。
  5. HarmonyHues 评审修复：浅色 `--text-4` → `#67615a`，深色 `--text-4` → `#938c84`，新增 `--primary-contrast`（深色下主色按钮用深色字）；阴影透明度减半 + 卡片 1px `--border` 实线边框；基础字号 `15px / 1.75`；断点统一到 640 / 768 / 1024；主区与右侧栏间距 `clamp(20px, 2.5vw, 32px)`。
  6. 配色第二轮（本轮最新提交）：背景/卡片去蓝改暖中性灰（浅 `#f3f1ed`、深 `#121110`），主色降饱和（浅 `#4468cb`、深 `#6f93e0`），新增 `--accent-warm` 赤陶暖色用于热门前 3 序号、标签云 `is-top`、头图「精选/置顶」徽章、置顶角标；外观主题页预览渐变同步。
- **当前服务状态**：只有 `db` 容器运行中（`blog_wwyy-db-1` healthy）；`frontend/backend/proxy` 容器已停止；宿主机 dev 服务运行中（`uv run fastapi dev` 8000、`npm run dev` 3000，访问 `http://localhost:3000`，后台 `arya`/`123456`）；后端已热重载新代码，开发库已升级到迁移 `d4e7a1c9b2f6`（含相册、系列移除与足迹）。开发库 `site_settings.appearance` 当前为 `harmony`（用户已切到 HarmonyHues 验收）。生产镜像未包含两轮改动，**开发期不重建镜像、不做生产验证**，阶段结束再一次性重建。
- **上传文件注意**：Docker 栈媒体文件在 `blog_wwyy_uploads` 卷（容器 `/data/uploads`），宿主机 dev 读取 `backend/uploads`，两者独立；本地 dev 期间上传的新图片只写入 `backend/uploads`，阶段结束启动 Compose 栈前必须同步回卷（见「开发流程」）。
- **重要：开发库不要随意重跑 `seed_demo --reset`**。站点标题、作者名、描述等已在后台改为「微云」相关文案，头像/简介为空（前端用首字「微」回退）；重置会覆盖这些设置并重新生成演示内容。
- **验证偏好（2026-12-20 用户再次明确收紧）**：**开发期间不要主动做任何验证**——不跑 Playwright/浏览器截图、不跑 pytest/E2E、不跑构建（`next build`/Docker build）；只改代码并说明改动，由用户自查，出现问题后用户会要求定位再排查。仅在用户明确要求验证/诊断时才运行测试或浏览器检查。
- **本轮验证记录**：后台布局/分类页面改动期间曾跑过：后端 `uv run pytest` 48 个通过、`ruff check` 通过；前端 `tsc --noEmit`、`npm run lint` 通过；临时 Playwright 检查过 Harmony 侧栏/顶栏/移动抽屉/分类展开/子分类页包含父分类文章。**此后按用户要求未再跑任何验证**：评审配色改动（对比度/暖灰配色/暖色装饰）、后续 `admin.spec.ts` 更新后的 E2E 均未重跑；E2E 共 11 个是 MDXEditor 迁移时的结果。
- **暂停事项（外站参考）**：用户另一套 Halo 站点 `https://weiyun.xin/console` 本机不可达（见「本机环境注意」），用户已说「不访问了」；线上凭据只在对话中给过，**切勿写入仓库/日志**。参考站 `https://www.ihewro.com/` 本机可访问（2026-12-20 验证），Harmony 左侧导航参考其布局；文章封面主流风格为暖米白底手绘极简插画（配色已总结给用户用于 AI 生图）。
- **如需继续本地开发**：按下方「开发流程」启动宿主机 dev 服务即可；先检查端口 3000/8000 是否已有进程。
- **打磨清单（按优先级）**：
  1. **编辑器（暂告一段落，后续可选）**：按需补编辑器自动化测试（工具栏/保存/自动保存/模式切换）；脚注富文本暂不支持（解析失败有中文提示，需在源码模式编辑）——用户已明确决定**不做**脚注富文本支持，保持源码模式编辑即可；Frontmatter 按钮保留；`searchPlugin`/`jsxPlugin` 未安装；检查移动端工具栏与表格观感。
  2. **足迹 / 相册板块**：目前只有路由 `/footprints`、`/albums`、侧边栏入口与两套主题占位组件，后续需要设计数据结构（迁移）、公开接口、后台管理页与正式页面。
  3. **主题视觉细节**：Harmony 新配色（暖灰底 + 降饱和蓝 + 赤陶装饰）尚未经用户细看；继续对照参考站微调；检查无头像首字回退、提示块在两套主题中的观感；Flavor 主题未做本轮改动。
  4. **残留的「述尔」占位身份**：`frontend/src/themes/harmony/HarmonyQuoteWidget.tsx` 每日一句作者写死为「述尔」；`backend/scripts/seed_demo.py` 的 SEO keywords、关于页正文、友链「述尔」等仍含「述尔」，应改为「微云」或从站点作者名读取。
  5. **小螃蟹**：举牌动作频率、移动端尺寸/触控反馈、层级、无落脚线页面兜底位置。
  6. **内容与占位替换**：演示文章/配图/友链头像来自参考站占位，上线前替换；后续文章配图可用统一风格 AI 生图（关键词：暖米白纸底、低饱和陶土橙/灰绿/赭黄/炭黑、细抖动铅笔线、2–4 个隐喻物件、大量留白、16:9、无文字无人物）；`/about` 与文章正文旧人设文案统一。
  7. **上线准备**：`COOKIE_SECURE=true`、HTTPS、`SITE_BASE_URL`、备份、替换演示图片；阶段结束重建镜像并同步 `backend/uploads` 到卷。

## 项目概况

- 单作者个人博客 `blog_wwyy`，中文界面。
- 技术栈：FastAPI（Python 3.14，uv）+ Next.js 16 App Router（Node 24，npm，TypeScript，Tailwind 4，shadcn/ui on **Base UI**）+ PostgreSQL 18 + Caddy（proxy），四个容器由 Docker Compose 管理（镜像仅作交付/部署产物，不用于开发期热更新）。
- 代码仓库：`git@github.com:cy-wwyy/blog_wwyy.git`；当前工作分支 `polish/lexical-editor`（最新提交待 push），`master` 尚未合并。
- 认证：httpOnly Cookie `blog_session` + 数据库 sessions 表（SHA-256 token hash，argon2 密码哈希，`SameSite=Lax` + Origin 同源校验）；登录支持「30 天内免登录」。
- 开发库管理员（本地 dev）：`arya` / `123456`，邮箱 `xxb9611@outlook.com`；由 `backend/scripts/create_admin.py` 创建。真实数据库密码等在未跟踪的 `.env` 中，不要在文档/提交里写任何凭据。
- 前台与后台主题完全独立：后台固定 Ocean 主题（`[data-area="admin"]`），前台使用主题注册表（当前两套内置主题，见下）。

## 已完成进度

### 基础设施
- 后端/前端/Docker 骨架、4 服务 Compose、Caddy 路由（`/api*` → backend:8000，其余 → frontend:3000）、`.env.example`。
- 前端：Next.js 16（cacheComponents、partialPrefetching、standalone output）、`proxy.ts` 未登录访问 `/admin*` 重定向 `/login`、`src/lib/auth-server.ts` 服务端校验当前用户。
- 后端 `enforce_same_origin` 中间件（不安全方法校验 Origin 与 Host）；新增 `EXTRA_ALLOWED_ORIGINS`（默认空，生产不生效）：本地 dev 通过 Next 3000 端口 rewrite 访问后端时加入 `http://localhost:3000,http://127.0.0.1:3000`（已写入本地 `.env`，`.env.example` 有注释说明）。
- 媒体文件存储：本地目录 `UPLOAD_DIR`（宿主 dev 默认 `backend/uploads`；Docker 为 `/data/uploads` 并挂载 `uploads` 卷），通过 `/api/v1/media/files/{storage_key}` 公开访问。**注意两处存储不自动同步**（见「开发流程」）。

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
- 公共路由在 `frontend/src/app/(public)/`：`/`、`/post`、`/post/[slug]`、`/archives`、`/categories`、`/category/[slug]`、`/tags`、`/tag/[slug]`、`/about`（pages slug=about）、`/page/[slug]`、`/memos`、`/shelf`、`/links`、`/search`、`/footprints` 与 `/footprints/[slug]`（足迹 3D 地球与行程详情）、`/albums` 与 `/albums/[slug]`；根路由 `src/app/feed.xml/route.ts`、`sitemap.xml/route.ts` 代理后端 XML。`ThemeDefinition` 包含 `Footprints` / `FootprintJourney` / `Albums` / `AlbumDetail`，`ThemeShellProps` 新增 `categories`（公共布局把公开分类数组传给 Shell）。
- **Flavor（复刻 are.ink）**：黑纸白字 + 朱砂红 `#ff3546`；深色默认可切浅色（`localStorage` 键 `blog-theme-mode`，`<html data-mode>`）；固定 56px 半透明顶栏、头像站名、6 项导航（博客/关于带通栏下拉二级菜单）、搜索浮层（⌘/Ctrl+K、↑↓/Enter/Esc）、移动端整屏抽屉菜单；首页通栏 Hero（`site.hero_image_url` 或推荐文章封面）、热门文章桌面四宫格 / 手机聚光灯轮播（自动轮播 + 红色进度线）、最新文章列表 + 侧栏（头像、签名、前 12 标签）；文章页沉浸题图、正文排版、代码块复制、图片灯箱、THE END、标签、点赞、推荐阅读、上下篇、评论；归档/分类/标签/闪念/书影/友链/关于/搜索页面均已实现同语言样式。
- **HarmonyHues（复刻 biibii.cn，2026-12-20 重构为 ihewro 式左侧导航）**：暖中性灰底（浅 `#f3f1ed` / 深 `#121110`）+ 降饱和蓝主色（浅 `#4468cb` / 深 `#6f93e0`）+ 赤陶暖色装饰（`--accent-warm` 浅 `#9c4725` / 深 `#d28a63`）+ 圆角卡片与减弱后的柔和阴影/1px 实线边框；浅色默认可切深色；基础字号 15px/1.75，断点 640/768/1024。布局：左侧固定 232px 导航（品牌 + 首页/足迹/相册/归档/闪念/书影/友链/关于/分类；分类展开分类树、父分类整行切换不跳页、叶子显示计数、子分类缩进收紧）；顶部保留原悬浮点阵圆角顶栏，只放搜索框（中）、主题切换 + 登录（右），移动端顶栏带菜单按钮 + 抽屉；页脚只有版权；轮播头图 + 三栏卡片流（≤768 两列 / ≤640 两列窄间距）；右侧栏小组件顺序为 日期一言/作者卡 → 热门文章排行 → 标签云 → 最新评论（≤1024 隐藏）；文章页卡片题图 + 正文卡片 + 侧栏作者卡；足迹为 3D 地球 + 行程/地点列表，相册为卡片列表 + 瀑布流灯箱。
- 共享交互组件：`SearchOverlay`、`PublicComments`（先审后提示、一级回复、评论点赞、昵称/邮箱/网站本地记忆）、`PostLikeButton`、`PasswordGate`、`ArticleEnhancer`（代码复制、图片灯箱）。
- **Clawd 像素小螃蟹**（`src/components/public/clawd-crab.tsx`，挂在 `(public)/layout.tsx`）：所有前台主题共用，后台不显示。Canvas 程序化像素精灵，自动扫描页面横向分割线/卡片与图片底边作为落脚面，排除顶部固定导航遮挡；随机从边缘升起，执行行走/奔跑/张望/挥手/跳跃/举牌/跳舞/思考/敲电脑/看书/晕眩等动作后沉下；视线跟随指针、靠近时挥手或逃开、点击会跳起撒彩纸、连续戳 3 次会晕；举牌文字常量 `sign="微云"`（传参自 layout）；尊重 `prefers-reduced-motion`；路由切换时销毁重建。Flavor 的存档/关于页标题线与 Harmony 的 `.hm-page-header` 补了底边线作为落脚面。
- 日期统一按 `Asia/Shanghai` 格式化，避免 SSR/客户端水合不一致。

### 管理后台（保持 Ocean 主题）
- 侧边栏新增：页面、评论、闪念、书影、友链。
- `/admin` 概览：真实统计卡片（文章/待审评论/媒体/总阅读/分类标签/页面闪念）、最近文章、内容入口、快捷入口、最近通知。
- `/admin/posts`：搜索（防抖）、状态/可见性/分类筛选、分页、行内发布/撤回/查看前台/编辑/删除（确认弹窗）。
- `/admin/posts/new`、`/admin/posts/[id]`：标题卡片只剩标题输入；**MDXEditor 编辑器**全宽单栏（按 demo 工具栏：格式化/列表/段落样式/链接/媒体库图片/原生表格/分隔线/代码块/提示块/Frontmatter、富文本/差异/源码三模式、自动保存草稿、未保存提示等，详见下节；工具栏 sticky）；原右侧栏内容收进顶栏「设置」按钮打开的右侧 `Sheet`（文章设置：Slug、状态/可见性/置顶/分类/访问密码、封面图、标签、摘要）；顶栏操作区依次为 保存状态（自动保存/未保存/已保存提示）→ 返回列表 → 设置 → 保存草稿 → 发布文章/保存并更新（窄屏次要按钮只显示图标，发布按钮窄屏显示「发布/更新」）。
- `/admin/categories`（树形缩进、父分类/排序/上下级循环校验、删除保护）、`/admin/tags`（搜索、增删改）、`/admin/media`（多图上传、预览、复制地址、删除）、`/admin/comments`（状态筛选/计数、通过/拒绝/回复/删除）、`/admin/pages`（Markdown 编辑、发布开关）、`/admin/memos`、`/admin/shelf`（类型/状态/评分/日期/封面/短评）、`/admin/links`（头像媒体库选择、排序、启用开关）、`/admin/settings`（站点信息、SEO、头像/首页头图选择、首页推荐文章来源、社交链接）、`/admin/appearance`（两套主题卡片切换 + 预览）、`/admin/profile`（资料与修改密码）。
- 通用组件：`ConfirmDialog`、`MediaPickerDialog`（上传/选择/分页）、`AdminPager`、`AdminPageActions`/`AdminPageActionsSlot`/`AdminPageActionsProvider`（`page-actions.tsx`，把页面级操作 Portal 到顶栏）；Base UI toast 已挂载到 `Providers`。
- 后台壳层（`admin-shell.tsx` 等）：内容区全宽（去掉 `max-w-5xl` 居中），`px-4/6/8`、`gap-5`；顶栏 `AdminTopbar` 只渲染「收起按钮 + 面包屑（当前页为 `<h1>`）+ 页面操作插槽 + 通知铃铛」；侧边栏分组保留「内容（概览、文章、媒体、页面、评论、闪念、书影、友链）/设置」，底部为「查看前台」+ 账号菜单（头像/用户名，下拉个人资料/退出登录）；`AdminPageHeader` 与未引用的 `placeholder-page.tsx` 已删除；文章页顶栏操作区含「分类」「标签」outline 按钮 + 「新建文章」；分类/标签路由下侧栏「文章」高亮。

### MDXEditor 编辑器迁移（2026-12-20，分支 `polish/lexical-editor`，已提交 `220baf2`）

**依赖变更**
- 移除项目直接依赖：`lexical`、12 个 `@lexical/*`（clipboard/code/code-prism/extension/headless/history/link/list/markdown/react/rich-text/selection/utils）与 `prismjs`。
- 新增 `@mdxeditor/editor@^4.6.5`（自带单一 `lexical@0.48.0` 及其 `@lexical/*` 0.48 栈，npm 已 dedupe 到根 `node_modules`；**不要再直接安装 lexical 0.54，否则会因嵌套多副本触发 `GenericHTMLNode ... is not a constructor that subclasses LexicalNode` 运行时崩溃**），以及自定义 CodeMirror 主题所需的直接依赖 `@codemirror/language`、`@codemirror/state`、`@codemirror/view`、`@lezer/highlight`。`package-lock.json` 已更新。

**前端实现（`frontend/src/components/admin/markdown-editor.tsx`，替换并删除旧 `lexical-editor.tsx`/`lexical-nodes.tsx`）**
- `MarkdownEditor` 包装 MDXEditor，`post-editor-screen.tsx` 通过 `next/dynamic(..., { ssr: false })` 仅客户端加载（MDXEditor 不支持 SSR）；**移除了旧的编辑/分栏/预览切换与后端预览面板**（改由 MDXEditor 自带的富文本/差异/源码模式承担，`use-posts.ts` 的 `previewMarkdown` 与后台预览样式一并删除；后端 `/api/v1/posts/preview` 接口保留），沿用 `getMarkdown()` 句柄、300ms onChange 防抖、`onDirty`、保存/自动保存/本地草稿/离开确认逻辑（状态 `previewSource` 改名 `latestMarkdown`）。
- 编辑器特性按 MDXEditor demo 工具栏实现：撤销/重做、加粗/斜体/下划线、行内代码、高亮、删除线、上标/下标、无序/有序/任务列表、段落样式下拉（正文/引用/标题 1–6）、链接弹窗、插入图片、表格（**原生 WYSIWYG 表格编辑**，增删行列/对齐/中文菜单）、分隔线、代码块、提示块（note/tip/danger/info/caution，进入提示块时下拉切换类型）、Frontmatter、右侧富文本/差异/源码三模式（`diffSourcePlugin`）；进入代码块时工具栏切换为代码语言下拉。
- 图片按钮改为自定义组件：打开项目 `MediaPickerDialog` 选择媒体库图片或上传，经 `insertImage$` 插入（`{src, altText}`，不传尺寸避免输出 HTML `<img>`）；`imagePlugin` 的 `imageUploadHandler` 走 `POST /api/v1/media`，支持粘贴/拖拽上传；`disableImageResize: true`。
- 代码语言列表沿用原 17 项（纯文本为空 key，保持无语言 fence 往返不变）；`codeMirrorPlugin` 通过 `codeMirrorExtensions` 注入 `Prec.highest` 的自定义深色 CodeMirror 主题与 HighlightStyle（配色对齐预览 Pygments token 颜色）。
- 中文翻译通过 `translation` 传入（覆盖工具栏、段落样式、链接/图片弹窗、表格菜单、提示块、Frontmatter、代码语言等 key）；`toMarkdownOptions = { listItemIndent: "one", bullet: "-", rule: "-" }` 保留列表 `-` 与分隔线 `---` 风格；正文区单栏全宽显示编辑器。
- 后续调整（2026-12-20 收尾提交）：移除了占位文案/`placeholder` 属性；新增 `normalizeAdmonitionFences`（加载时把后端接受的 `::: tip`、`:::tip 标题` 归一成 `:::tip`，跳过代码块内部），修复前后台提示块识别不一致；编辑器页布局与设置抽屉见「管理后台」节。
- 解析失败处理：`onError` 设置中文 `Alert`（隐藏 MDXEditor 自带英文错误条），说明可切换源码模式修复；`onChange` 收到 `initialMarkdownNormalize=true` 时只同步预览、不标记 dirty（避免打开旧文章即脏/自动保存）。
- 样式（`globals.css`）：把 Ocean 管理后台配色映射到 MDXEditor 的 CSS 变量（`.admin-mdx-editor`，同时作用于挂到 body 的 `.mdxeditor-popup-container`），工具栏换行紧凑布局，正文排版对齐 `.admin-markdown-preview`，表格/图片/代码块/提示块/源码与差异视图样式；旧 `.admin-lexical` 样式已移除。
- 提交后的 UI 微调（均在 `220baf2` 内）：① 工具栏改为 sticky 固定——`.admin-mdx .mdxeditor` 用 `overflow: clip`（不能用 `hidden`，否则会成为滚动容器导致 sticky 失效），`.admin-mdx .mdxeditor-toolbar` 设 `position: sticky; top: 3.5rem; z-index: 5`（贴在 56px 高、`z-10` 的后台顶栏下方）并加不透明背景 + `backdrop-filter: blur(12px)` 防止正文透出；② 删除 `post-editor-screen.tsx` 中包住编辑器的外层 `admin-glass-card`「正文」卡片/标题，正文区直接是 `<div className="min-w-0"><MarkdownEditor .../></div>`；③ 保留 Frontmatter 工具栏按钮（用户确认「留着吧，不影响」）。
- 插件清单（共注册 15 个插件）：`headingsPlugin`、`listsPlugin`、`quotePlugin`、`thematicBreakPlugin`、`tablePlugin`、`imagePlugin`、`linkPlugin`、`linkDialogPlugin`、`codeBlockPlugin`、`codeMirrorPlugin`、`markdownShortcutPlugin`、`diffSourcePlugin`、`directivesPlugin`（Admonition）、`frontmatterPlugin`、`toolbarPlugin`。未安装官方 `searchPlugin`（需自写 `useEditorSearch` UI）与 `jsxPlugin`（纯 Markdown 博客不需要）；未用社区插件 `mdx-editor-plugin-esm`、`@itookit/mdxeditor`；`maxLengthPlugin` 在包内但未启用。

**后端 Markdown 渲染（`backend/app/core/markdown.py`）**
- 开启 `html: True`（放行 MDXEditor 输出的下划线/上下标等 HTML，仍由 nh3 白名单清洗；`ALLOWED_TAGS` 增加 `u`），新增 `==高亮==` 自定义 inline 规则渲染 `<mark>`，用 `container_plugin` 支持 `:::note|tip|info|danger|caution` 渲染 `<div class="admonition admonition-{type}">`，加入 `front_matter_plugin`（剥离文档顶部 frontmatter，不输出到正文）。
- 管理后台预览与两套前台主题（`globals.css`、`flavor.css`、`harmony.css`）补充 `u/sup/sub/mark` 与 `.admonition` 样式。
- 新增测试：扩展格式/提示块渲染、frontmatter 剥离；更新 HTML 清洗测试（`<script>` 被移除、`onerror` 被剥离、安全 raw `<img>` 保留）。共 **48 个 pytest 通过**；`uv run ruff check .`、`uv run ty check` 通过。

**已知边界**
- MDXEditor 富文本模式不支持 GFM 脚注（`[^1]` 会触发 `linkReference` 解析错误）；原 Markdown 不会丢失，可通过「源码」模式编辑修复（用户已确认不做富文本脚注插件，保留此限制即可）。
- 提示块只完整支持 `:::note|tip|info|danger|caution` 裸语法；Docusaurus 标题写法 `:::tip[标题]`、未知指令（如 `:::warning`）、Obsidian/GitHub callout `> [!NOTE]` 与后端渲染不一致（详见对话总结）；后端仍接受 `::: tip` / `:::tip 标题`，编辑器加载时归一化。
- Markdown 往返会被 MDXEditor/mdast 规范化：表格列宽补空格、自动链接转显式链接、HTML 属性重排等；`-` 列表与 `---` 分隔线已通过 `toMarkdownOptions` 保留。开发库 16 篇旧文章在默认配置下 14 篇字节一致，2 篇仅等价格式变化。
- 工具栏/弹窗为 MDXEditor 自带 Radix UI + CSS modules（已按 Ocean 配色与中文翻译适配），与项目 Base UI/shadcn 约定存在偏离（用户已确认按 demo 迁移）。
- 包体增大：完整插件集估算约 972KB gzip（iife，含 React/CodeMirror 语言数据），旧 Lexical 编辑器约 314KB gzip；`@mdxeditor/editor/style.css` 引入约 10.6KB gzip 及 `:root` Radix 色板变量。
- 编辑器仍无仓库内自动化测试；`npm run build` 与 E2E 已通过。

### 演示数据与验收
- 种子脚本：`backend/scripts/seed_demo.py`（**仅开发用**）。会重置内容表并创建：管理员 `arya`/`123456`（显示名「微云」）、站点设置（主题 flavor、站点标题「微云」、头图、推荐文章 `indie-blog-is-not-dead`；头像/简介为空使用首字回退）、8 分类、56 标签（全部挂到文章）、12 篇已发布 + 草稿/不列出/私密/密码(`123456`) 测试文章、关于页、6 条闪念、6 条书影、6 条友链、评论（已通过/待审/回复/作者回复/点赞）、点赞与通知。占位图片在 `backend/scripts/seed_assets/`（取自参考站 CDN，仅用于本地视觉验收，上线前应替换）；其中封面 `clawd-crab.webp` 的举牌文字已改为「微云」。
- 用法：`cd backend && uv run python -m scripts.seed_demo --reset`；Docker 内：`sg docker -c "docker compose run --rm backend python -m scripts.seed_demo --reset"`（同时填充 `uploads` 卷）。
- 验收截图：`.scratch/acceptance/`（68 张 PNG，桌面 1440 / 移动 390，Flavor 深/浅、HarmonyHues 浅/深，全部前台页面 + 全部后台页面 + 编辑器；由生产 Compose 栈 `http://localhost` 截取）。小螃蟹截图在 `.scratch/acceptance/crab/`（两套主题首页小螃蟹 + 举牌「微云」特写）。

### 测试与工具
- 后端：`cd backend && uv run pytest`，共 **55 个测试通过**（2026-12-20 相册/足迹/系列移除改动及代码审查修复后再次跑过，含相册 slug 碰撞与留空重新生成回归断言）；`uv run ruff check app tests` 通过（`ty check` 在上轮通过，本轮未重跑）。
- 前端：`npx tsc --noEmit`、`npm run lint` 在代码审查修复后通过；`npm run build` 是上一轮结果。Playwright E2E 共 11 个上一轮通过（本轮未重跑）；**尚未做生产镜像重建/Compose 栈验证（按流程留到阶段结束）**；仓库内尚无编辑器相关自动化测试。
- 类型生成：后端运行后 `cd frontend && npm run generate-api`。
- 已安装项目级 skills：`.claude/skills/fastapi`、`.claude/skills/shadcn`、`.claude/skills/frontend-design`，`skills-lock.json` 已跟踪。

## 开发流程（2026-12-20 用户再次确认）

- **Docker 镜像是交付/部署产物，不是开发期热更新机制。开发期不重建镜像、不做容器/生产验证。**
  1. 保留 `db` 容器（`127.0.0.1:5432`），停掉业务容器：`sg docker -c "docker compose stop frontend backend proxy"`。
  2. 宿主机起后端 `cd backend && uv run fastapi dev`（8000，热重载）与前端 `cd frontend && npm run dev`（3000，`/api` rewrite 到 `localhost:8000`）；访问 `http://localhost:3000`。需要迁移时 `uv run alembic upgrade head`。后端 `.env` 的 `EXTRA_ALLOWED_ORIGINS` 已放行 3000 源。验证可用本地 Playwright 脚本/`PLAYWRIGHT_BASE_URL=http://localhost:3000`。
  3. 需要 API 类型更新时运行 `npm run generate-api`。
- **上传目录同步**：本地 dev 读写 `backend/uploads`；Compose 栈读 Docker 卷 `blog_wwyy_uploads`。阶段结束启动栈前，把新上传同步到卷：
  `sg docker -c 'docker run --rm -v /home/arya/code/blog_wwyy/backend/uploads:/from:ro -v blog_wwyy_uploads:/to node:24-alpine sh -c "cp -av /from/* /to/"'`
  （反向同步卷→本地同理；BusyBox `cp` 需用 `/from/*` 而非 `/from/.`）。
- **阶段结束才一次性重建/验证**：只重建改动的服务，例如 `sg docker -c "docker compose --progress=plain build frontend"`（**不要接 `tail`、不要隐藏日志**，日志可重定向到文件查看；vfs 下约 3–6 分钟）；再 `docker compose up -d --wait` 恢复整套栈，运行后端 pytest、前端 E2E（走 Caddy `http://localhost`）和生产冒烟，最后才更新验收截图。
- **若发现用户指令不符合最佳实践/项目约定**：先说明顾虑和建议，与用户确认一次再执行，不盲目照做（已写入 `CLAUDE.md`）。

## 本机环境注意

- 当前 shell 进程不在 `docker` 组内，Docker 命令需用 `sg docker -c "..."` 包裹。
- Docker CLI 的 compose/buildx 插件位于 `~/.docker/cli-plugins`（系统包缺失，手动安装）。
- `compose.yml` 中 backend/frontend 保留 `build.network: host`：此虚拟机有本地 DNS 代理会拦截容器内 DNS，导致构建无法解析域名；云服务器上无害。
- `compose.override.yml` 将 db(5432) 和 backend(8000) 仅发布到 `127.0.0.1`。
- **Docker 存储驱动是 `vfs`**（根文件系统是 overlay，无法用 overlay2）：每层都是整目录复制。`frontend/node_modules` 约 4.4 万文件/702MB，`cp -a` 本机需 ~85s（顺序写带宽正常，瓶颈是小文件元数据），vfs 构建常需 3–6 分钟，清理缓存也慢；**开发期严格不重建镜像**。2026-12-20 已清理裸缓存与悬空镜像（Build Cache 0，Images 8 共 1.055GB，约释放 9.7GB）。若日后必须构建：用 `--progress=plain` 并把输出写文件/显示出来；给足时间；杀掉客户端后 BuildKit 可能仍在服务端跑完当前步骤，不要误判又启动并发构建。
- 宿主机 dev 服务当前可能已在运行（8000/3000）；新会话先检查端口占用再启动。
- Next dev 首次点击未访问过的路由会现场编译（左下角出现 Next 的「N」开发指示器并有加载动画），编译后会变快；这是开发模式正常行为，生产构建不会出现，用户已确认不隐藏指示器。
- 不要提交：`.env`、`reference/`、`docs/agents/`、`.vscode/`、`.venv/`、`node_modules/`、`.next/`、`test-results/`；`backend/uploads/` 已加入 `.gitignore`。
- 不要在本仓库或日志中保存任何线上/Halo 凭据。
- **`weiyun.xin`（用户另一套 Halo，Caddy，解析到 `148.135.118.27`）从本机不可达（2026-12-20 诊断）**：TCP connect 能成功，但发送 HTTP 请求或 TLS ClientHello 后立即被断开（`Empty reply from server` / `SSL_ERROR_SYSCALL`）；直连 IP、无 SNI、`dangerouslyDisableSandbox`、本机 v2rayA 代理端口（20170/20171/20172，出口 IP 仍为 `141.11.133.130`）、Playwright 无头 Chromium 全部失败；同一时间 github/cloudflare/python/bilibili 等外站正常，第三方元数据抓取（microlink.io）确认站点公开在线。历史会话 2026-12-19 17:35 UTC 左右曾从本环境用 curl/Playwright 成功登录 `https://weiyun.xin/console/dashboard`。疑似服务器防火墙/安全组/风控封禁了本机出口 IP（`141.11.133.130`，香港 Polonetwork），或本机网络路径对目标 IP 的过滤；未确认。用户已说「不访问了」，除非用户放行 IP/提供隧道并重新要求，否则不要再耗时排查。
- 本机有 root 运行的 v2rayA（Web UI `127.0.0.1:2017`，本地代理端口 20170/20171/20172，`/etc/resolv.conf` 被其 DNS 劫持到 `127.2.0.17`），当前其代理不改变出口 IP，不能当外网代理用；arya 无免密 sudo，读不到 `/etc/v2raya/` 配置与 journal。

## 关键约束（详见 `CLAUDE.md`）

- 后端横向分层：`app/api/routes`、`app/core`、`app/models.py`、`app/crud.py`；Python 依赖与工具一律走 `uv`；SQLModel + Alembic + psycopg3；Ruff + ty + pytest。
- 前端所有 UI 必须先查 `frontend/src/components/ui`，组合现有 shadcn 组件，缺失时 `npx shadcn@latest add <component>`，不允许手写相似样式。
- 组件基座是 **Base UI**：用 `render` 属性（不是 `asChild`），toast 用 Base UI `toast.add()`；`Select` 若未给 `items` prop，`SelectValue` 需显式写中文子节点，否则显示原始 value。
- shadcn 规则：语义化颜色 token、`gap-*` 代替 `space-y-*`、`size-*`、表单用 `FieldGroup`/`Field`、`data-invalid`/`aria-invalid`、按钮内图标加 `data-icon`、Dialog/Sheet/Drawer 必须有 Title。
- 后台固定 Ocean 主题（`[data-area="admin"]` tokens + `.admin-*` 工具类）；前台主题 CSS 全部限定在 `.theme-flavor` / `.theme-harmony` 下，互不影响。
- 文章正文存 Markdown，后端用 markdown-it-py + mdit-py-plugins + nh3 渲染（开启 `html: True` 并配合 nh3 白名单，支持 `==高亮==`、下划线/上下标 HTML、`:::note` 等提示块与 frontmatter 剥离）；后台编辑器使用 MDXEditor 4.6.5（客户端动态加载，WYSIWYG 表格、CodeMirror 深色代码块、提示块/Frontmatter、富文本/差异/源码三模式，加载时归一化 `::: tip` 类写法），不要再引入直接 `lexical` 0.54 依赖。
- 后台页面不再使用 `AdminPageHeader`：页面操作统一包在 `<AdminPageActions>` 里渲染到顶栏右侧；面包屑当前页是唯一 `<h1>`，与后台顶栏 56px sticky 高度、编辑器工具栏 `top: 3.5rem` 配套。
- HarmonyHues 主题样式全部集中在 `src/themes/harmony/harmony.css`（`.theme-harmony` 作用域），改配色请用 token（`--bg/--surface/--primary/--accent-warm/--primary-contrast/--accent-warm-contrast` 等，浅深两套）；断点只用 640/768/1024；左侧导航组件为 `HarmonyNav.tsx`（原 `HarmonyHeader.tsx` 已删除）；分类树由公共布局传入的 `categories` 构建，父分类整行切换、叶子链接显示文章数；侧边栏不显示「文章」「标签」，页脚不显示导航与订阅按钮。
- **开发期验证约定**：用户明确要求不要主动跑验证（Playwright/截图/pytest/E2E/build），只改代码；用户反馈问题后再定位。
- 单一事实来源：领域术语见 `GLOSSARY.md`，长期约定见 `CLAUDE.md`。

## 后续路线（建议）

- 近期：相册与足迹板块已上线实现，待用户验收并根据反馈调整；继续 HarmonyHues/后台观感打磨；编辑器可按需补测试；其余打磨项见文首清单；阶段结束重建镜像并同步上传目录。
- 中期增强：文章目录（TOC）、站内统计（PV/UV）、评论邮件/更多反垃圾、更多内置主题；为管理后台主要 CRUD 与前台主题切换补充 E2E。
- 外站参考：如需继续查看用户 Halo 站 `weiyun.xin` 的布局，先确认本机已能访问（见「本机环境注意」）再操作。

## 已知事项 / 踩坑记录

- Next 16 的 `cacheComponents` 下，动态取数/读取 `params`/`searchParams` 的页面需要每页导出 `export const instant = false`（或数据包在独立 Suspense 内）；公开页面与 `/admin/posts/[id]` 已加。
- Next 16 的路由 Activity 会在 DOM 中保留上一路由（隐藏），E2E 用宽松选择器可能匹配多个元素；定位列表/页面元素时需限定到当前可见容器（参考 `e2e/notifications.spec.ts` 中 `listCard` 的写法）。
- Base UI `Button` 配合 `render={<Link />} nativeButton={false}` 渲染出的 `<a>` 带 `role="button"`，E2E 中按 `button` 角色定位；概览页快捷入口因此避免使用以「通知」开头的按钮文案，以免与顶栏通知铃铛的 `/^通知/` 选择器冲突。
- 日期显示统一用 `frontend/src/lib/format.ts`（固定 `Asia/Shanghai`），不要在组件里直接用 `new Date(...).getDate()` 等本地时区方法，否则 SSR 与客户端水合会不一致。
- React 19 ESLint 规则 `react-hooks/set-state-in-effect` 禁止在 effect 中同步 setState：路由变化重置菜单用 render 期间比较 `prevPathname` 的派生状态写法；DOM 测量/读取 localStorage 放进 `requestAnimationFrame`（新建文章本地草稿恢复即用此写法）；SearchOverlay 通过 `key` 重挂载重置状态。
- 编辑页 `ready` 状态确保数据回填/本地草稿恢复完成后才挂载 `MarkdownEditor`（MDXEditor `markdown` prop 仅在挂载时读取）；自动保存/保存后的基线快照 `formSnapshotOf` 对象 key 顺序必须与当前表单快照一致，否则会误判永远 dirty 而循环自动保存；`handleChange` 收到 `initialMarkdownNormalize=true` 只同步预览、不标记 dirty。
- E2E 登录会写入开发库通知数据；`e2e/notifications.spec.ts` 开头会先 `read-all` 清理未读再构造确定性数据。开发库中可能累积历史 sessions/notifications，属正常测试残留；跑截图前可用 seed 脚本重置（但会覆盖后台已改文案）。
- 小螃蟹依赖页面横向边线落脚，扫描时排除 `hr` 与接近页面底色的边框，并排除 fixed/sticky 顶部容器；新增主题需要保证有可用的横向分割线或卡片/图片底边，且主题 CSS 作用域与 `.clawd-crab-root` 的 z-index 层级协调（小螃蟹在正文之上、弹窗/灯箱之下）。
- 开发库/后台演示数据来自 seed 脚本，开发库 `appearance.theme` 当前为 `harmony`（用户已切到 HarmonyHues 验收；seed 默认写 `flavor`）；站点标题/作者名/描述已在后台改为「微云」相关文案，非必要不要重跑 `seed_demo --reset`。
- 分类页（公开接口 `GET /api/v1/public/categories/{slug}`）除当前分类及子分类文章外，还包含直接挂在祖先（父）分类下的文章；子分类页面因此可能显示父分类直挂文章，分类树计数仍按自身+子树统计。
- HarmonyHues 配色/可访问性（第二轮评审）：浅色 `--text-4 #67615a`（底上 5.42:1）、深色 `#938c84`；主色浅 `#4468cb`（底上 4.55:1、白字 5.14:1）、深 `#6f93e0`（深字 6.22:1）；`--accent-warm` 只用于装饰位（热门前 3 序号、标签云 is-top、精选/置顶徽章）；卡片阴影减半并带 1px `--border` 实线边框。
- **MDXEditor 迁移注意**：不要重新安装 `lexical`/`@lexical/*` 0.54 直接依赖（会与 MDXEditor 的 0.48 栈产生多副本并在运行时抛 `GenericHTMLNode ... is not a constructor`）；MDXEditor 必须通过 `next/dynamic` 的 `ssr: false` 在客户端加载且插件在客户端初始化；`onChange(markdown, initialMarkdownNormalize)` 在挂载时可能因规范化触发一次，必须忽略其 dirty 标记；`getMarkdown()` 在源码/差异模式返回源码值；脚注在富文本模式触发 `linkReference` 解析错误，保留原文并提示切换源码模式；代码块语言 key 为 CodeMirror 别名（`javascript`/`typescript`/`cpp` 等，空串为纯文本）；MDXEditor 把 tooltip/菜单挂到 body 下的 `.mdxeditor-popup-container`（自带 `z-index: 2`），会低于管理后台 `sidebar-wrapper` 的 `z-index: 10` 而显示在编辑器卡片下面，已在 `globals.css` 将 `.mdxeditor-popup-container.admin-mdx-editor` 提到 `z-index: 40`（高于后台内容、低于 shadcn Dialog/Toast 的 50）；工具栏 sticky 依赖 `.mdxeditor` 使用 `overflow: clip`（改成 `hidden` 或 `auto` 会让 sticky 失效），工具栏 `top: 3.5rem; z-index: 5` 需要与后台顶栏 `header.admin-topbar`（`sticky top-0 h-14 z-10`）保持配套。
- Docker 媒体卷 `blog_wwyy_uploads` 与本地 `backend/uploads` 分离，切换 dev/容器模式前务必同步（见「开发流程」）；当前 `backend/uploads` 174 个文件（含卷内 40 个），DB 20 条 media 全部可访问。
