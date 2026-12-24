"use client";

import { MessagesSquareIcon, SearchIcon } from "lucide-react";
import { useState } from "react";

import {
  AdminEmptyState,
  AdminQueryState,
} from "@/components/admin/admin-query-state";
import { ConfirmDialog } from "@/components/admin/confirm-dialog";
import { AdminPager } from "@/components/admin/media-picker-dialog";
import {
  ModerationBatchBar,
  ModerationCard,
  ModerationStatusFilter,
  ReplyDialog,
  type ModerationFilter,
} from "@/components/admin/moderation-components";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { toast } from "@/components/ui/toast";
import {
  useAdminGuestbook,
  useBatchGuestbook,
  useDeleteGuestbook,
  useModerateGuestbook,
  useReplyGuestbook,
  type GuestbookAdmin,
} from "@/hooks/use-comments";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { useItemSelection } from "@/hooks/use-item-selection";
import { runAdminAction } from "@/lib/admin-actions";

const PAGE_SIZE = 20;

export function AdminGuestbookView() {
  const [filter, setFilter] = useState<ModerationFilter>("pending");
  const [page, setPage] = useState(1);
  const [searchInput, setSearchInput] = useState("");
  const search = useDebouncedValue(searchInput, 300).trim();
  const [replying, setReplying] = useState<GuestbookAdmin | null>(null);
  const [replyText, setReplyText] = useState("");
  const [deleting, setDeleting] = useState<GuestbookAdmin | null>(null);
  const [batchDeleting, setBatchDeleting] = useState(false);

  const [appliedSearch, setAppliedSearch] = useState(search);
  if (search !== appliedSearch) {
    setAppliedSearch(search);
    setPage(1);
  }

  const guestbookQuery = useAdminGuestbook({
    status: filter === "all" ? "" : filter,
    q: search,
    page,
    pageSize: PAGE_SIZE,
  });
  const moderate = useModerateGuestbook();
  const replyGuestbook = useReplyGuestbook();
  const deleteGuestbook = useDeleteGuestbook();
  const batchGuestbook = useBatchGuestbook();

  const data = guestbookQuery.data;
  const items = data?.items ?? [];
  const selection = useItemSelection(items);

  const [prevSearch, setPrevSearch] = useState(search);
  if (search !== prevSearch) {
    setPrevSearch(search);
    selection.clear();
  }

  function changeFilter(next: ModerationFilter) {
    setFilter(next);
    setPage(1);
    selection.clear();
  }

  function changePage(next: number) {
    setPage(next);
    selection.clear();
  }

  async function setStatus(
    message: GuestbookAdmin,
    status: "approved" | "pending" | "rejected"
  ) {
    await runAdminAction(
      () => moderate.mutateAsync({ id: message.id, status }),
      {
        success:
          status === "approved"
            ? "留言已通过"
            : status === "rejected"
              ? "留言已拒绝"
              : "留言已移回待审核",
        errorTitle: "操作失败",
      }
    );
  }

  async function handleBatch(action: "approve" | "reject" | "delete") {
    const ids = Array.from(selection.selected);
    if (ids.length === 0) return;
    const result = await runAdminAction(
      () => batchGuestbook.mutateAsync({ ids, action }),
      {
        success: (r) =>
          action === "delete"
            ? `已删除 ${r.updated} 条留言`
            : `已处理 ${r.updated} 条留言`,
        errorTitle: "批量操作失败",
      }
    );
    if (result.ok) {
      selection.clear();
      if (action === "delete") setBatchDeleting(false);
    }
  }

  async function handleReply() {
    if (!replying) return;
    if (!replyText.trim()) {
      toast.add({ title: "请填写回复内容", type: "error" });
      return;
    }
    const result = await runAdminAction(
      () => replyGuestbook.mutateAsync({ id: replying.id, content: replyText.trim() }),
      {
        success: "回复已发布",
        errorTitle: "回复失败",
      }
    );
    if (result.ok) {
      setReplying(null);
      setReplyText("");
    }
  }

  async function handleDelete() {
    if (!deleting) return;
    const result = await runAdminAction(
      () => deleteGuestbook.mutateAsync(deleting.id),
      {
        success: "留言已删除",
        errorTitle: "删除失败",
      }
    );
    if (result.ok) setDeleting(null);
  }

  return (
    <>
      <section className="admin-glass-card flex flex-wrap items-center justify-between gap-3 rounded-2xl p-4">
        <ModerationStatusFilter
          value={filter}
          onChange={changeFilter}
          pendingCount={data?.pending_count}
          approvedCount={data?.approved_count}
        />
        <div className="relative w-full max-w-56">
          <SearchIcon className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            className="pl-8"
            placeholder="搜索昵称、邮箱或内容"
            value={searchInput}
            onChange={(event) => setSearchInput(event.target.value)}
          />
        </div>
      </section>

      {selection.selected.size > 0 ? (
        <ModerationBatchBar
          selectedCount={selection.selected.size}
          allSelected={selection.allSelected}
          onToggleAll={(checked) => selection.toggleAll(checked)}
          pending={batchGuestbook.isPending}
          onApprove={() => void handleBatch("approve")}
          onReject={() => void handleBatch("reject")}
          onDelete={() => setBatchDeleting(true)}
        />
      ) : null}

      <AdminQueryState
        query={guestbookQuery}
        loading={
          <div className="flex flex-col gap-3">
            {Array.from({ length: 4 }).map((_, index) => (
              <Skeleton key={index} className="h-32 rounded-2xl" />
            ))}
          </div>
        }
        errorTitle="留言加载失败"
        isEmpty={!data || data.items.length === 0}
        empty={
          <section className="admin-glass-card rounded-2xl p-5 sm:p-6">
            <AdminEmptyState
              icon={<MessagesSquareIcon />}
              title={filter === "pending" ? "没有待审核的留言" : "没有符合条件的留言"}
              description="访客在前台留言板提交留言后会出现在这里。"
            />
          </section>
        }
      >
        {data ? (
          <>
          <div className="flex items-center gap-2 px-1">
            <Checkbox
              checked={selection.allSelected}
              onCheckedChange={(checked) => selection.toggleAll(Boolean(checked))}
              aria-label="全选当前页"
            />
            <span className="text-xs text-muted-foreground">
              全选当前页 · 共 {data.total} 条
            </span>
          </div>
          <div className="flex flex-col gap-3">
            {data.items.map((message) => (
              <ModerationCard
                key={message.id}
                noun="留言"
                item={message}
                selected={selection.selected.has(message.id)}
                onSelectedChange={(checked) => selection.toggleSelected(message.id, checked)}
                moderatePending={moderate.isPending}
                onApprove={() => void setStatus(message, "approved")}
                onReject={() => void setStatus(message, "rejected")}
                onReply={() => {
                  setReplying(message);
                  setReplyText("");
                }}
                onDelete={() => setDeleting(message)}
              />
            ))}
          </div>
          <AdminPager
            page={page}
            pages={Math.max(1, Math.ceil(data.total / PAGE_SIZE))}
            total={data.total}
            onPage={changePage}
          />
          </>
        ) : null}
      </AdminQueryState>

      <ReplyDialog
        open={Boolean(replying)}
        onOpenChange={(open) => {
          if (!open) {
            setReplying(null);
            setReplyText("");
          }
        }}
        title="回复留言"
        fieldId="guestbook-reply-content"
        label="回复内容"
        targetName={replying?.author_name ?? ""}
        targetContent={replying?.content ?? ""}
        value={replyText}
        onValueChange={setReplyText}
        onClear={() => setReplyText("")}
        pending={replyGuestbook.isPending}
        onSubmit={() => void handleReply()}
      />

      <ConfirmDialog
        open={Boolean(deleting)}
        onOpenChange={(open) => !open && setDeleting(null)}
        title="删除留言"
        description={`确定删除 ${deleting?.author_name ?? ""} 的这条留言吗？其下的回复也会被删除。`}
        confirmLabel="删除留言"
        pending={deleteGuestbook.isPending}
        onConfirm={() => void handleDelete()}
      />

      <ConfirmDialog
        open={batchDeleting}
        onOpenChange={setBatchDeleting}
        title="批量删除留言"
        description={`确定删除选中的 ${selection.selected.size} 条留言吗？其下的回复也会一并删除。`}
        confirmLabel="批量删除"
        pending={batchGuestbook.isPending}
        onConfirm={() => void handleBatch("delete")}
      />
    </>
  );
}
