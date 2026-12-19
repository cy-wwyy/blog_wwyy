"use client";

import {
  ArrowRightIcon,
  BellIcon,
  BellOffIcon,
  CheckCheckIcon,
  CircleAlertIcon,
} from "lucide-react";
import Link from "next/link";
import { useState } from "react";

import { NotificationItemView } from "@/components/admin/notifications/notification-item";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import {
  Popover,
  PopoverContent,
  PopoverDescription,
  PopoverHeader,
  PopoverTitle,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Separator } from "@/components/ui/separator";
import { Skeleton } from "@/components/ui/skeleton";
import { Spinner } from "@/components/ui/spinner";
import {
  useMarkAllNotificationsRead,
  useMarkNotificationRead,
  useNotificationsQuery,
} from "@/hooks/use-notifications";

const RECENT_LIMIT = 6;

export function NotificationsBell() {
  const [open, setOpen] = useState(false);
  const notificationsQuery = useNotificationsQuery({
    limit: RECENT_LIMIT,
    offset: 0,
  });
  const markRead = useMarkNotificationRead();
  const markAllRead = useMarkAllNotificationsRead();

  const data = notificationsQuery.data;
  const items = data?.items ?? [];
  const unreadCount = data?.unread_count ?? 0;

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger
        render={
          <Button
            variant="ghost"
            size="icon"
            aria-label={
              unreadCount > 0 ? `通知（${unreadCount} 条未读）` : "通知"
            }
            className="relative rounded-full text-muted-foreground"
          />
        }
      >
        <BellIcon />
        {unreadCount > 0 ? (
          <Badge
            aria-hidden="true"
            className="absolute -top-0.5 -right-0.5 h-4 min-w-4 justify-center rounded-full px-1 text-[10px] leading-none tabular-nums"
          >
            {unreadCount > 99 ? "99+" : unreadCount}
          </Badge>
        ) : null}
      </PopoverTrigger>
      <PopoverContent
        align="end"
        sideOffset={8}
        className="w-[min(23rem,calc(100vw-2rem))] gap-0 overflow-hidden p-0"
      >
        <PopoverHeader className="flex-row items-center justify-between gap-2 border-b border-border px-4 py-3">
          <div className="flex items-center gap-2">
            <PopoverTitle className="text-sm font-semibold">通知</PopoverTitle>
            {unreadCount > 0 ? (
              <Badge
                variant="secondary"
                className="h-5 rounded-full px-2 text-[11px] font-medium text-primary"
              >
                {unreadCount} 条未读
              </Badge>
            ) : null}
          </div>
          <Button
            variant="ghost"
            size="sm"
            className="h-7 px-2 text-xs text-primary"
            disabled={unreadCount === 0 || markAllRead.isPending}
            onClick={() => markAllRead.mutate()}
          >
            {markAllRead.isPending ? (
              <Spinner data-icon="inline-start" aria-label="处理中" />
            ) : (
              <CheckCheckIcon data-icon="inline-start" />
            )}
            全部已读
          </Button>
        </PopoverHeader>
        <PopoverDescription className="sr-only">
          最近的通知，可以逐条标为已读或查看全部通知。
        </PopoverDescription>

        <div className="max-h-[22rem] overflow-y-auto p-1.5">
          {notificationsQuery.isPending ? (
            <div className="flex flex-col gap-1.5 p-1.5" aria-label="加载通知">
              {Array.from({ length: 3 }).map((_, index) => (
                <Skeleton key={index} className="h-14 w-full rounded-xl" />
              ))}
            </div>
          ) : notificationsQuery.isError ? (
            <Alert variant="destructive" className="m-1.5 w-auto">
              <CircleAlertIcon />
              <AlertTitle>通知加载失败</AlertTitle>
              <AlertDescription>请稍后重试。</AlertDescription>
            </Alert>
          ) : items.length === 0 ? (
            <Empty className="border-0 py-8">
              <EmptyHeader>
                <EmptyMedia variant="icon">
                  <BellOffIcon />
                </EmptyMedia>
                <EmptyTitle>暂无通知</EmptyTitle>
                <EmptyDescription>有新动态时会显示在这里。</EmptyDescription>
              </EmptyHeader>
            </Empty>
          ) : (
            <ul className="flex flex-col gap-0.5">
              {items.map((item) => (
                <NotificationItemView
                  key={item.id}
                  notification={item}
                  onRead={(id) => markRead.mutate(id)}
                  readPending={
                    markRead.isPending && markRead.variables === item.id
                  }
                />
              ))}
            </ul>
          )}
        </div>

        <Separator />
        <div className="p-1.5">
          <Button
            variant="ghost"
            size="sm"
            className="w-full justify-between px-2.5 text-primary"
            render={
              <Link
                href="/admin/notifications"
                onClick={() => setOpen(false)}
              />
            }
            nativeButton={false}
          >
            查看全部通知
            <ArrowRightIcon data-icon="inline-end" />
          </Button>
        </div>
      </PopoverContent>
    </Popover>
  );
}
