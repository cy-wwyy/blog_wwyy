"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

import { AdminUserMenu } from "@/components/admin/admin-user-menu";
import { NotificationsBell } from "@/components/admin/notifications/notifications-bell";
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import { SidebarTrigger } from "@/components/ui/sidebar";
import type { CurrentUser } from "@/lib/types";

const ROUTE_LABELS: Array<{ href: string; label: string; exact?: boolean }> = [
  { href: "/admin", label: "概览", exact: true },
  { href: "/admin/notifications", label: "通知" },
  { href: "/admin/posts/new", label: "新建文章" },
  { href: "/admin/posts", label: "文章" },
  { href: "/admin/categories", label: "分类" },
  { href: "/admin/tags", label: "标签" },
  { href: "/admin/media", label: "媒体" },
  { href: "/admin/pages", label: "页面" },
  { href: "/admin/comments", label: "评论" },
  { href: "/admin/memos", label: "闪念" },
  { href: "/admin/shelf", label: "书影" },
  { href: "/admin/links", label: "友链" },
  { href: "/admin/settings", label: "站点设置" },
  { href: "/admin/appearance", label: "外观主题" },
  { href: "/admin/profile", label: "个人资料" },
];

function getCurrentLabel(pathname: string) {
  const match = ROUTE_LABELS.find((item) =>
    item.exact
      ? pathname === item.href
      : pathname === item.href || pathname.startsWith(`${item.href}/`)
  );
  return match?.label ?? "后台";
}

export function AdminTopbar({ user }: { user: CurrentUser }) {
  const pathname = usePathname();
  const currentLabel = getCurrentLabel(pathname);

  return (
    <header className="admin-topbar sticky top-0 z-10 flex h-14 shrink-0 items-center gap-2 px-3 sm:px-5">
      <SidebarTrigger
        className="-ml-1 text-muted-foreground"
        aria-label="切换侧边栏"
      />
      <Breadcrumb>
        <BreadcrumbList className="text-[13px]">
          <BreadcrumbItem>
            <BreadcrumbLink
              render={<Link href="/admin" />}
              className="text-muted-foreground"
            >
              后台
            </BreadcrumbLink>
          </BreadcrumbItem>
          <BreadcrumbSeparator />
          <BreadcrumbItem>
            <BreadcrumbPage className="font-medium">{currentLabel}</BreadcrumbPage>
          </BreadcrumbItem>
        </BreadcrumbList>
      </Breadcrumb>

      <div className="ml-auto flex items-center gap-1.5">
        <NotificationsBell />
        <AdminUserMenu user={user} />
      </div>
    </header>
  );
}
