"use client";

/* eslint-disable @next/next/no-img-element */

import {
  BellRingIcon,
  CheckIcon,
  DownloadIcon,
  ExternalLinkIcon,
  ImagePlusIcon,
  KeyRoundIcon,
  PaletteIcon,
  SaveIcon,
  SettingsIcon,
  UserRoundIcon,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";

import { MediaPickerDialog } from "@/components/admin/media-picker-dialog";
import { AdminPageActions } from "@/components/admin/page-actions";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import { Field, FieldDescription, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
import { Skeleton } from "@/components/ui/skeleton";
import { Spinner } from "@/components/ui/spinner";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "@/components/ui/toast";
import { useAdminPosts } from "@/hooks/use-posts";
import {
  useAdminSettings,
  useChangePassword,
  useUpdateProfile,
  useUpdateSetting,
} from "@/hooks/use-settings";
import { cn } from "@/lib/utils";
import type { CurrentUser } from "@/lib/types";
import { DEFAULT_THEME_ID, THEME_CATALOG, themeCatalogItem } from "@/themes/catalog";

export function AdminSettingsView() {
  const settingsQuery = useAdminSettings();
  const updateSetting = useUpdateSetting();
  const postsQuery = useAdminPosts({ page: 1, pageSize: 50 });
  const initialized = useRef(false);

  const [title, setTitle] = useState("");
  const [subtitle, setSubtitle] = useState("");
  const [description, setDescription] = useState("");
  const [keywords, setKeywords] = useState("");
  const [footerText, setFooterText] = useState("");
  const [siteUrl, setSiteUrl] = useState("");
  const [siteStartedAt, setSiteStartedAt] = useState("");
  const [icpNumber, setIcpNumber] = useState("");
  const [commentsEnabled, setCommentsEnabled] = useState(true);
  const [analyticsScript, setAnalyticsScript] = useState("");
  const [avatarUrl, setAvatarUrl] = useState("");
  const [heroImageUrl, setHeroImageUrl] = useState("");
  const [featuredSlug, setFeaturedSlug] = useState("none");
  const [avatarPickerOpen, setAvatarPickerOpen] = useState(false);
  const [heroPickerOpen, setHeroPickerOpen] = useState(false);

  const [githubUrl, setGithubUrl] = useState("");
  const [weiboUrl, setWeiboUrl] = useState("");
  const [email, setEmail] = useState("");
  const [xUrl, setXUrl] = useState("");
  const [bilibiliUrl, setBilibiliUrl] = useState("");

  const [webhookEnabled, setWebhookEnabled] = useState(false);
  const [webhookUrl, setWebhookUrl] = useState("");
  const [emailNotifyEnabled, setEmailNotifyEnabled] = useState(false);
  const [emailTo, setEmailTo] = useState("");
  const [exporting, setExporting] = useState<string | null>(null);

  useEffect(() => {
    const data = settingsQuery.data;
    if (!data || initialized.current) return;
    initialized.current = true;
    setTitle(data.site.title ?? "");
    setSubtitle(data.site.subtitle ?? "");
    setDescription(data.site.description ?? "");
    setKeywords(data.site.keywords ?? "");
    setFooterText(data.site.footer_text ?? "");
    setSiteUrl(data.site.site_url ?? "");
    setSiteStartedAt(data.site.site_started_at ?? "");
    setIcpNumber(data.site.icp_number ?? "");
    setCommentsEnabled(data.site.comments_enabled ?? true);
    setAnalyticsScript(data.site.analytics_script ?? "");
    setAvatarUrl(data.site.avatar_url ?? "");
    setHeroImageUrl(data.site.hero_image_url ?? "");
    setFeaturedSlug(data.site.featured_post_slug ?? "none");
    setGithubUrl(data.social.github_url ?? "");
    setWeiboUrl(data.social.weibo_url ?? "");
    setEmail(data.social.email ?? "");
    setXUrl(data.social.x_url ?? "");
    setBilibiliUrl(data.social.bilibili_url ?? "");
    setWebhookEnabled(data.notifications.webhook_enabled ?? false);
    setWebhookUrl(data.notifications.webhook_url ?? "");
    setEmailNotifyEnabled(data.notifications.email_enabled ?? false);
    setEmailTo(data.notifications.email_to ?? "");
  }, [settingsQuery.data]);

  async function saveSite() {
    try {
      await updateSetting.mutateAsync({
        key: "site",
        value: {
          title: title.trim(),
          subtitle: subtitle.trim(),
          description: description.trim(),
          keywords: keywords.trim(),
          footer_text: footerText.trim(),
          site_url: siteUrl.trim() || null,
          site_started_at: siteStartedAt.trim() || null,
          icp_number: icpNumber.trim() || null,
          comments_enabled: commentsEnabled,
          analytics_script: analyticsScript.trim() || null,
          avatar_url: avatarUrl.trim() || null,
          hero_image_url: heroImageUrl.trim() || null,
          featured_post_slug: featuredSlug === "none" ? null : featuredSlug,
        },
      });
      toast.add({ title: "站点设置已保存", type: "success" });
    } catch (error) {
      toast.add({ title: "保存失败", description: (error as Error).message, type: "error" });
    }
  }

  async function saveSocial() {
    try {
      await updateSetting.mutateAsync({
        key: "social",
        value: {
          github_url: githubUrl.trim() || null,
          weibo_url: weiboUrl.trim() || null,
          email: email.trim() || null,
          x_url: xUrl.trim() || null,
          bilibili_url: bilibiliUrl.trim() || null,
        },
      });
      toast.add({ title: "社交链接已保存", type: "success" });
    } catch (error) {
      toast.add({ title: "保存失败", description: (error as Error).message, type: "error" });
    }
  }

  async function saveNotify() {
    try {
      await updateSetting.mutateAsync({
        key: "notify",
        value: {
          webhook_enabled: webhookEnabled,
          webhook_url: webhookUrl.trim() || null,
          email_enabled: emailNotifyEnabled,
          email_to: emailTo.trim() || null,
        },
      });
      toast.add({ title: "通知设置已保存", type: "success" });
    } catch (error) {
      toast.add({ title: "保存失败", description: (error as Error).message, type: "error" });
    }
  }

  async function downloadBackup(path: string, fallbackName: string) {
    setExporting(path);
    try {
      const response = await fetch(path, { credentials: "include" });
      if (!response.ok) throw new Error("导出失败，请稍后重试");
      const blob = await response.blob();
      const disposition = response.headers.get("Content-Disposition") ?? "";
      const match = disposition.match(/filename="?([^"]+)"?/);
      const filename = match?.[1] ?? fallbackName;
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
      toast.add({ title: "导出完成", description: filename, type: "success" });
    } catch (error) {
      toast.add({ title: "导出失败", description: (error as Error).message, type: "error" });
    } finally {
      setExporting(null);
    }
  }

  if (settingsQuery.isPending) {
    return (
      <>
        <div className="flex flex-col gap-4">
          <Skeleton className="h-64 rounded-2xl" />
          <Skeleton className="h-48 rounded-2xl" />
        </div>
      </>
    );
  }

  if (settingsQuery.isError) {
    return (
      <>
        <Alert variant="destructive">
          <AlertTitle>设置加载失败</AlertTitle>
          <AlertDescription>{(settingsQuery.error as Error).message}</AlertDescription>
        </Alert>
      </>
    );
  }

  const savingKey = updateSetting.isPending ? updateSetting.variables?.key : null;
  const posts = postsQuery.data?.items ?? [];

  return (
    <>
      <section className="admin-glass-card rounded-2xl p-4 sm:p-5">
        <div className="mb-4 flex items-center gap-2">
          <span className="admin-quick-icon grid size-8 place-items-center rounded-lg [&_svg]:size-4">
            <SettingsIcon />
          </span>
          <div>
            <h2 className="text-[15px] font-semibold tracking-tight">站点信息</h2>
            <p className="text-xs text-muted-foreground">展示在页头、页脚与 SEO 元信息中。</p>
          </div>
        </div>
        <FieldGroup>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field>
              <FieldLabel htmlFor="site-title">站点标题</FieldLabel>
              <Input
                id="site-title"
                value={title}
                onChange={(event) => setTitle(event.target.value)}
                maxLength={100}
              />
            </Field>
            <Field>
              <FieldLabel htmlFor="site-subtitle">副标题 / 签名</FieldLabel>
              <Input
                id="site-subtitle"
                value={subtitle}
                onChange={(event) => setSubtitle(event.target.value)}
                maxLength={200}
              />
            </Field>
          </div>
          <Field>
            <FieldLabel htmlFor="site-description">站点描述（SEO）</FieldLabel>
            <Textarea
              id="site-description"
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              rows={2}
            />
          </Field>
          <Field>
            <FieldLabel htmlFor="site-keywords">关键词（SEO）</FieldLabel>
            <Input
              id="site-keywords"
              value={keywords}
              onChange={(event) => setKeywords(event.target.value)}
              placeholder="用逗号分隔"
            />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field>
              <FieldLabel htmlFor="site-url">站点地址</FieldLabel>
              <Input
                id="site-url"
                value={siteUrl}
                onChange={(event) => setSiteUrl(event.target.value)}
                placeholder="https://example.com"
              />
              <FieldDescription>用于生成 canonical、Open Graph 与 RSS 中的绝对链接。</FieldDescription>
            </Field>
            <Field>
              <FieldLabel htmlFor="site-started-at">建站日期</FieldLabel>
              <Input
                id="site-started-at"
                type="date"
                value={siteStartedAt}
                onChange={(event) => setSiteStartedAt(event.target.value)}
              />
              <FieldDescription>可选，设置后页脚会显示「已运行 N 天」。</FieldDescription>
            </Field>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field>
              <FieldLabel htmlFor="site-icp">ICP 备案号</FieldLabel>
              <Input
                id="site-icp"
                value={icpNumber}
                onChange={(event) => setIcpNumber(event.target.value)}
                placeholder="例如：京ICP备00000000号"
              />
              <FieldDescription>填写后显示在前台页脚，并链接到工信部备案系统。</FieldDescription>
            </Field>
            <Field orientation="horizontal" className="items-center pt-6">
              <Switch
                id="site-comments-enabled"
                checked={commentsEnabled}
                onCheckedChange={(checked) => setCommentsEnabled(Boolean(checked))}
              />
              <FieldLabel htmlFor="site-comments-enabled">开放评论与留言板</FieldLabel>
            </Field>
          </div>
          <Field>
            <FieldLabel htmlFor="site-analytics">统计代码 / 自定义脚本</FieldLabel>
            <Textarea
              id="site-analytics"
              value={analyticsScript}
              onChange={(event) => setAnalyticsScript(event.target.value)}
              rows={4}
              placeholder="粘贴 Umami / Plausible / Google Analytics 等统计代码（可包含 <script> 标签）"
              className="font-mono text-xs"
            />
            <FieldDescription>
              插入到前台页面底部，仅对公开访问的页面生效；请只粘贴你信任的代码。
            </FieldDescription>
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field>
              <FieldLabel htmlFor="site-footer">页脚版权文案</FieldLabel>
              <Input
                id="site-footer"
                value={footerText}
                onChange={(event) => setFooterText(event.target.value)}
                placeholder="All rights reserved."
              />
            </Field>
            <Field>
              <FieldLabel>首页推荐文章（Hero）</FieldLabel>
              <Select value={featuredSlug} onValueChange={(value) => setFeaturedSlug(String(value ?? "none"))}>
                <SelectTrigger className="w-full">
                  <SelectValue>
                    {featuredSlug === "none"
                      ? "自动（优先取置顶文章）"
                      : (posts.find((post) => post.slug === featuredSlug)?.title ??
                        featuredSlug)}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  <SelectGroup>
                    <SelectItem value="none">自动（优先取置顶文章）</SelectItem>
                    {posts.map((post) => (
                      <SelectItem key={post.id} value={post.slug}>
                        {post.title}
                      </SelectItem>
                    ))}
                  </SelectGroup>
                </SelectContent>
              </Select>
              <FieldDescription>Flavor 主题首页的大图文章；HarmonyHues 用作首张轮播。</FieldDescription>
            </Field>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field>
              <FieldLabel>站点头像</FieldLabel>
              <div className="flex items-center gap-3">
                {avatarUrl ? (
                  <img
                    src={avatarUrl}
                    alt="站点头像"
                    className="size-12 rounded-full border border-border object-cover"
                  />
                ) : (
                  <span className="grid size-12 place-items-center rounded-full bg-muted text-xs text-muted-foreground">
                    无
                  </span>
                )}
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setAvatarPickerOpen(true)}
                >
                  <ImagePlusIcon data-icon="inline-start" />
                  选择图片
                </Button>
                {avatarUrl ? (
                  <Button type="button" variant="ghost" size="sm" onClick={() => setAvatarUrl("")}>
                    清除
                  </Button>
                ) : null}
              </div>
            </Field>
            <Field>
              <FieldLabel>首页头图 / 一言背景图</FieldLabel>
              <div className="flex items-center gap-3">
                {heroImageUrl ? (
                  <img
                    src={heroImageUrl}
                    alt="首页头图"
                    className="h-12 w-20 rounded-lg border border-border object-cover"
                  />
                ) : (
                  <span className="grid h-12 w-20 place-items-center rounded-lg bg-muted text-xs text-muted-foreground">
                    无
                  </span>
                )}
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setHeroPickerOpen(true)}
                >
                  <ImagePlusIcon data-icon="inline-start" />
                  选择图片
                </Button>
                {heroImageUrl ? (
                  <Button type="button" variant="ghost" size="sm" onClick={() => setHeroImageUrl("")}>
                    清除
                  </Button>
                ) : null}
              </div>
            </Field>
          </div>
        </FieldGroup>
        <Separator className="my-4" />
        <div className="flex justify-end">
          <Button disabled={savingKey === "site"} onClick={() => void saveSite()}>
            {savingKey === "site" ? (
              <Spinner data-icon="inline-start" />
            ) : (
              <SaveIcon data-icon="inline-start" />
            )}
            保存站点设置
          </Button>
        </div>
      </section>

      <section className="admin-glass-card rounded-2xl p-4 sm:p-5">
        <div className="mb-4 flex items-center gap-2">
          <span className="admin-quick-icon grid size-8 place-items-center rounded-lg [&_svg]:size-4">
            <ExternalLinkIcon />
          </span>
          <div>
            <h2 className="text-[15px] font-semibold tracking-tight">社交链接</h2>
            <p className="text-xs text-muted-foreground">显示在前台页脚与关于菜单中，留空表示隐藏。</p>
          </div>
        </div>
        <FieldGroup>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field>
              <FieldLabel htmlFor="social-github">GitHub 地址</FieldLabel>
              <Input
                id="social-github"
                value={githubUrl}
                onChange={(event) => setGithubUrl(event.target.value)}
                placeholder="https://github.com/username"
              />
            </Field>
            <Field>
              <FieldLabel htmlFor="social-weibo">微博地址</FieldLabel>
              <Input
                id="social-weibo"
                value={weiboUrl}
                onChange={(event) => setWeiboUrl(event.target.value)}
                placeholder="https://weibo.com/…"
              />
            </Field>
            <Field>
              <FieldLabel htmlFor="social-x">X（Twitter）地址</FieldLabel>
              <Input
                id="social-x"
                value={xUrl}
                onChange={(event) => setXUrl(event.target.value)}
                placeholder="https://x.com/username"
              />
            </Field>
            <Field>
              <FieldLabel htmlFor="social-bilibili">哔哩哔哩地址</FieldLabel>
              <Input
                id="social-bilibili"
                value={bilibiliUrl}
                onChange={(event) => setBilibiliUrl(event.target.value)}
                placeholder="https://space.bilibili.com/…"
              />
            </Field>
          </div>
          <Field>
            <FieldLabel htmlFor="social-email">联系邮箱</FieldLabel>
            <Input
              id="social-email"
              type="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              placeholder="hello@example.com"
            />
          </Field>
        </FieldGroup>
        <Separator className="my-4" />
        <div className="flex justify-end">
          <Button disabled={savingKey === "social"} onClick={() => void saveSocial()}>
            {savingKey === "social" ? (
              <Spinner data-icon="inline-start" />
            ) : (
              <SaveIcon data-icon="inline-start" />
            )}
            保存社交链接
          </Button>
        </div>
      </section>

      <section className="admin-glass-card rounded-2xl p-4 sm:p-5">
        <div className="mb-4 flex items-center gap-2">
          <span className="admin-quick-icon grid size-8 place-items-center rounded-lg [&_svg]:size-4">
            <BellRingIcon />
          </span>
          <div>
            <h2 className="text-[15px] font-semibold tracking-tight">新评论通知</h2>
            <p className="text-xs text-muted-foreground">
              有新评论或留言时，通过 Webhook 或邮件提醒你。
            </p>
          </div>
        </div>
        <FieldGroup>
          <Field orientation="horizontal">
            <Switch
              id="notify-webhook-enabled"
              checked={webhookEnabled}
              onCheckedChange={(checked) => setWebhookEnabled(Boolean(checked))}
            />
            <FieldLabel htmlFor="notify-webhook-enabled">启用 Webhook</FieldLabel>
          </Field>
          <Field>
            <FieldLabel htmlFor="notify-webhook-url">Webhook 地址</FieldLabel>
            <Input
              id="notify-webhook-url"
              value={webhookUrl}
              onChange={(event) => setWebhookUrl(event.target.value)}
              placeholder="https://example.com/webhook"
              disabled={!webhookEnabled}
            />
            <FieldDescription>
              以 POST JSON 发送 event、title、content、author、url、created_at 字段。
            </FieldDescription>
          </Field>
          <Field orientation="horizontal">
            <Switch
              id="notify-email-enabled"
              checked={emailNotifyEnabled}
              onCheckedChange={(checked) => setEmailNotifyEnabled(Boolean(checked))}
            />
            <FieldLabel htmlFor="notify-email-enabled">启用邮件通知</FieldLabel>
          </Field>
          <Field>
            <FieldLabel htmlFor="notify-email-to">接收邮箱</FieldLabel>
            <Input
              id="notify-email-to"
              type="email"
              value={emailTo}
              onChange={(event) => setEmailTo(event.target.value)}
              placeholder="you@example.com"
              disabled={!emailNotifyEnabled}
            />
            <FieldDescription>
              发信 SMTP 服务器通过后端环境变量配置：SMTP_HOST、SMTP_PORT、SMTP_USERNAME、
              SMTP_PASSWORD、SMTP_FROM（可选 SMTP_TLS / SMTP_SSL）。
            </FieldDescription>
          </Field>
        </FieldGroup>
        <Separator className="my-4" />
        <div className="flex justify-end">
          <Button disabled={savingKey === "notify"} onClick={() => void saveNotify()}>
            {savingKey === "notify" ? (
              <Spinner data-icon="inline-start" />
            ) : (
              <SaveIcon data-icon="inline-start" />
            )}
            保存通知设置
          </Button>
        </div>
      </section>

      <section className="admin-glass-card rounded-2xl p-4 sm:p-5">
        <div className="mb-4 flex items-center gap-2">
          <span className="admin-quick-icon grid size-8 place-items-center rounded-lg [&_svg]:size-4">
            <DownloadIcon />
          </span>
          <div>
            <h2 className="text-[15px] font-semibold tracking-tight">数据备份</h2>
            <p className="text-xs text-muted-foreground">
              导出全部内容，用于本地备份或迁移；图片文件请另行备份上传目录。
            </p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            variant="outline"
            disabled={exporting !== null}
            onClick={() =>
              void downloadBackup(
                "/api/v1/backup/export.json",
                "blog-wwyy-backup.json"
              )
            }
          >
            {exporting === "/api/v1/backup/export.json" ? (
              <Spinner data-icon="inline-start" />
            ) : (
              <DownloadIcon data-icon="inline-start" />
            )}
            导出 JSON 备份
          </Button>
          <Button
            type="button"
            variant="outline"
            disabled={exporting !== null}
            onClick={() =>
              void downloadBackup(
                "/api/v1/backup/markdown.zip",
                "blog-wwyy-markdown.zip"
              )
            }
          >
            {exporting === "/api/v1/backup/markdown.zip" ? (
              <Spinner data-icon="inline-start" />
            ) : (
              <DownloadIcon data-icon="inline-start" />
            )}
            导出 Markdown 压缩包
          </Button>
        </div>
      </section>

      <MediaPickerDialog
        open={avatarPickerOpen}
        onOpenChange={setAvatarPickerOpen}
        title="选择站点头像"
        onSelect={(media) => setAvatarUrl(media.url)}
      />
      <MediaPickerDialog
        open={heroPickerOpen}
        onOpenChange={setHeroPickerOpen}
        title="选择首页头图"
        onSelect={(media) => setHeroImageUrl(media.url)}
      />
    </>
  );
}

export function AdminAppearanceView() {
  const router = useRouter();
  const settingsQuery = useAdminSettings();
  const updateSetting = useUpdateSetting();
  const activeTheme = settingsQuery.data
    ? themeCatalogItem(settingsQuery.data.appearance.theme).id
    : DEFAULT_THEME_ID;

  async function selectTheme(themeId: string) {
    try {
      await updateSetting.mutateAsync({ key: "appearance", value: { theme: themeId } });
      toast.add({
        title: "前台主题已切换",
        description: `当前主题：${themeCatalogItem(themeId).name}`,
        type: "success",
      });
      router.refresh();
    } catch (error) {
      toast.add({ title: "切换失败", description: (error as Error).message, type: "error" });
    }
  }

  return (
    <>
      <AdminPageActions>
        <Button
          variant="outline"
          render={<Link href="/" target="_blank" rel="noreferrer" />}
          nativeButton={false}
        >
          <ExternalLinkIcon data-icon="inline-start" />
          查看前台
        </Button>
      </AdminPageActions>

      {settingsQuery.isError ? (
        <Alert variant="destructive">
          <AlertTitle>设置加载失败</AlertTitle>
          <AlertDescription>{(settingsQuery.error as Error).message}</AlertDescription>
        </Alert>
      ) : (
        <div className="grid gap-5 md:grid-cols-2">
          {THEME_CATALOG.map((theme) => {
            const active = theme.id === activeTheme;
            const pending =
              updateSetting.isPending && updateSetting.variables?.key === "appearance";
            return (
              <Card
                key={theme.id}
                className={cn(
                  "admin-glass-card overflow-hidden rounded-2xl border py-0 transition-shadow",
                  active ? "ring-2 ring-primary/50" : ""
                )}
              >
                <div
                  className="relative flex h-40 items-end justify-between p-4"
                  style={{ background: theme.previewGradient }}
                >
                  <div className="flex items-center gap-2 rounded-full bg-black/25 px-3 py-1 text-xs font-medium text-white backdrop-blur">
                    <PaletteIcon className="size-3.5" />
                    {theme.defaultMode === "dark" ? "深色默认" : "浅色默认"}
                  </div>
                  {active ? (
                    <Badge className="rounded-full bg-white text-primary hover:bg-white">
                      <CheckIcon data-icon="inline-start" />
                      当前使用
                    </Badge>
                  ) : null}
                </div>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2 text-lg">
                    {theme.name}
                    <span className="text-xs font-normal text-muted-foreground">
                      {theme.tagline}
                    </span>
                  </CardTitle>
                  <CardDescription>{theme.description}</CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="flex flex-wrap gap-1.5">
                    {theme.features.map((feature) => (
                      <Badge key={feature} variant="secondary" className="font-normal">
                        {feature}
                      </Badge>
                    ))}
                  </div>
                </CardContent>
                <CardFooter className="justify-between gap-2 border-t border-border bg-muted/20 px-4 py-3">
                  <span className="font-mono text-xs text-muted-foreground">
                    appearance.theme = &quot;{theme.id}&quot;
                  </span>
                  <div className="flex items-center gap-2">
                    {active ? null : (
                      <Button
                        size="sm"
                        disabled={pending || settingsQuery.isPending}
                        onClick={() => void selectTheme(theme.id)}
                      >
                        {pending ? <Spinner data-icon="inline-start" /> : null}
                        切换到此主题
                      </Button>
                    )}
                    <Button
                      variant="outline"
                      size="sm"
                      render={<Link href="/" target="_blank" rel="noreferrer" />}
                      nativeButton={false}
                    >
                      预览
                    </Button>
                  </div>
                </CardFooter>
              </Card>
            );
          })}
        </div>
      )}
    </>
  );
}

export function AdminProfileView({ user }: { user: CurrentUser }) {
  const router = useRouter();
  const updateProfile = useUpdateProfile();
  const changePassword = useChangePassword();

  const [displayName, setDisplayName] = useState(user.display_name);
  const [email, setEmail] = useState(user.email ?? "");
  const [bio, setBio] = useState(user.bio ?? "");

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [passwordError, setPasswordError] = useState<string | null>(null);

  async function handleProfile(event: React.FormEvent) {
    event.preventDefault();
    if (!displayName.trim()) {
      toast.add({ title: "显示名称不能为空", type: "error" });
      return;
    }
    try {
      await updateProfile.mutateAsync({
        display_name: displayName.trim(),
        email: email.trim() || null,
        bio: bio.trim() || null,
      });
      toast.add({ title: "个人资料已保存", type: "success" });
      router.refresh();
    } catch (error) {
      toast.add({ title: "保存失败", description: (error as Error).message, type: "error" });
    }
  }

  async function handlePassword(event: React.FormEvent) {
    event.preventDefault();
    setPasswordError(null);
    if (!currentPassword) return setPasswordError("请输入当前密码");
    if (newPassword.length < 4 || newPassword.length > 20) {
      return setPasswordError("新密码长度需要在 4–20 位之间");
    }
    if (newPassword !== confirmPassword) return setPasswordError("两次输入的新密码不一致");
    try {
      await changePassword.mutateAsync({
        current_password: currentPassword,
        new_password: newPassword,
      });
      toast.add({ title: "密码已修改", type: "success" });
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
    } catch (error) {
      setPasswordError((error as Error).message);
    }
  }

  return (
    <>
      <section className="admin-glass-card rounded-2xl p-4 sm:p-5">
        <div className="mb-4 flex items-center gap-2">
          <span className="admin-quick-icon grid size-8 place-items-center rounded-lg [&_svg]:size-4">
            <UserRoundIcon />
          </span>
          <div>
            <h2 className="text-[15px] font-semibold tracking-tight">基本资料</h2>
            <p className="text-xs text-muted-foreground">
              登录用户名 @{user.username} 不可修改。
            </p>
          </div>
        </div>
        <form onSubmit={handleProfile}>
          <FieldGroup>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field>
                <FieldLabel htmlFor="profile-display-name">显示名称</FieldLabel>
                <Input
                  id="profile-display-name"
                  value={displayName}
                  onChange={(event) => setDisplayName(event.target.value)}
                  maxLength={100}
                  required
                />
              </Field>
              <Field>
                <FieldLabel htmlFor="profile-email">邮箱</FieldLabel>
                <Input
                  id="profile-email"
                  type="email"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  maxLength={255}
                />
              </Field>
            </div>
            <Field>
              <FieldLabel htmlFor="profile-bio">简介</FieldLabel>
              <Textarea
                id="profile-bio"
                value={bio}
                onChange={(event) => setBio(event.target.value)}
                rows={3}
                placeholder="一句话介绍自己"
                maxLength={2000}
              />
            </Field>
          </FieldGroup>
          <Separator className="my-4" />
          <div className="flex justify-end">
            <Button type="submit" disabled={updateProfile.isPending}>
              {updateProfile.isPending ? (
                <Spinner data-icon="inline-start" />
              ) : (
                <SaveIcon data-icon="inline-start" />
              )}
              保存资料
            </Button>
          </div>
        </form>
      </section>

      <section className="admin-glass-card rounded-2xl p-4 sm:p-5">
        <div className="mb-4 flex items-center gap-2">
          <span className="admin-quick-icon grid size-8 place-items-center rounded-lg [&_svg]:size-4">
            <KeyRoundIcon />
          </span>
          <div>
            <h2 className="text-[15px] font-semibold tracking-tight">修改密码</h2>
            <p className="text-xs text-muted-foreground">
              修改后当前会话保持有效，新登录需要使用新密码。
            </p>
          </div>
        </div>
        <form onSubmit={handlePassword}>
          <FieldGroup>
            <Field>
              <FieldLabel htmlFor="profile-current-password">当前密码</FieldLabel>
              <Input
                id="profile-current-password"
                type="password"
                value={currentPassword}
                onChange={(event) => setCurrentPassword(event.target.value)}
                autoComplete="current-password"
              />
            </Field>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field>
                <FieldLabel htmlFor="profile-new-password">新密码</FieldLabel>
                <Input
                  id="profile-new-password"
                  type="password"
                  value={newPassword}
                  onChange={(event) => setNewPassword(event.target.value)}
                  autoComplete="new-password"
                  aria-invalid={Boolean(passwordError) || undefined}
                />
                <FieldDescription>4–20 位</FieldDescription>
              </Field>
              <Field data-invalid={Boolean(passwordError) || undefined}>
                <FieldLabel htmlFor="profile-confirm-password">确认新密码</FieldLabel>
                <Input
                  id="profile-confirm-password"
                  type="password"
                  value={confirmPassword}
                  onChange={(event) => setConfirmPassword(event.target.value)}
                  autoComplete="new-password"
                  aria-invalid={Boolean(passwordError) || undefined}
                />
              </Field>
            </div>
            {passwordError ? (
              <Alert variant="destructive">
                <AlertTitle>无法修改密码</AlertTitle>
                <AlertDescription>{passwordError}</AlertDescription>
              </Alert>
            ) : null}
          </FieldGroup>
          <Separator className="my-4" />
          <div className="flex justify-end">
            <Button type="submit" disabled={changePassword.isPending}>
              {changePassword.isPending ? <Spinner data-icon="inline-start" /> : null}
              修改密码
            </Button>
          </div>
        </form>
      </section>
    </>
  );
}

export { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle };
