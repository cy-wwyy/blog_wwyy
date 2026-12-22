"use client";

import { MailIcon, SearchIcon, Trash2Icon } from "lucide-react";
import { useEffect, useState } from "react";

import { ConfirmDialog } from "@/components/admin/confirm-dialog";
import { AdminPager } from "@/components/admin/media-picker-dialog";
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
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { toast } from "@/components/ui/toast";
import {
  useAdminSubscribers,
  useDeleteSubscriber,
  type SubscriberAdmin,
} from "@/hooks/use-subscribers";
import { formatDateTime } from "@/lib/format";

const STATUS_LABELS: Record<string, string> = {
  pending: "待确认",
  confirmed: "已确认",
  unsubscribed: "已退订",
};

const STATUS_VARIANTS: Record<string, "default" | "secondary" | "outline"> = {
  pending: "outline",
  confirmed: "default",
  unsubscribed: "secondary",
};

export function AdminSubscribersView() {
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState<"all" | "pending" | "confirmed" | "unsubscribed">(
    "all"
  );
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [deleting, setDeleting] = useState<SubscriberAdmin | null>(null);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setSearch(searchInput.trim());
      setPage(1);
    }, 300);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  const subscribersQuery = useAdminSubscribers({
    page,
    status: status === "all" ? "" : status,
    q: search,
  });
  const deleteSubscriber = useDeleteSubscriber();
  const data = subscribersQuery.data;

  async function handleDelete() {
    if (!deleting) return;
    try {
      await deleteSubscriber.mutateAsync(deleting.id);
      toast.add({ title: "订阅者已删除", description: deleting.email, type: "success" });
      setDeleting(null);
    } catch (error) {
      toast.add({ title: "删除失败", description: (error as Error).message, type: "error" });
    }
  }

  return (
    <>
      <section className="admin-glass-card flex flex-wrap items-center gap-3 rounded-2xl p-4">
        <div className="relative min-w-48 flex-1">
          <SearchIcon className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            className="pl-8"
            placeholder="搜索订阅邮箱"
            value={searchInput}
            onChange={(event) => setSearchInput(event.target.value)}
          />
        </div>
        <Select
          value={status}
          onValueChange={(value) => {
            setStatus((value as typeof status) ?? "all");
            setPage(1);
          }}
        >
          <SelectTrigger className="w-32">
            <SelectValue>
              {status === "all" ? "全部状态" : STATUS_LABELS[status]}
            </SelectValue>
          </SelectTrigger>
          <SelectContent>
            <SelectGroup>
              <SelectItem value="all">全部状态</SelectItem>
              <SelectItem value="confirmed">已确认</SelectItem>
              <SelectItem value="pending">待确认</SelectItem>
              <SelectItem value="unsubscribed">已退订</SelectItem>
            </SelectGroup>
          </SelectContent>
        </Select>
      </section>

      <section className="admin-glass-card overflow-hidden rounded-2xl">
        {subscribersQuery.isPending ? (
          <div className="flex flex-col gap-2 p-4">
            {Array.from({ length: 4 }).map((_, index) => (
              <Skeleton key={index} className="h-12 rounded-lg" />
            ))}
          </div>
        ) : subscribersQuery.isError ? (
          <div className="p-4">
            <Alert variant="destructive">
              <AlertTitle>订阅者加载失败</AlertTitle>
              <AlertDescription>{(subscribersQuery.error as Error).message}</AlertDescription>
            </Alert>
          </div>
        ) : !data || data.items.length === 0 ? (
          <Empty className="border-0 py-12">
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <MailIcon />
              </EmptyMedia>
              <EmptyTitle>还没有订阅者</EmptyTitle>
              <EmptyDescription>
                在「站点设置」中开启邮件订阅后，读者可以通过 /subscribe 页面订阅。
              </EmptyDescription>
            </EmptyHeader>
          </Empty>
        ) : (
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>邮箱</TableHead>
                  <TableHead>状态</TableHead>
                  <TableHead>订阅时间</TableHead>
                  <TableHead>确认时间</TableHead>
                  <TableHead className="w-16 text-right">操作</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.items.map((item) => (
                  <TableRow key={item.id}>
                    <TableCell className="font-medium">{item.email}</TableCell>
                    <TableCell>
                      <Badge variant={STATUS_VARIANTS[item.status] ?? "secondary"}>
                        {STATUS_LABELS[item.status] ?? item.status}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground">
                      {formatDateTime(item.created_at)}
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground">
                      {item.confirmed_at ? formatDateTime(item.confirmed_at) : "—"}
                    </TableCell>
                    <TableCell>
                      <div className="flex justify-end">
                        <Button
                          variant="ghost"
                          size="icon-sm"
                          className="text-destructive hover:text-destructive"
                          aria-label={`删除 ${item.email}`}
                          onClick={() => setDeleting(item)}
                        >
                          <Trash2Icon data-icon="inline-start" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
        {data ? (
          <div className="border-t border-border px-4 py-3">
            <AdminPager
              page={data.page}
              pages={data.pages}
              total={data.total}
              onPage={setPage}
            />
          </div>
        ) : null}
      </section>

      <ConfirmDialog
        open={Boolean(deleting)}
        onOpenChange={(open) => {
          if (!open) setDeleting(null);
        }}
        title="删除订阅者"
        description={`确定删除订阅者「${deleting?.email ?? ""}」吗？删除后将不再收到新文章通知。`}
        confirmLabel="删除"
        pending={deleteSubscriber.isPending}
        onConfirm={() => void handleDelete()}
      />
    </>
  );
}
