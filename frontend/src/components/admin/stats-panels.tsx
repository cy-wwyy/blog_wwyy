"use client";

import Link from "next/link";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { usePopularPosts, usePostStats, useReferrers } from "@/hooks/use-stats";

const PERIODS = [
  { value: "7", label: "近 7 天" },
  { value: "30", label: "近 30 天" },
  { value: "all", label: "全部" },
] as const;

export function PopularPostsPanel() {
  const [period, setPeriod] = useState<"7" | "30" | "all">("30");
  const query = usePopularPosts(period);
  const items = query.data?.items ?? [];

  return (
    <section className="admin-glass-card rounded-2xl">
      <div className="flex items-center justify-between gap-2 px-5 py-3.5">
        <h2 className="text-[15px] font-semibold tracking-tight">热门文章排行</h2>
        <div className="flex items-center gap-1">
          {PERIODS.map((item) => (
            <Button
              key={item.value}
              type="button"
              size="sm"
              variant={period === item.value ? "secondary" : "ghost"}
              className="h-7 px-2 text-xs"
              onClick={() => setPeriod(item.value)}
            >
              {item.label}
            </Button>
          ))}
        </div>
      </div>
      <div className="border-t border-border p-2">
        {query.isPending ? (
          <div className="flex flex-col gap-2 p-2">
            {Array.from({ length: 4 }).map((_, index) => (
              <Skeleton key={index} className="h-9 rounded-lg" />
            ))}
          </div>
        ) : items.length === 0 ? (
          <p className="px-3 py-4 text-xs text-muted-foreground">
            {period === "all" ? "暂无阅读量数据" : "该时间段内暂无阅读数据"}
          </p>
        ) : (
          <ol className="flex flex-col gap-0.5">
            {items.map((item, index) => (
              <li key={item.id}>
                <Link
                  href={`/admin/posts/${item.id}`}
                  className="flex items-center gap-3 rounded-xl px-3 py-2 transition-colors hover:bg-muted"
                >
                  <span className="w-4 text-center text-xs font-semibold text-muted-foreground tabular-nums">
                    {index + 1}
                  </span>
                  <span className="min-w-0 flex-1 truncate text-[13.5px] font-medium">
                    {item.title}
                  </span>
                  <span className="text-xs text-muted-foreground tabular-nums">
                    {item.views} 次
                  </span>
                </Link>
              </li>
            ))}
          </ol>
        )}
      </div>
    </section>
  );
}

export function ReferrersPanel() {
  const [days, setDays] = useState("30");
  const query = useReferrers(Number(days));
  const items = query.data?.items ?? [];

  return (
    <section className="admin-glass-card rounded-2xl">
      <div className="flex items-center justify-between gap-2 px-5 py-3.5">
        <h2 className="text-[15px] font-semibold tracking-tight">访问来源</h2>
        <Select value={days} onValueChange={(value) => setDays(String(value ?? "30"))}>
          <SelectTrigger className="h-8 w-28 text-xs">
            <SelectValue>
              {days === "7" ? "近 7 天" : days === "90" ? "近 90 天" : "近 30 天"}
            </SelectValue>
          </SelectTrigger>
          <SelectContent>
            <SelectGroup>
              <SelectItem value="7">近 7 天</SelectItem>
              <SelectItem value="30">近 30 天</SelectItem>
              <SelectItem value="90">近 90 天</SelectItem>
            </SelectGroup>
          </SelectContent>
        </Select>
      </div>
      <div className="border-t border-border p-2">
        {query.isPending ? (
          <div className="flex flex-col gap-2 p-2">
            {Array.from({ length: 4 }).map((_, index) => (
              <Skeleton key={index} className="h-9 rounded-lg" />
            ))}
          </div>
        ) : items.length === 0 ? (
          <p className="px-3 py-4 text-xs text-muted-foreground">暂无访问来源数据</p>
        ) : (
          <ul className="flex flex-col gap-0.5">
            {items.map((item) => (
              <li
                key={item.referrer}
                className="flex items-center gap-3 rounded-xl px-3 py-2"
              >
                <span className="min-w-0 flex-1 truncate text-[13.5px]">
                  {item.referrer}
                </span>
                <span className="text-xs text-muted-foreground tabular-nums">
                  {item.views} 次 · {item.visitors} 人
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}

export function PostStatsDialog({
  open,
  onOpenChange,
  postId,
  postTitle,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  postId: string | null;
  postTitle: string;
}) {
  const [days, setDays] = useState("30");
  const query = usePostStats(postId ?? undefined, Number(days), open);
  const data = query.data;
  const maxViews = Math.max(1, ...(data?.points ?? []).map((point) => point.views));

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>阅读统计 · {postTitle}</DialogTitle>
          <DialogDescription>查看单篇阅读趋势与访问来源。</DialogDescription>
        </DialogHeader>
        <div className="flex items-center justify-between gap-2">
          <div className="flex gap-4 text-sm">
            <span>
              总阅读 <strong className="tabular-nums">{data?.total_views ?? "—"}</strong>
            </span>
            <span>
              点赞 <strong className="tabular-nums">{data?.like_count ?? "—"}</strong>
            </span>
          </div>
          <Select value={days} onValueChange={(value) => setDays(String(value ?? "30"))}>
            <SelectTrigger className="h-8 w-28 text-xs">
              <SelectValue>
                {days === "7" ? "近 7 天" : days === "90" ? "近 90 天" : "近 30 天"}
              </SelectValue>
            </SelectTrigger>
            <SelectContent>
              <SelectGroup>
                <SelectItem value="7">近 7 天</SelectItem>
                <SelectItem value="30">近 30 天</SelectItem>
                <SelectItem value="90">近 90 天</SelectItem>
              </SelectGroup>
            </SelectContent>
          </Select>
        </div>
        {query.isPending ? (
          <Skeleton className="h-40 rounded-xl" />
        ) : query.isError ? (
          <p className="text-sm text-destructive">{(query.error as Error).message}</p>
        ) : data ? (
          <div className="flex flex-col gap-4">
            <div>
              <div
                className="flex h-32 items-end gap-1"
                role="img"
                aria-label={`近 ${data.days} 天每日阅读量柱状图`}
              >
                {data.points.map((point) => (
                  <div
                    key={point.day}
                    className="flex h-full min-w-0 flex-1 items-end"
                    title={`${point.day}：${point.views} 次阅读 · ${point.visitors} 位访客`}
                  >
                    <div
                      className="w-full rounded-t bg-primary/70 transition-colors hover:bg-primary"
                      style={{
                        height: `${Math.max(
                          point.views > 0 ? 4 : 1,
                          (point.views / maxViews) * 100
                        )}%`,
                        opacity: point.views > 0 ? 1 : 0.25,
                      }}
                    />
                  </div>
                ))}
              </div>
              <div className="mt-1 flex justify-between text-[11px] text-muted-foreground">
                <span>{data.points[0]?.day}</span>
                <span>{data.points[data.points.length - 1]?.day}</span>
              </div>
            </div>
            <div>
              <h3 className="mb-2 text-sm font-semibold">访问来源</h3>
              {data.referrers.length === 0 ? (
                <p className="text-xs text-muted-foreground">暂无来源数据</p>
              ) : (
                <ul className="flex flex-col gap-1">
                  {data.referrers.map((item) => (
                    <li
                      key={item.referrer}
                      className="flex items-center justify-between text-xs"
                    >
                      <span className="truncate">{item.referrer}</span>
                      <span className="text-muted-foreground tabular-nums">
                        {item.views} 次 · {item.visitors} 人
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        ) : null}
      </DialogContent>
    </Dialog>
  );
}
