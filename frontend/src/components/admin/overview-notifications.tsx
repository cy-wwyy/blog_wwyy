"use client";

import { BellOffIcon, CircleAlertIcon } from "lucide-react";
import Link from "next/link";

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
import { Separator } from "@/components/ui/separator";
import { Skeleton } from "@/components/ui/skeleton";
import {
  useMarkNotificationRead,
  useNotificationsQuery,
} from "@/hooks/use-notifications";

const OVERVIEW_LIMIT = 5;

export function OverviewNotifications() {
  const notificationsQuery = useNotificationsQuery({
    limit: OVERVIEW_LIMIT,
    offset: 0,
  });
  const markRead = useMarkNotificationRead();

  const data = notificationsQuery.data;
  const items = data?.items ?? [];
  const unreadCount = data?.unread_count ?? 0;

  return (
    <section className="admin-glass-card rounded-2xl">
      <div className="flex flex-wrap items-center justify-between gap-2 px-5 py-3.5">
        <div className="flex items-center gap-2">
          <h2 className="text-[15px] font-semibold tracking-tight">
            最近通知
          </h2>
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
          variant="link"
          size="sm"
          className="h-auto px-0 text-primary"
          render={<Link href="/admin/notifications" />}
          nativeButton={false}
        >
          全部通知
        </Button>
      </div>
      <Separator />
      <div className="p-1.5">
        {notificationsQuery.isPending ? (
          <div className="flex flex-col gap-1" aria-label="加载通知">
            {Array.from({ length: 3 }).map((_, index) => (
              <div key={index} className="flex items-center gap-3 px-3 py-2.5">
                <Skeleton className="size-8 shrink-0 rounded-lg" />
                <div className="flex flex-1 flex-col gap-1.5">
                  <Skeleton className="h-3.5 w-28" />
                  <Skeleton className="h-3 w-2/3" />
                </div>
              </div>
            ))}
          </div>
        ) : notificationsQuery.isError ? (
          <div className="p-3">
            <Alert variant="destructive">
              <CircleAlertIcon />
              <AlertTitle>通知加载失败</AlertTitle>
              <AlertDescription>请稍后重试。</AlertDescription>
            </Alert>
          </div>
        ) : items.length === 0 ? (
          <Empty className="border-0 py-8">
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <BellOffIcon />
              </EmptyMedia>
              <EmptyTitle>暂无通知</EmptyTitle>
              <EmptyDescription>
                账号登录与后续互动动态会显示在这里。
              </EmptyDescription>
            </EmptyHeader>
          </Empty>
        ) : (
          <ul className="flex flex-col gap-0.5">
            {items.map((item) => (
              <NotificationItemView
                key={item.id}
                notification={item}
                onRead={(id) => markRead.mutate(id)}
                readPending={markRead.isPending && markRead.variables === item.id}
              />
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
