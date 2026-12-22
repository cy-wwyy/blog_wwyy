"use client";

import type { LucideIcon } from "lucide-react";
import {
  ArrowRightLeftIcon,
  BookOpenIcon,
  DatabaseBackupIcon,
  FeatherIcon,
  FilesIcon,
  FileTextIcon,
  FootprintsIcon,
  GlobeIcon,
  ImageIcon,
  ImagesIcon,
  LayoutDashboardIcon,
  MailIcon,
  MessageSquareIcon,
  MessagesSquareIcon,
  PaletteIcon,
  ScrollTextIcon,
  SparklesIcon,
  SettingsIcon,
  Trash2Icon,
  UserRoundIcon,
  ZapIcon,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";

import { AdminUserMenu } from "@/components/admin/admin-user-menu";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
} from "@/components/ui/sidebar";
import type { CurrentUser } from "@/lib/types";

type NavItem = {
  href: string;
  label: string;
  icon: LucideIcon;
  exact?: boolean;
};

const NAV_GROUPS: Array<{ label: string; items: NavItem[] }> = [
  {
    label: "内容",
    items: [
      { href: "/admin", label: "概览", icon: LayoutDashboardIcon, exact: true },
      { href: "/admin/posts", label: "文章", icon: FileTextIcon },
      { href: "/admin/trash", label: "回收站", icon: Trash2Icon },
      { href: "/admin/media", label: "媒体", icon: ImageIcon },
      { href: "/admin/backup", label: "备份恢复", icon: DatabaseBackupIcon },
      { href: "/admin/albums", label: "相册", icon: ImagesIcon },
      { href: "/admin/footprints", label: "足迹", icon: FootprintsIcon },
      { href: "/admin/pages", label: "页面", icon: FilesIcon },
      { href: "/admin/comments", label: "评论", icon: MessageSquareIcon },
      { href: "/admin/guestbook", label: "留言板", icon: MessagesSquareIcon },
      { href: "/admin/subscribers", label: "邮件订阅", icon: MailIcon },
      { href: "/admin/memos", label: "闪念", icon: ZapIcon },
      { href: "/admin/shelf", label: "书影", icon: BookOpenIcon },
    ],
  },
  {
    label: "设置",
    items: [
      { href: "/admin/settings", label: "站点设置", icon: SettingsIcon },
      { href: "/admin/ai", label: "AI 配置", icon: SparklesIcon },
      { href: "/admin/redirects", label: "重定向", icon: ArrowRightLeftIcon },
      { href: "/admin/audit", label: "审计日志", icon: ScrollTextIcon },
      { href: "/admin/appearance", label: "外观主题", icon: PaletteIcon },
      { href: "/admin/profile", label: "个人资料", icon: UserRoundIcon },
    ],
  },
];

export function AdminSidebar({ user }: { user: CurrentUser }) {
  const pathname = usePathname();

  const isActive = (item: NavItem) => {
    if (item.exact) return pathname === item.href;
    if (pathname === item.href || pathname.startsWith(`${item.href}/`)) {
      return true;
    }
    // 分类与标签是文章的子页面，从文章页顶栏进入。
    return (
      item.href === "/admin/posts" &&
      (pathname === "/admin/categories" ||
        pathname.startsWith("/admin/categories/") ||
        pathname === "/admin/tags" ||
        pathname.startsWith("/admin/tags/"))
    );
  };

  return (
    <Sidebar collapsible="icon" className="border-sidebar-border">
      <SidebarHeader className="px-3 pt-4 pb-2">
        <Link
          href="/admin"
          className="flex items-center gap-2.5 rounded-lg px-1 py-1 group-data-[collapsible=icon]:justify-center"
        >
          <span className="admin-brand-mark flex size-8 shrink-0 items-center justify-center rounded-lg">
            <FeatherIcon />
          </span>
          <span className="font-display text-[23px] leading-none tracking-tight text-sidebar-primary group-data-[collapsible=icon]:hidden">
            blog_wwyy
          </span>
        </Link>
      </SidebarHeader>

      <SidebarContent className="px-2 pt-2">
        {NAV_GROUPS.map((group) => (
          <SidebarGroup key={group.label} className="p-0 pb-4">
            <SidebarGroupLabel className="mb-1.5 border-l-[3px] border-sidebar-primary/40 pl-2 text-[11px] font-normal text-sidebar-accent-foreground">
              {group.label}
            </SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu className="gap-0.5">
                {group.items.map((item) => (
                  <SidebarMenuItem key={item.href}>
                    <SidebarMenuButton
                      render={<Link href={item.href} />}
                      isActive={isActive(item)}
                      tooltip={item.label}
                      className="h-9 rounded-lg px-2.5 text-[13.5px] text-sidebar-foreground/75 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
                    >
                      <item.icon />
                      <span>{item.label}</span>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                ))}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        ))}
      </SidebarContent>

      <SidebarFooter className="border-t border-sidebar-border p-2">
        <SidebarMenu className="gap-0.5">
          <SidebarMenuItem>
            <SidebarMenuButton
              render={<Link href="/" target="_blank" rel="noreferrer" />}
              tooltip="查看前台"
              className="h-9 rounded-lg px-2.5 text-[13.5px] text-sidebar-foreground/70 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
            >
              <GlobeIcon />
              <span>查看前台</span>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
        <AdminUserMenu user={user} />
      </SidebarFooter>
    </Sidebar>
  );
}
