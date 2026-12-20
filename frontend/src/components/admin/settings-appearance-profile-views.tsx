"use client";

/* eslint-disable @next/next/no-img-element */

import {
  CheckIcon,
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
import { AdminPageHeader } from "@/components/admin/page-header";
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
  const [avatarUrl, setAvatarUrl] = useState("");
  const [heroImageUrl, setHeroImageUrl] = useState("");
  const [featuredSlug, setFeaturedSlug] = useState("none");
  const [avatarPickerOpen, setAvatarPickerOpen] = useState(false);
  const [heroPickerOpen, setHeroPickerOpen] = useState(false);

  const [githubUrl, setGithubUrl] = useState("");
  const [weiboUrl, setWeiboUrl] = useState("");
  const [email, setEmail] = useState("");

  useEffect(() => {
    const data = settingsQuery.data;
    if (!data || initialized.current) return;
    initialized.current = true;
    setTitle(data.site.title ?? "");
    setSubtitle(data.site.subtitle ?? "");
    setDescription(data.site.description ?? "");
    setKeywords(data.site.keywords ?? "");
    setFooterText(data.site.footer_text ?? "");
    setAvatarUrl(data.site.avatar_url ?? "");
    setHeroImageUrl(data.site.hero_image_url ?? "");
    setFeaturedSlug(data.site.featured_post_slug ?? "none");
    setGithubUrl(data.social.github_url ?? "");
    setWeiboUrl(data.social.weibo_url ?? "");
    setEmail(data.social.email ?? "");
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
        },
      });
      toast.add({ title: "社交链接已保存", type: "success" });
    } catch (error) {
      toast.add({ title: "保存失败", description: (error as Error).message, type: "error" });
    }
  }

  if (settingsQuery.isPending) {
    return (
      <>
        <AdminPageHeader title="站点设置" />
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
        <AdminPageHeader title="站点设置" />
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
      <AdminPageHeader
        title="站点设置"
        description="配置站点名称、SEO、首页推荐与社交链接，前台两套主题共用这些信息。"
      />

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
      <AdminPageHeader
        title="外观主题"
        description="选择前台公开站点使用的主题。后台控制台始终使用独立的 Ocean 主题，不受影响。"
      >
        <Button
          variant="outline"
          render={<Link href="/" target="_blank" rel="noreferrer" />}
          nativeButton={false}
        >
          <ExternalLinkIcon data-icon="inline-start" />
          查看前台
        </Button>
      </AdminPageHeader>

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
      <AdminPageHeader
        title="个人资料"
        description="管理作者显示名、简介与登录密码。显示名会作为文章作者名与评论中的博主名称。"
      />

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
