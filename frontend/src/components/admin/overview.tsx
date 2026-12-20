"use client";

import {
  BellIcon,
  BookOpenIcon,
  EyeIcon,
  FileTextIcon,
  FilesIcon,
  FolderTreeIcon,
  ImageIcon,
  MessageSquareIcon,
  PlusIcon,
  SettingsIcon,
  TagsIcon,
  ZapIcon,
} from "lucide-react";
import Link from "next/link";

import { OverviewNotifications } from "@/components/admin/overview-notifications";
import { AdminPageHeader } from "@/components/admin/page-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import { Separator } from "@/components/ui/separator";
import { Skeleton } from "@/components/ui/skeleton";
import { useOverview } from "@/hooks/use-settings";
import { formatDateTime, formatNumber } from "@/lib/format";

const QUICK_LINKS = [
  {
    href: "/admin/categories",
    title: "分类",
    description: "维护分类树与排序",
    icon: FolderTreeIcon,
  },
  {
    href: "/admin/tags",
    title: "标签",
    description: "整理文章标签",
    icon: TagsIcon,
  },
  {
    href: "/admin/media",
    title: "媒体",
    description: "上传图片与封面",
    icon: ImageIcon,
  },
  {
    href: "/admin/settings",
    title: "站点设置",
    description: "站点名称、描述与 SEO",
    icon: SettingsIcon,
  },
];

export function AdminOverview() {
  const overviewQuery = useOverview();
  const data = overviewQuery.data;

  const stats = data
    ? [
        {
          label: "文章",
          value: data.posts_total,
          hint: `已发布 ${data.posts_published} · 草稿 ${data.posts_draft}`,
          icon: FileTextIcon,
          href: "/admin/posts",
        },
        {
          label: "待审评论",
          value: data.comments_pending,
          hint: `已通过 ${data.comments_approved}`,
          icon: MessageSquareIcon,
          href: "/admin/comments",
        },
        {
          label: "媒体",
          value: data.media,
          hint: "图片文件",
          icon: ImageIcon,
          href: "/admin/media",
        },
        {
          label: "总阅读",
          value: data.total_views,
          hint: "全部文章阅读数",
          icon: EyeIcon,
          href: "/admin/posts",
        },
        {
          label: "分类 / 标签",
          value: data.categories + data.tags,
          hint: `${data.categories} 个分类 · ${data.tags} 个标签`,
          icon: TagsIcon,
          href: "/admin/categories",
        },
        {
          label: "页面 / 闪念",
          value: data.pages + data.memos,
          hint: `${data.pages} 个页面 · ${data.memos} 条闪念`,
          icon: FilesIcon,
          href: "/admin/pages",
        },
      ]
    : [];

  return (
    <>
      <AdminPageHeader title="概览" description="管理文章与站点内容。" />

      <section className="admin-banner relative overflow-hidden rounded-2xl px-6 py-8 sm:px-10 sm:py-10">
        <div className="pointer-events-none absolute -top-20 -right-10 size-64 rounded-full bg-white/10" />
        <div className="pointer-events-none absolute -bottom-24 right-24 size-48 rounded-full bg-white/[0.07]" />
        <div className="pointer-events-none absolute top-8 right-44 size-24 rounded-full bg-white/[0.08]" />
        <div className="relative z-10 flex max-w-lg flex-col items-start gap-4">
          <h2 className="text-[28px] leading-tight font-semibold tracking-tight text-white sm:text-[36px]">
            今天写点什么？
          </h2>
          <p className="text-[15px] leading-relaxed text-white/85">
            写一篇新文章，发布前可以先存为草稿。
          </p>
          <Button
            size="lg"
            className="admin-banner-cta mt-1 h-10 rounded-full px-5"
            render={<Link href="/admin/posts/new" />}
            nativeButton={false}
          >
            <PlusIcon data-icon="inline-start" />
            新建文章
          </Button>
        </div>
      </section>

      {overviewQuery.isPending ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }).map((_, index) => (
            <Skeleton key={index} className="h-24 rounded-2xl" />
          ))}
        </div>
      ) : overviewQuery.isError ? (
        <p className="text-sm text-destructive">
          {(overviewQuery.error as Error).message}
        </p>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {stats.map(({ label, value, hint, icon: Icon, href }) => (
            <Link
              key={label}
              href={href}
              className="admin-glass-card flex items-center gap-4 rounded-2xl p-4 transition-transform hover:-translate-y-0.5"
            >
              <span className="admin-quick-icon flex size-11 shrink-0 items-center justify-center rounded-xl [&_svg]:size-5">
                <Icon />
              </span>
              <span className="flex min-w-0 flex-col">
                <span className="text-xs text-muted-foreground">{label}</span>
                <span className="text-2xl font-semibold tracking-tight text-foreground tabular-nums">
                  {label === "总阅读" ? formatNumber(value) : value}
                </span>
                <span className="truncate text-xs text-muted-foreground">{hint}</span>
              </span>
            </Link>
          ))}
        </div>
      )}

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1.55fr)_minmax(0,1fr)]">
        <section className="admin-glass-card rounded-2xl">
          <div className="flex items-center justify-between px-5 py-3.5">
            <h2 className="text-[15px] font-semibold tracking-tight">最近文章</h2>
            <Button
              variant="link"
              size="sm"
              className="h-auto px-0 text-primary"
              render={<Link href="/admin/posts" />}
              nativeButton={false}
            >
              全部文章
            </Button>
          </div>
          <Separator />
          {overviewQuery.isPending ? (
            <div className="flex flex-col gap-2 p-4">
              {Array.from({ length: 4 }).map((_, index) => (
                <Skeleton key={index} className="h-10 rounded-lg" />
              ))}
            </div>
          ) : data && data.recent_posts.length > 0 ? (
            <ul className="flex flex-col gap-0.5 p-2">
              {data.recent_posts.map((post) => (
                <li key={post.id}>
                  <Link
                    href={`/admin/posts/${post.id}`}
                    className="flex items-center gap-3 rounded-xl px-3 py-2.5 transition-colors hover:bg-muted"
                  >
                    <span className="flex min-w-0 flex-1 flex-col">
                      <span className="truncate text-[13.5px] font-medium">
                        {post.title}
                      </span>
                      <span className="text-xs text-muted-foreground">
                        {formatDateTime(post.updated_at)} · {post.views} 阅读
                      </span>
                    </span>
                    <Badge variant={post.status === "published" ? "default" : "secondary"}>
                      {post.status === "published" ? "已发布" : "草稿"}
                    </Badge>
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <div className="px-4 py-4 sm:px-5">
              <Empty className="border-0 py-10">
                <EmptyHeader>
                  <EmptyMedia variant="icon">
                    <FileTextIcon />
                  </EmptyMedia>
                  <EmptyTitle>还没有文章</EmptyTitle>
                  <EmptyDescription>写下第一篇后，它会出现在这里。</EmptyDescription>
                </EmptyHeader>
              </Empty>
            </div>
          )}
        </section>

        <section className="admin-glass-card rounded-2xl">
          <div className="px-5 py-3.5">
            <h2 className="text-[15px] font-semibold tracking-tight">内容入口</h2>
          </div>
          <Separator />
          <nav className="flex flex-col gap-0.5 p-2">
            {QUICK_LINKS.map(({ href, title, description, icon: Icon }) => (
              <Link
                key={href}
                href={href}
                className="group flex items-center gap-3 rounded-xl px-3 py-2.5 transition-colors hover:bg-muted"
              >
                <span className="admin-quick-icon flex size-8 shrink-0 items-center justify-center rounded-lg transition-transform group-hover:scale-[1.04] [&_svg]:size-4">
                  <Icon />
                </span>
                <span className="flex min-w-0 flex-col">
                  <span className="text-[13.5px] font-medium">{title}</span>
                  <span className="truncate text-xs text-muted-foreground">
                    {description}
                  </span>
                </span>
              </Link>
            ))}
          </nav>
        </section>
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <OverviewNotifications />
        <section className="admin-glass-card rounded-2xl">
          <div className="flex items-center justify-between px-5 py-3.5">
            <h2 className="text-[15px] font-semibold tracking-tight">快捷入口</h2>
          </div>
          <Separator />
          <div className="grid grid-cols-2 gap-2 p-3">
            {[
              { href: "/admin/comments", label: "评论审核", icon: MessageSquareIcon },
              { href: "/admin/pages", label: "独立页面", icon: FilesIcon },
              { href: "/admin/memos", label: "闪念", icon: ZapIcon },
              { href: "/admin/shelf", label: "书影", icon: BookOpenIcon },
              { href: "/admin/notifications", label: "查看通知", icon: BellIcon },
              { href: "/admin/links", label: "友链", icon: FileTextIcon },
            ].map(({ href, label, icon: Icon }) => (
              <Button
                key={href}
                variant="outline"
                className="justify-start"
                render={<Link href={href} />}
                nativeButton={false}
              >
                <Icon data-icon="inline-start" />
                {label}
              </Button>
            ))}
          </div>
        </section>
      </div>
    </>
  );
}
