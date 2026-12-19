"use client";

import {
  CheckIcon,
  HeartIcon,
  InfoIcon,
  LogInIcon,
  MessageSquareIcon,
  ReplyIcon,
  Trash2Icon,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";

import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import type { NotificationItem } from "@/hooks/use-notifications";
import { cn } from "@/lib/utils";

const TYPE_META: Record<string, { label: string; icon: LucideIcon }> = {
  login: { label: "登录", icon: LogInIcon },
  comment: { label: "评论", icon: MessageSquareIcon },
  reply: { label: "回复", icon: ReplyIcon },
  like: { label: "点赞", icon: HeartIcon },
  system: { label: "系统", icon: InfoIcon },
};

const FULL_TIME_FORMATTER = new Intl.DateTimeFormat("zh-CN", {
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  hour12: false,
});

const DATE_FORMATTER = new Intl.DateTimeFormat("zh-CN", {
  year: "numeric",
  month: "short",
  day: "numeric",
});

export function formatNotificationTime(isoTime: string): string {
  const date = new Date(isoTime);
  if (Number.isNaN(date.getTime())) {
    return "";
  }
  const seconds = Math.max(0, Math.floor((Date.now() - date.getTime()) / 1000));
  if (seconds < 60) {
    return "刚刚";
  }
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) {
    return `${minutes} 分钟前`;
  }
  const hours = Math.floor(minutes / 60);
  if (hours < 24) {
    return `${hours} 小时前`;
  }
  const days = Math.floor(hours / 24);
  if (days < 7) {
    return `${days} 天前`;
  }
  return DATE_FORMATTER.format(date);
}

export function NotificationItemView({
  notification,
  onRead,
  onDelete,
  readPending = false,
  deletePending = false,
  showDelete = false,
}: {
  notification: NotificationItem;
  onRead?: (notificationId: string) => void;
  onDelete?: (notificationId: string) => void;
  readPending?: boolean;
  deletePending?: boolean;
  showDelete?: boolean;
}) {
  const meta = TYPE_META[notification.type] ?? {
    label: "通知",
    icon: InfoIcon,
  };
  const Icon = meta.icon;

  return (
    <li
      data-notification-id={notification.id}
      data-unread={notification.is_read ? "false" : "true"}
      className={cn(
        "flex items-start gap-3 rounded-xl px-3 py-2.5 transition-colors",
        notification.is_read
          ? "hover:bg-muted/70"
          : "bg-primary/[0.045] hover:bg-primary/[0.07]"
      )}
    >
      <span
        className="admin-quick-icon mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-lg [&_svg]:size-4"
        aria-hidden="true"
      >
        <Icon />
      </span>

      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
        <div className="flex items-start justify-between gap-2">
          <div className="flex min-w-0 items-center gap-1.5">
            {!notification.is_read ? (
              <span
                className="size-1.5 shrink-0 rounded-full bg-primary"
                aria-hidden="true"
              />
            ) : null}
            {notification.link ? (
              <Link
                href={notification.link}
                onClick={() => {
                  if (!notification.is_read) {
                    onRead?.(notification.id);
                  }
                }}
                className="truncate text-[13.5px] font-medium text-foreground hover:text-primary"
              >
                {notification.title}
              </Link>
            ) : (
              <span
                className={cn(
                  "truncate text-[13.5px]",
                  notification.is_read
                    ? "font-normal text-foreground/80"
                    : "font-medium text-foreground"
                )}
              >
                {notification.title}
              </span>
            )}
          </div>
          <time
            dateTime={notification.created_at}
            title={FULL_TIME_FORMATTER.format(new Date(notification.created_at))}
            className="shrink-0 pt-0.5 text-[11px] whitespace-nowrap text-muted-foreground"
          >
            {formatNotificationTime(notification.created_at)}
          </time>
        </div>
        <p className="line-clamp-2 text-xs leading-relaxed text-muted-foreground">
          {notification.content}
        </p>
      </div>

      {onRead || onDelete ? (
        <div className="flex shrink-0 items-center gap-0.5 self-center">
          {!notification.is_read && onRead ? (
            <Button
              variant="ghost"
              size="icon-xs"
              className="text-muted-foreground hover:text-primary"
              aria-label={`将“${notification.title}”标为已读`}
              title="标为已读"
              disabled={readPending}
              onClick={() => onRead(notification.id)}
            >
              {readPending ? (
                <Spinner aria-label="处理中" />
              ) : (
                <CheckIcon data-icon="inline-start" />
              )}
            </Button>
          ) : null}
          {showDelete && onDelete ? (
            <Button
              variant="ghost"
              size="icon-xs"
              className="text-muted-foreground hover:text-destructive"
              aria-label={`删除“${notification.title}”`}
              title="删除"
              disabled={deletePending}
              onClick={() => onDelete(notification.id)}
            >
              {deletePending ? (
                <Spinner aria-label="处理中" />
              ) : (
                <Trash2Icon data-icon="inline-start" />
              )}
            </Button>
          ) : null}
        </div>
      ) : null}
    </li>
  );
}
