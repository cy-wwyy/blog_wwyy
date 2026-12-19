"use client";

import { useMutation } from "@tanstack/react-query";
import { ChevronDownIcon, LogOutIcon, UserRoundIcon } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";

import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { api } from "@/lib/api/client";
import type { CurrentUser } from "@/lib/types";

export function AdminUserMenu({ user }: { user: CurrentUser }) {
  const router = useRouter();
  const initial = user.display_name.trim().charAt(0).toUpperCase() || "A";

  const logoutMutation = useMutation({
    mutationFn: async () => {
      const { response } = await api.POST("/api/v1/auth/logout");
      if (!response.ok) {
        throw new Error("退出登录失败，请重试。");
      }
    },
    onSuccess: () => {
      router.replace("/login");
      router.refresh();
    },
  });

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button
            variant="ghost"
            size="sm"
            aria-label="账号菜单"
            className="h-9 gap-2 rounded-full px-1.5 sm:pr-2.5"
          />
        }
      >
        <Avatar size="sm">
          <AvatarFallback>{initial}</AvatarFallback>
        </Avatar>
        <span className="hidden max-w-28 truncate text-sm font-medium sm:inline">
          {user.display_name}
        </span>
        <ChevronDownIcon className="text-muted-foreground" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-56">
        <DropdownMenuGroup>
          <DropdownMenuLabel className="flex flex-col gap-0.5">
            <span className="text-sm font-medium text-foreground">
              {user.display_name}
            </span>
            <span className="text-xs font-normal text-muted-foreground">
              @{user.username}
            </span>
          </DropdownMenuLabel>
        </DropdownMenuGroup>
        <DropdownMenuSeparator />
        <DropdownMenuGroup>
          <DropdownMenuItem render={<Link href="/admin/profile" />}>
            <UserRoundIcon />
            个人资料
          </DropdownMenuItem>
        </DropdownMenuGroup>
        <DropdownMenuSeparator />
        <DropdownMenuItem
          variant="destructive"
          disabled={logoutMutation.isPending}
          onClick={() => logoutMutation.mutate()}
        >
          <LogOutIcon />
          {logoutMutation.isPending ? "退出中…" : "退出登录"}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
