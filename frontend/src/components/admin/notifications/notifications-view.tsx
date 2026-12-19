"use client";

import {
  BellOffIcon,
  CheckCheckIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  CircleAlertIcon,
} from "lucide-react";
import { useState } from "react";

import { NotificationItemView } from "@/components/admin/notifications/notification-item";
import { AdminPageHeader } from "@/components/admin/page-header";
import {
  Alert,
  AlertAction,
  AlertDescription,
  AlertTitle,
} from "@/components/ui/alert";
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
import { Spinner } from "@/components/ui/spinner";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import {
  useDeleteNotification,
  useMarkAllNotificationsRead,
  useMarkNotificationRead,
  useNotificationsQuery,
} from "@/hooks/use-notifications";

const PAGE_SIZE = 12;

type Filter = "all" | "unread";

export function NotificationsView() {
  const [filter, setFilter] = useState<Filter>("all");
  const [page, setPage] = useState(0);

  const unreadOnly = filter === "unread";
  const notificationsQuery = useNotificationsQuery({
    limit: PAGE_SIZE,
    offset: page * PAGE_SIZE,
    unreadOnly,
  });
  const markRead = useMarkNotificationRead();
  const markAllRead = useMarkAllNotificationsRead();
  const deleteNotification = useDeleteNotification();

  const data = notificationsQuery.data;
  const items = data?.items ?? [];
  const unreadCount = data?.unread_count ?? 0;
  const total = data?.total ?? 0;
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  const handleRead = (notificationId: string) => {
    const stepBack = unreadOnly && items.length === 1 && page > 0;
    markRead.mutate(notificationId, {
      onSuccess: () => {
        if (stepBack) {
          setPage((current) => Math.max(0, current - 1));
        }
      },
    });
  };

  const handleDelete = (notificationId: string) => {
    const stepBack = items.length === 1 && page > 0;
    deleteNotification.mutate(notificationId, {
      onSuccess: () => {
        if (stepBack) {
          setPage((current) => Math.max(0, current - 1));
        }
      },
    });
  };

  const handleMarkAllRead = () => {
    markAllRead.mutate(undefined, {
      onSuccess: () => setPage(0),
    });
  };

  return (
    <>
      <AdminPageHeader
        title="通知"
        description="账号登录与其他动态会显示在这里。"
      >
        <Button
          variant="outline"
          disabled={unreadCount === 0 || markAllRead.isPending}
          onClick={handleMarkAllRead}
        >
          {markAllRead.isPending ? (
            <Spinner data-icon="inline-start" aria-label="处理中" />
          ) : (
            <CheckCheckIcon data-icon="inline-start" />
          )}
          全部标为已读
        </Button>
      </AdminPageHeader>

      <section className="admin-glass-card overflow-hidden rounded-2xl">
        <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-5">
          <ToggleGroup
            variant="outline"
            size="sm"
            spacing={0}
            value={[filter]}
            onValueChange={(value) => {
              const next = value[0];
              if (next === "all" || next === "unread") {
                setFilter(next);
                setPage(0);
              }
            }}
          >
            <ToggleGroupItem value="all">全部</ToggleGroupItem>
            <ToggleGroupItem value="unread">
              未读{unreadCount > 0 ? ` (${unreadCount})` : ""}
            </ToggleGroupItem>
          </ToggleGroup>
          <span className="text-xs text-muted-foreground" aria-live="polite">
            {data ? `共 ${total} 条` : notificationsQuery.isPending ? "加载中…" : ""}
          </span>
        </div>
        <Separator />

        {notificationsQuery.isPending ? (
          <div className="flex flex-col gap-1 p-2" aria-label="加载通知">
            {Array.from({ length: 4 }).map((_, index) => (
              <div
                key={index}
                className="flex items-center gap-3 px-3 py-2.5"
              >
                <Skeleton className="size-8 shrink-0 rounded-lg" />
                <div className="flex flex-1 flex-col gap-1.5">
                  <Skeleton className="h-3.5 w-32" />
                  <Skeleton className="h-3 w-3/4" />
                </div>
              </div>
            ))}
          </div>
        ) : notificationsQuery.isError ? (
          <div className="p-4 sm:p-5">
            <Alert variant="destructive">
              <CircleAlertIcon />
              <AlertTitle>通知加载失败</AlertTitle>
              <AlertDescription>请检查网络后重试。</AlertDescription>
              <AlertAction>
                <Button
                  variant="outline"
                  size="xs"
                  onClick={() => notificationsQuery.refetch()}
                >
                  重试
                </Button>
              </AlertAction>
            </Alert>
          </div>
        ) : items.length === 0 ? (
          <Empty className="border-0 py-12">
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <BellOffIcon />
              </EmptyMedia>
              <EmptyTitle>
                {unreadOnly ? "没有未读通知" : "暂无通知"}
              </EmptyTitle>
              <EmptyDescription>
                {unreadOnly
                  ? "所有通知都已读，可以切换到“全部”查看历史通知。"
                  : "账号登录与后续互动动态会显示在这里。"}
              </EmptyDescription>
            </EmptyHeader>
          </Empty>
        ) : (
          <ul className="flex flex-col gap-0.5 p-1.5">
            {items.map((item) => (
              <NotificationItemView
                key={item.id}
                notification={item}
                onRead={handleRead}
                onDelete={handleDelete}
                readPending={
                  markRead.isPending && markRead.variables === item.id
                }
                deletePending={
                  deleteNotification.isPending &&
                  deleteNotification.variables === item.id
                }
                showDelete
              />
            ))}
          </ul>
        )}

        {data && total > 0 ? (
          <>
            <Separator />
            <div className="flex items-center justify-between gap-3 px-4 py-3 sm:px-5">
              <p className="text-xs text-muted-foreground">
                第 {page + 1} / {totalPages} 页
              </p>
              <div className="flex items-center gap-1.5">
                <Button
                  variant="outline"
                  size="sm"
                  disabled={page === 0}
                  onClick={() => setPage((current) => Math.max(0, current - 1))}
                >
                  <ChevronLeftIcon data-icon="inline-start" />
                  上一页
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={page + 1 >= totalPages}
                  onClick={() => setPage((current) => current + 1)}
                >
                  下一页
                  <ChevronRightIcon data-icon="inline-end" />
                </Button>
              </div>
            </div>
          </>
        ) : null}
      </section>
    </>
  );
}
