import type { Metadata } from "next";
import { FileTextIcon, FolderTreeIcon, ImageIcon, PlusIcon, SettingsIcon, TagsIcon } from "lucide-react";
import Link from "next/link";

import { OverviewNotifications } from "@/components/admin/overview-notifications";
import { AdminPageHeader } from "@/components/admin/page-header";
import { Button } from "@/components/ui/button";
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import { Separator } from "@/components/ui/separator";

export const metadata: Metadata = {
  title: "概览",
};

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

export default function AdminOverviewPage() {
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

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1.55fr)_minmax(0,1fr)]">
        <section className="admin-glass-card rounded-2xl">
          <div className="flex items-center justify-between px-5 py-3.5">
            <h2 className="text-[15px] font-semibold tracking-tight">
              最近文章
            </h2>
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
          <div className="px-4 py-4 sm:px-5">
            <Empty className="border-0 py-10">
              <EmptyHeader>
                <EmptyMedia variant="icon">
                  <FileTextIcon />
                </EmptyMedia>
                <EmptyTitle>还没有文章</EmptyTitle>
                <EmptyDescription>
                  写下第一篇后，它会出现在这里。
                </EmptyDescription>
              </EmptyHeader>
            </Empty>
          </div>
        </section>

        <section className="admin-glass-card rounded-2xl">
          <div className="px-5 py-3.5">
            <h2 className="text-[15px] font-semibold tracking-tight">
              内容入口
            </h2>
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

      <OverviewNotifications />
    </>
  );
}
