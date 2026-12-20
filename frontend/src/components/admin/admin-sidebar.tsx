"use client";

import type { LucideIcon } from "lucide-react";
import {
  BellIcon,
  BookOpenIcon,
  FeatherIcon,
  FilesIcon,
  FileTextIcon,
  FolderTreeIcon,
  GlobeIcon,
  ImageIcon,
  LayoutDashboardIcon,
  LinkIcon,
  MessageSquareIcon,
  PaletteIcon,
  SettingsIcon,
  TagsIcon,
  UserRoundIcon,
  ZapIcon,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";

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
      { href: "/admin/notifications", label: "通知", icon: BellIcon },
      { href: "/admin/posts", label: "文章", icon: FileTextIcon },
      { href: "/admin/categories", label: "分类", icon: FolderTreeIcon },
      { href: "/admin/tags", label: "标签", icon: TagsIcon },
      { href: "/admin/media", label: "媒体", icon: ImageIcon },
      { href: "/admin/pages", label: "页面", icon: FilesIcon },
      { href: "/admin/comments", label: "评论", icon: MessageSquareIcon },
      { href: "/admin/memos", label: "闪念", icon: ZapIcon },
      { href: "/admin/shelf", label: "书影", icon: BookOpenIcon },
      { href: "/admin/links", label: "友链", icon: LinkIcon },
    ],
  },
  {
    label: "设置",
    items: [
      { href: "/admin/settings", label: "站点设置", icon: SettingsIcon },
      { href: "/admin/appearance", label: "外观主题", icon: PaletteIcon },
      { href: "/admin/profile", label: "个人资料", icon: UserRoundIcon },
    ],
  },
];

export function AdminSidebar() {
  const pathname = usePathname();

  const isActive = (item: NavItem) =>
    item.exact
      ? pathname === item.href
      : pathname === item.href || pathname.startsWith(`${item.href}/`);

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
        <SidebarMenu>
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
      </SidebarFooter>
    </Sidebar>
  );
}
