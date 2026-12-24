"use client";

import { ExternalLinkIcon, MessageSquareIcon, SearchIcon } from "lucide-react";
import Link from "next/link";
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
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { toast } from "@/components/ui/toast";
import {
  useAdminComments,
  useBatchComments,
  useDeleteComment,
  useModerateComment,
  useReplyComment,
  type CommentAdmin,
} from "@/hooks/use-comments";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { useItemSelection } from "@/hooks/use-item-selection";
import { useAdminPosts } from "@/hooks/use-posts";
import { runAdminAction } from "@/lib/admin-actions";

const PAGE_SIZE = 20;

export function AdminCommentsView() {
  const [filter, setFilter] = useState<ModerationFilter>("pending");
  const [page, setPage] = useState(1);
  const [searchInput, setSearchInput] = useState("");
  const search = useDebouncedValue(searchInput, 300).trim();
  const [postId, setPostId] = useState("all");
  const [replying, setReplying] = useState<CommentAdmin | null>(null);
  const [replyText, setReplyText] = useState("");
  const [deleting, setDeleting] = useState<CommentAdmin | null>(null);
  const [batchDeleting, setBatchDeleting] = useState(false);

  const [appliedSearch, setAppliedSearch] = useState(search);
  if (search !== appliedSearch) {
    setAppliedSearch(search);
    setPage(1);
  }

  const commentsQuery = useAdminComments({
    status: filter === "all" ? "" : filter,
    postId: postId === "all" ? undefined : postId,
    q: search,
    page,
    pageSize: PAGE_SIZE,
  });
  const postsQuery = useAdminPosts({ page: 1, pageSize: 50, sort: "updated" });
  const moderate = useModerateComment();
  const replyComment = useReplyComment();
  const deleteComment = useDeleteComment();
  const batchComments = useBatchComments();

  const data = commentsQuery.data;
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

  function changePost(value: string) {
    setPostId(value);
    setPage(1);
    selection.clear();
  }

  function changePage(next: number) {
    setPage(next);
    selection.clear();
  }

  async function handleBatch(action: "approve" | "reject" | "delete") {
    const ids = Array.from(selection.selected);
    if (ids.length === 0) return;
    const result = await runAdminAction(
      () => batchComments.mutateAsync({ ids, action }),
      {
        success: (r) => `已处理 ${r.updated} 条评论`,
        errorTitle: "批量操作失败",
      }
    );
    if (result.ok) {
      selection.clear();
      if (action === "delete") setBatchDeleting(false);
    }
  }

  async function setStatus(
    comment: CommentAdmin,
    status: "approved" | "pending" | "rejected"
  ) {
    await runAdminAction(
      () => moderate.mutateAsync({ id: comment.id, status }),
      {
        success:
          status === "approved"
            ? "评论已通过"
            : status === "rejected"
              ? "评论已拒绝"
              : "评论已移回待审核",
        errorTitle: "操作失败",
      }
    );
  }

  async function handleReply() {
    if (!replying) return;
    if (!replyText.trim()) {
      toast.add({ title: "请填写回复内容", type: "error" });
      return;
    }
    const result = await runAdminAction(
      () => replyComment.mutateAsync({ id: replying.id, content: replyText.trim() }),
      {
        success: "回复已发布",
        successDescription: () => "作者回复会直接显示在前台。",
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
      () => deleteComment.mutateAsync(deleting.id),
      {
        success: "评论已删除",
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
        <div className="flex flex-wrap items-center gap-2">
          <Select value={postId} onValueChange={(value) => changePost(String(value ?? "all"))}>
            <SelectTrigger className="w-40">
              <SelectValue>
                {postId === "all"
                  ? "全部文章"
                  : (postsQuery.data?.items ?? []).find((post) => post.id === postId)
                      ?.title ?? "全部文章"}
              </SelectValue>
            </SelectTrigger>
            <SelectContent>
              <SelectGroup>
                <SelectItem value="all">全部文章</SelectItem>
                {(postsQuery.data?.items ?? []).map((post) => (
                  <SelectItem key={post.id} value={post.id}>
                    {post.title}
                  </SelectItem>
                ))}
              </SelectGroup>
            </SelectContent>
          </Select>
          <div className="relative w-44">
            <SearchIcon className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              className="pl-8"
              placeholder="搜索昵称、邮箱或内容"
              value={searchInput}
              onChange={(event) => setSearchInput(event.target.value)}
            />
          </div>
        </div>
      </section>

      {selection.selected.size > 0 ? (
        <ModerationBatchBar
          selectedCount={selection.selected.size}
          allSelected={selection.allSelected}
          onToggleAll={(checked) => selection.toggleAll(checked)}
          pending={batchComments.isPending}
          onApprove={() => void handleBatch("approve")}
          onReject={() => void handleBatch("reject")}
          onDelete={() => setBatchDeleting(true)}
        />
      ) : null}

      <AdminQueryState
        query={commentsQuery}
        loading={
          <div className="flex flex-col gap-3">
            {Array.from({ length: 4 }).map((_, index) => (
              <Skeleton key={index} className="h-32 rounded-2xl" />
            ))}
          </div>
        }
        errorTitle="评论加载失败"
        isEmpty={!data || data.items.length === 0}
        empty={
          <section className="admin-glass-card rounded-2xl p-5 sm:p-6">
            <AdminEmptyState
              icon={<MessageSquareIcon />}
              title={filter === "pending" ? "没有待审核的评论" : "没有符合条件的评论"}
              description="访客在文章下提交评论后会出现在这里。"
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
              全选当前页 · 当前筛选共 {data.total} 条留言/评论
            </span>
          </div>
          <div className="flex flex-col gap-3">
            {data.items.map((comment) => (
              <ModerationCard
                key={comment.id}
                item={comment}
                selected={selection.selected.has(comment.id)}
                onSelectedChange={(checked) => selection.toggleSelected(comment.id, checked)}
                moderatePending={moderate.isPending}
                onApprove={() => void setStatus(comment, "approved")}
                onReject={() => void setStatus(comment, "rejected")}
                onReply={() => {
                  setReplying(comment);
                  setReplyText("");
                }}
                onDelete={() => setDeleting(comment)}
                footer={
                  <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-border pt-3 text-xs text-muted-foreground">
                    <span>来自文章</span>
                    <Link
                      href={`/post/${comment.post_slug}#comments`}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 font-medium text-primary hover:underline"
                    >
                      《{comment.post_title}》
                      <ExternalLinkIcon className="size-3" />
                    </Link>
                  </div>
                }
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
        title="回复评论"
        fieldId="comment-reply-content"
        label="回复内容"
        targetName={replying?.author_name ?? ""}
        targetContent={replying?.content ?? ""}
        value={replyText}
        onValueChange={setReplyText}
        onClear={() => setReplyText("")}
        pending={replyComment.isPending}
        onSubmit={() => void handleReply()}
      />

      <ConfirmDialog
        open={Boolean(deleting)}
        onOpenChange={(open) => !open && setDeleting(null)}
        title="删除评论"
        description={`确定删除 ${deleting?.author_name ?? ""} 的这条评论吗？其下的回复也会被删除。`}
        confirmLabel="删除评论"
        pending={deleteComment.isPending}
        onConfirm={() => void handleDelete()}
      />

      <ConfirmDialog
        open={batchDeleting}
        onOpenChange={setBatchDeleting}
        title="批量删除评论"
        description={`确定删除选中的 ${selection.selected.size} 条评论吗？其下的回复也会一并删除。`}
        confirmLabel="批量删除"
        pending={batchComments.isPending}
        onConfirm={() => void handleBatch("delete")}
      />
    </>
  );
}
