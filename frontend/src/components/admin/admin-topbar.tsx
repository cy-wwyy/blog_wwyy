"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Fragment } from "react";

import { NotificationsBell } from "@/components/admin/notifications/notifications-bell";
import { AdminPageActionsSlot } from "@/components/admin/page-actions";
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import { SidebarTrigger } from "@/components/ui/sidebar";

const ROUTE_LABELS: Array<{ href: string; label: string; exact?: boolean }> = [
  { href: "/admin", label: "概览", exact: true },
  { href: "/admin/notifications", label: "通知" },
  { href: "/admin/posts/new", label: "新建文章" },
  { href: "/admin/posts", label: "文章" },
  { href: "/admin/trash", label: "回收站" },
  { href: "/admin/categories", label: "分类" },
  { href: "/admin/tags", label: "标签" },
  { href: "/admin/media", label: "媒体" },
  { href: "/admin/backup", label: "备份恢复" },
  { href: "/admin/albums", label: "相册" },
  { href: "/admin/footprints", label: "足迹" },
  { href: "/admin/pages", label: "页面" },
  { href: "/admin/comments", label: "评论" },
  { href: "/admin/guestbook", label: "留言板" },
  { href: "/admin/subscribers", label: "邮件订阅" },
  { href: "/admin/memos", label: "闪念" },
  { href: "/admin/shelf", label: "书影" },
  { href: "/admin/settings", label: "站点设置" },
  { href: "/admin/ai", label: "AI 配置" },
  { href: "/admin/redirects", label: "重定向管理" },
  { href: "/admin/audit", label: "审计日志" },
  { href: "/admin/appearance", label: "外观主题" },
  { href: "/admin/profile", label: "个人资料" },
];

type BreadcrumbEntry = { label: string; href?: string };

function getCurrentLabel(pathname: string) {
  if (pathname.startsWith("/admin/posts/") && pathname !== "/admin/posts/new") {
    return "编辑文章";
  }
  const match = ROUTE_LABELS.find((item) =>
    item.exact
      ? pathname === item.href
      : pathname === item.href || pathname.startsWith(`${item.href}/`)
  );
  return match?.label ?? "后台";
}

function getBreadcrumbs(pathname: string): BreadcrumbEntry[] {
  if (
    pathname === "/admin/categories" ||
    pathname.startsWith("/admin/categories/")
  ) {
    return [{ label: "文章", href: "/admin/posts" }, { label: "分类" }];
  }
  if (pathname === "/admin/tags" || pathname.startsWith("/admin/tags/")) {
    return [{ label: "文章", href: "/admin/posts" }, { label: "标签" }];
  }
  if (pathname.startsWith("/admin/albums/")) {
    return [{ label: "相册", href: "/admin/albums" }, { label: "管理相册" }];
  }
  if (pathname.startsWith("/admin/footprints/")) {
    return [{ label: "足迹", href: "/admin/footprints" }, { label: "管理行程" }];
  }
  return [{ label: getCurrentLabel(pathname) }];
}

export function AdminTopbar() {
  const pathname = usePathname();
  const breadcrumbs = getBreadcrumbs(pathname);

  return (
    <header className="admin-topbar sticky top-0 z-10 flex h-14 shrink-0 items-center gap-2 px-3 sm:px-5">
      <SidebarTrigger
        className="-ml-1 text-muted-foreground"
        aria-label="切换侧边栏"
      />
      <Breadcrumb className="min-w-0">
        <BreadcrumbList className="text-[13px]">
          <BreadcrumbItem className="hidden sm:inline-flex">
            <BreadcrumbLink
              render={<Link href="/admin" />}
              className="text-muted-foreground"
            >
              后台
            </BreadcrumbLink>
          </BreadcrumbItem>
          {breadcrumbs.map((crumb, index) => {
            const isLast = index === breadcrumbs.length - 1;
            return (
              <Fragment key={`${crumb.label}-${index}`}>
                <BreadcrumbSeparator className={index === 0 ? "hidden sm:flex" : undefined} />
                <BreadcrumbItem>
                  {isLast ? (
                    <h1 className="font-medium text-foreground">
                      {crumb.label}
                    </h1>
                  ) : (
                    <BreadcrumbLink
                      render={<Link href={crumb.href ?? "/admin"} />}
                      className="text-muted-foreground"
                    >
                      {crumb.label}
                    </BreadcrumbLink>
                  )}
                </BreadcrumbItem>
              </Fragment>
            );
          })}
        </BreadcrumbList>
      </Breadcrumb>

      <div className="ml-auto flex shrink-0 items-center gap-2 sm:gap-3">
        <AdminPageActionsSlot className="flex min-w-0 items-center gap-2 empty:hidden" />
        <NotificationsBell />
      </div>
    </header>
  );
}
