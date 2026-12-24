"use client";

/* eslint-disable @next/next/no-img-element */

import {
  BellRingIcon,
  ExternalLinkIcon,
  ImagePlusIcon,
  PlusIcon,
  SettingsIcon,
  Trash2Icon,
} from "lucide-react";
import { useState } from "react";

import { MediaPickerDialog } from "@/components/admin/media-picker-dialog";
import { SeoSubmitCard } from "@/components/admin/seo-submit-card";
import {
  SaveSettingButton,
  SettingsSectionHeading,
} from "@/components/admin/settings-section";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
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
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { useAdminPosts } from "@/hooks/use-posts";
import {
  useAdminSettings,
  useSettingSaver,
  type NotificationSettings,
  type SiteConfig,
  type SocialLinks,
} from "@/hooks/use-settings";

function SiteSettingsSection({ site }: { site: SiteConfig }) {
  const { save, pending } = useSettingSaver("site");
  const postsQuery = useAdminPosts({ page: 1, pageSize: 50 });

  const [title, setTitle] = useState(site.title ?? "");
  const [subtitle, setSubtitle] = useState(site.subtitle ?? "");
  const [description, setDescription] = useState(site.description ?? "");
  const [keywords, setKeywords] = useState(site.keywords ?? "");
  const [footerText, setFooterText] = useState(site.footer_text ?? "");
  const [siteUrl, setSiteUrl] = useState(site.site_url ?? "");
  const [siteStartedAt, setSiteStartedAt] = useState(site.site_started_at ?? "");
  const [icpNumber, setIcpNumber] = useState(site.icp_number ?? "");
  const [commentsEnabled, setCommentsEnabled] = useState(site.comments_enabled ?? true);
  const [commentRateLimit, setCommentRateLimit] = useState(
    String(site.comment_rate_limit_seconds ?? 20)
  );
  const [commentMaxLinks, setCommentMaxLinks] = useState(
    String(site.comment_max_links ?? 2)
  );
  const [commentBlockedKeywords, setCommentBlockedKeywords] = useState(
    (site.comment_blocked_keywords ?? []).join("\n")
  );
  const [subscriptionEnabled, setSubscriptionEnabled] = useState(
    site.subscription_enabled ?? false
  );
  const [customCss, setCustomCss] = useState(site.custom_css ?? "");
  const [customHeadHtml, setCustomHeadHtml] = useState(site.custom_head_html ?? "");
  const [navLinks, setNavLinks] = useState<
    Array<{ label: string; href: string; new_tab: boolean }>
  >(
    (site.nav_links ?? []).map((link) => ({
      label: link.label,
      href: link.href,
      new_tab: link.new_tab,
    }))
  );
  const [analyticsScript, setAnalyticsScript] = useState(site.analytics_script ?? "");
  const [avatarUrl, setAvatarUrl] = useState(site.avatar_url ?? "");
  const [heroImageUrl, setHeroImageUrl] = useState(site.hero_image_url ?? "");
  const [featuredSlug, setFeaturedSlug] = useState(site.featured_post_slug ?? "none");
  const [avatarPickerOpen, setAvatarPickerOpen] = useState(false);
  const [heroPickerOpen, setHeroPickerOpen] = useState(false);

  const posts = postsQuery.data?.items ?? [];

  async function saveSite() {
    await save(
      {
        title: title.trim(),
        subtitle: subtitle.trim(),
        description: description.trim(),
        keywords: keywords.trim(),
        footer_text: footerText.trim(),
        site_url: siteUrl.trim() || null,
        site_started_at: siteStartedAt.trim() || null,
        icp_number: icpNumber.trim() || null,
        comments_enabled: commentsEnabled,
        comment_rate_limit_seconds: Math.max(
          0,
          Number.parseInt(commentRateLimit || "0", 10) || 0
        ),
        comment_max_links: Math.max(
          0,
          Number.parseInt(commentMaxLinks || "0", 10) || 0
        ),
        comment_blocked_keywords: commentBlockedKeywords
          .split(/[\n,，]+/)
          .map((keyword) => keyword.trim())
          .filter(Boolean),
        subscription_enabled: subscriptionEnabled,
        custom_css: customCss.trim() || null,
        custom_head_html: customHeadHtml.trim() || null,
        nav_links: navLinks
          .map((link) => ({
            label: link.label.trim(),
            href: link.href.trim(),
            new_tab: link.new_tab,
          }))
          .filter((link) => link.label && link.href),
        analytics_script: analyticsScript.trim() || null,
        avatar_url: avatarUrl.trim() || null,
        hero_image_url: heroImageUrl.trim() || null,
        featured_post_slug: featuredSlug === "none" ? null : featuredSlug,
      },
      "站点设置已保存"
    );
  }

  return (
    <section className="admin-glass-card rounded-2xl p-4 sm:p-5">
      <SettingsSectionHeading
        icon={<SettingsIcon />}
        title="站点信息"
        description="展示在页头、页脚与 SEO 元信息中。"
      />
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
        <div className="grid gap-4 sm:grid-cols-2">
          <Field>
            <FieldLabel htmlFor="comment-rate-limit">评论间隔（秒）</FieldLabel>
            <Input
              id="comment-rate-limit"
              type="number"
              min={0}
              value={commentRateLimit}
              onChange={(event) => setCommentRateLimit(event.target.value)}
            />
            <FieldDescription>同一访客两次评论的最短间隔，0 表示不限制。</FieldDescription>
          </Field>
          <Field>
            <FieldLabel htmlFor="comment-max-links">评论最多链接数</FieldLabel>
            <Input
              id="comment-max-links"
              type="number"
              min={0}
              value={commentMaxLinks}
              onChange={(event) => setCommentMaxLinks(event.target.value)}
            />
            <FieldDescription>超过数量的评论会被直接拒绝。</FieldDescription>
          </Field>
        </div>
        <Field>
          <FieldLabel htmlFor="comment-blocked-keywords">评论屏蔽关键词</FieldLabel>
          <Textarea
            id="comment-blocked-keywords"
            value={commentBlockedKeywords}
            onChange={(event) => setCommentBlockedKeywords(event.target.value)}
            rows={3}
            placeholder="每行一个关键词，也可用逗号分隔"
          />
          <FieldDescription>评论昵称、内容或网址包含任一关键词时拒绝提交。</FieldDescription>
        </Field>
        <Field orientation="horizontal" className="items-center">
          <Switch
            id="site-subscription-enabled"
            checked={subscriptionEnabled}
            onCheckedChange={(checked) => setSubscriptionEnabled(Boolean(checked))}
          />
          <FieldLabel htmlFor="site-subscription-enabled">
            启用邮件订阅（需在后端环境变量配置 SMTP）
          </FieldLabel>
        </Field>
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
        <Field>
          <FieldLabel>自定义导航链接</FieldLabel>
          <div className="flex flex-col gap-2">
            {navLinks.map((link, index) => (
              <div
                key={index}
                className="grid gap-2 sm:grid-cols-[1fr_1.3fr_auto_auto] sm:items-center"
              >
                <Input
                  placeholder="名称"
                  value={link.label}
                  maxLength={50}
                  onChange={(event) =>
                    setNavLinks((current) =>
                      current.map((item, itemIndex) =>
                        itemIndex === index
                          ? { ...item, label: event.target.value }
                          : item
                      )
                    )
                  }
                />
                <Input
                  placeholder="/page/links 或 https://example.com"
                  value={link.href}
                  maxLength={500}
                  onChange={(event) =>
                    setNavLinks((current) =>
                      current.map((item, itemIndex) =>
                        itemIndex === index
                          ? { ...item, href: event.target.value }
                          : item
                      )
                    )
                  }
                />
                <label className="flex cursor-pointer items-center gap-2 text-xs text-muted-foreground">
                  <Switch
                    checked={link.new_tab}
                    onCheckedChange={(checked) =>
                      setNavLinks((current) =>
                        current.map((item, itemIndex) =>
                          itemIndex === index
                            ? { ...item, new_tab: Boolean(checked) }
                            : item
                        )
                      )
                    }
                  />
                  新窗口
                </label>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  className="text-destructive hover:text-destructive"
                  aria-label="删除导航链接"
                  onClick={() =>
                    setNavLinks((current) =>
                      current.filter((_, itemIndex) => itemIndex !== index)
                    )
                  }
                >
                  <Trash2Icon data-icon="inline-start" />
                </Button>
              </div>
            ))}
            <div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() =>
                  setNavLinks((current) => [
                    ...current,
                    { label: "", href: "", new_tab: false },
                  ])
                }
              >
                <PlusIcon data-icon="inline-start" />
                添加链接
              </Button>
            </div>
            <FieldDescription>
              链接会追加到前台主题的主导航中，最多 20 个。
            </FieldDescription>
          </div>
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field>
            <FieldLabel htmlFor="site-custom-css">自定义 CSS</FieldLabel>
            <Textarea
              id="site-custom-css"
              value={customCss}
              onChange={(event) => setCustomCss(event.target.value)}
              rows={3}
              placeholder=".theme-flavor { ... }"
              className="font-mono text-xs"
            />
          </Field>
          <Field>
            <FieldLabel htmlFor="site-custom-head">自定义 Head HTML</FieldLabel>
            <Textarea
              id="site-custom-head"
              value={customHeadHtml}
              onChange={(event) => setCustomHeadHtml(event.target.value)}
              rows={3}
              placeholder={'<meta name="…" content="…">'}
              className="font-mono text-xs"
            />
          </Field>
        </div>
        <FieldDescription>
          自定义 CSS 与 Head HTML 会注入到前台所有公开页面，请只粘贴信任的内容。
        </FieldDescription>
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
        <SaveSettingButton
          pending={pending}
          label="保存站点设置"
          onClick={() => void saveSite()}
        />
      </div>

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
    </section>
  );
}

function SocialLinksSection({ social }: { social: SocialLinks }) {
  const { save, pending } = useSettingSaver("social");
  const [githubUrl, setGithubUrl] = useState(social.github_url ?? "");
  const [weiboUrl, setWeiboUrl] = useState(social.weibo_url ?? "");
  const [email, setEmail] = useState(social.email ?? "");
  const [xUrl, setXUrl] = useState(social.x_url ?? "");
  const [bilibiliUrl, setBilibiliUrl] = useState(social.bilibili_url ?? "");

  async function saveSocial() {
    await save(
      {
        github_url: githubUrl.trim() || null,
        weibo_url: weiboUrl.trim() || null,
        email: email.trim() || null,
        x_url: xUrl.trim() || null,
        bilibili_url: bilibiliUrl.trim() || null,
      },
      "社交链接已保存"
    );
  }

  return (
    <section className="admin-glass-card rounded-2xl p-4 sm:p-5">
      <SettingsSectionHeading
        icon={<ExternalLinkIcon />}
        title="社交链接"
        description="显示在前台页脚与关于菜单中，留空表示隐藏。"
      />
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
        <SaveSettingButton
          pending={pending}
          label="保存社交链接"
          onClick={() => void saveSocial()}
        />
      </div>
    </section>
  );
}

function NotificationSettingsSection({
  notifications,
}: {
  notifications: NotificationSettings;
}) {
  const { save, pending } = useSettingSaver("notify");
  const [webhookEnabled, setWebhookEnabled] = useState(
    notifications.webhook_enabled ?? false
  );
  const [webhookUrl, setWebhookUrl] = useState(notifications.webhook_url ?? "");
  const [emailNotifyEnabled, setEmailNotifyEnabled] = useState(
    notifications.email_enabled ?? false
  );
  const [emailTo, setEmailTo] = useState(notifications.email_to ?? "");

  async function saveNotify() {
    await save(
      {
        webhook_enabled: webhookEnabled,
        webhook_url: webhookUrl.trim() || null,
        email_enabled: emailNotifyEnabled,
        email_to: emailTo.trim() || null,
      },
      "通知设置已保存"
    );
  }

  return (
    <section className="admin-glass-card rounded-2xl p-4 sm:p-5">
      <SettingsSectionHeading
        icon={<BellRingIcon />}
        title="新评论通知"
        description="有新评论或留言时，通过 Webhook 或邮件提醒你。"
      />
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
        <SaveSettingButton
          pending={pending}
          label="保存通知设置"
          onClick={() => void saveNotify()}
        />
      </div>
    </section>
  );
}

export function AdminSettingsView() {
  const settingsQuery = useAdminSettings();

  if (settingsQuery.isPending) {
    return (
      <div className="flex flex-col gap-4">
        <Skeleton className="h-64 rounded-2xl" />
        <Skeleton className="h-48 rounded-2xl" />
      </div>
    );
  }

  if (settingsQuery.isError) {
    return (
      <Alert variant="destructive">
        <AlertTitle>设置加载失败</AlertTitle>
        <AlertDescription>{(settingsQuery.error as Error).message}</AlertDescription>
      </Alert>
    );
  }

  const data = settingsQuery.data;
  return (
    <>
      <SiteSettingsSection site={data.site} />
      <SocialLinksSection social={data.social} />
      <NotificationSettingsSection notifications={data.notifications} />
      <SeoSubmitCard />
    </>
  );
}
