"use client";

/* eslint-disable @next/next/no-img-element */

import {
  BellRingIcon,
  CheckIcon,
  ExternalLinkIcon,
  ImagePlusIcon,
  KeyRoundIcon,
  PaletteIcon,
  PlusIcon,
  SaveIcon,
  SettingsIcon,
  Trash2Icon,
  UserRoundIcon,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";

import { MediaPickerDialog } from "@/components/admin/media-picker-dialog";
import { SeoSubmitCard } from "@/components/admin/seo-submit-card";
import { SessionsCard } from "@/components/admin/sessions-card";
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
  const [commentRateLimit, setCommentRateLimit] = useState("20");
  const [commentMaxLinks, setCommentMaxLinks] = useState("2");
  const [commentBlockedKeywords, setCommentBlockedKeywords] = useState("");
  const [subscriptionEnabled, setSubscriptionEnabled] = useState(false);
  const [customCss, setCustomCss] = useState("");
  const [customHeadHtml, setCustomHeadHtml] = useState("");
  const [navLinks, setNavLinks] = useState<
    Array<{ label: string; href: string; new_tab: boolean }>
  >([]);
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
    setCommentRateLimit(String(data.site.comment_rate_limit_seconds ?? 20));
    setCommentMaxLinks(String(data.site.comment_max_links ?? 2));
    setCommentBlockedKeywords((data.site.comment_blocked_keywords ?? []).join("\n"));
    setSubscriptionEnabled(data.site.subscription_enabled ?? false);
    setCustomCss(data.site.custom_css ?? "");
    setCustomHeadHtml(data.site.custom_head_html ?? "");
    setNavLinks(
      (data.site.nav_links ?? []).map((link) => ({
        label: link.label,
        href: link.href,
        new_tab: link.new_tab,
      }))
    );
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

      <SeoSubmitCard />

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

const THEME_TOKEN_FIELDS: Record<
  "flavor" | "harmony",
  Array<{ key: string; label: string }>
> = {
  flavor: [
    { key: "--bg", label: "背景色" },
    { key: "--surface", label: "卡片背景" },
    { key: "--surface-2", label: "次级背景" },
    { key: "--text-1", label: "主文字" },
    { key: "--text-2", label: "正文文字" },
    { key: "--accent", label: "强调色" },
    { key: "--tag-tint", label: "标签色" },
  ],
  harmony: [
    { key: "--bg", label: "背景色" },
    { key: "--surface", label: "卡片背景" },
    { key: "--text-1", label: "主文字" },
    { key: "--text-2", label: "正文文字" },
    { key: "--primary", label: "主色" },
    { key: "--primary-strong", label: "主色悬停" },
    { key: "--accent-warm", label: "暖色强调" },
    { key: "--border", label: "边框色" },
  ],
};

export function AdminAppearanceView() {
  const router = useRouter();
  const settingsQuery = useAdminSettings();
  const updateSetting = useUpdateSetting();
  const activeTheme = settingsQuery.data
    ? themeCatalogItem(settingsQuery.data.appearance.theme).id
    : DEFAULT_THEME_ID;
  const tokenInitialized = useRef(false);
  const [tokenDrafts, setTokenDrafts] = useState<
    Record<string, Record<string, string>>
  >({});

  useEffect(() => {
    const data = settingsQuery.data;
    if (!data || tokenInitialized.current) return;
    tokenInitialized.current = true;
    const drafts: Record<string, Record<string, string>> = {};
    for (const theme of THEME_CATALOG) {
      drafts[theme.id] = {};
      for (const field of THEME_TOKEN_FIELDS[theme.id]) {
        drafts[theme.id][field.key] =
          data.appearance.tokens?.[theme.id]?.[field.key] ?? "";
      }
    }
    setTokenDrafts(drafts);
  }, [settingsQuery.data]);

  async function selectTheme(themeId: string) {
    try {
      await updateSetting.mutateAsync({
        key: "appearance",
        value: {
          theme: themeId,
          tokens: settingsQuery.data?.appearance.tokens ?? {},
        },
      });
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

  async function saveTokenOverrides() {
    const tokens: Record<string, Record<string, string>> = {};
    for (const theme of THEME_CATALOG) {
      const values: Record<string, string> = {};
      for (const field of THEME_TOKEN_FIELDS[theme.id]) {
        const value = (tokenDrafts[theme.id]?.[field.key] ?? "").trim();
        if (value) values[field.key] = value;
      }
      if (Object.keys(values).length > 0) tokens[theme.id] = values;
    }
    try {
      await updateSetting.mutateAsync({
        key: "appearance",
        value: { theme: activeTheme, tokens },
      });
      toast.add({ title: "主题变量已保存", type: "success" });
      router.refresh();
    } catch (error) {
      toast.add({ title: "保存失败", description: (error as Error).message, type: "error" });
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

      {!settingsQuery.isError ? (
        <section className="admin-glass-card rounded-2xl p-4 sm:p-5">
          <div className="mb-4 flex items-center gap-2">
            <span className="admin-quick-icon grid size-8 place-items-center rounded-lg [&_svg]:size-4">
              <PaletteIcon />
            </span>
            <div>
              <h2 className="text-[15px] font-semibold tracking-tight">主题变量覆盖</h2>
              <p className="text-xs text-muted-foreground">
                覆盖两套前台主题的 CSS 变量（颜色等），留空使用主题默认值。
              </p>
            </div>
          </div>
          <div className="flex flex-col gap-5">
            {THEME_CATALOG.map((theme) => (
              <div key={theme.id} className="flex flex-col gap-3">
                <h3 className="text-sm font-semibold">{theme.name}</h3>
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {THEME_TOKEN_FIELDS[theme.id].map((field) => (
                    <Field key={field.key}>
                      <FieldLabel htmlFor={`token-${theme.id}-${field.key}`}>
                        {field.label}
                        <span className="font-mono text-[10px] text-muted-foreground">
                          {field.key}
                        </span>
                      </FieldLabel>
                      <Input
                        id={`token-${theme.id}-${field.key}`}
                        value={tokenDrafts[theme.id]?.[field.key] ?? ""}
                        placeholder="默认"
                        onChange={(event) => {
                          const value = event.target.value;
                          setTokenDrafts((current) => ({
                            ...current,
                            [theme.id]: {
                              ...(current[theme.id] ?? {}),
                              [field.key]: value,
                            },
                          }));
                        }}
                      />
                    </Field>
                  ))}
                </div>
              </div>
            ))}
          </div>
          <div className="mt-4 flex justify-end">
            <Button
              type="button"
              disabled={updateSetting.isPending}
              onClick={() => void saveTokenOverrides()}
            >
              {updateSetting.isPending ? (
                <Spinner data-icon="inline-start" />
              ) : (
                <SaveIcon data-icon="inline-start" />
              )}
              保存主题变量
            </Button>
          </div>
        </section>
      ) : null}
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

      <SessionsCard />
    </>
  );
}

export { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle };
