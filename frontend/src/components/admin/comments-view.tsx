"use client";

import {
  CheckIcon,
  ExternalLinkIcon,
  MessageSquareIcon,
  ReplyIcon,
  SearchIcon,
  Trash2Icon,
  XIcon,
} from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";

import { ConfirmDialog } from "@/components/admin/confirm-dialog";
import { AdminPager } from "@/components/admin/media-picker-dialog";
import { ReplyTemplates } from "@/components/admin/reply-templates";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field";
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
import { Spinner } from "@/components/ui/spinner";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "@/components/ui/toast";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import {
  useAdminComments,
  useBatchComments,
  useDeleteComment,
  useModerateComment,
  useReplyComment,
  type CommentAdmin,
} from "@/hooks/use-comments";
import { useAdminPosts } from "@/hooks/use-posts";
import { formatDateTime } from "@/lib/format";
import { COMMENT_STATUS_LABEL } from "@/lib/labels";

type Filter = "pending" | "approved" | "rejected" | "all";

const PAGE_SIZE = 20;

export function AdminCommentsView() {
  const [filter, setFilter] = useState<Filter>("pending");
  const [page, setPage] = useState(1);
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [postId, setPostId] = useState("all");
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [replying, setReplying] = useState<CommentAdmin | null>(null);
  const [replyText, setReplyText] = useState("");
  const [deleting, setDeleting] = useState<CommentAdmin | null>(null);
  const [batchDeleting, setBatchDeleting] = useState(false);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setSearch(searchInput.trim());
      setPage(1);
      setSelected(new Set());
    }, 300);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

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
  const allSelected = items.length > 0 && items.every((item) => selected.has(item.id));

  function changePage(next: number) {
    setPage(next);
    setSelected(new Set());
  }

  function toggleSelected(id: string, checked: boolean) {
    setSelected((current) => {
      const next = new Set(current);
      if (checked) next.add(id);
      else next.delete(id);
      return next;
    });
  }

  function toggleAll(checked: boolean) {
    setSelected(checked ? new Set(items.map((item) => item.id)) : new Set());
  }

  async function handleBatch(action: "approve" | "reject" | "delete") {
    const ids = Array.from(selected);
    if (ids.length === 0) return;
    try {
      const result = await batchComments.mutateAsync({ ids, action });
      toast.add({ title: `已处理 ${result.updated} 条评论`, type: "success" });
      setSelected(new Set());
      if (action === "delete") setBatchDeleting(false);
    } catch (error) {
      toast.add({ title: "批量操作失败", description: (error as Error).message, type: "error" });
    }
  }

  async function setStatus(comment: CommentAdmin, status: "approved" | "pending" | "rejected") {
    try {
      await moderate.mutateAsync({ id: comment.id, status });
      toast.add({
        title: status === "approved" ? "评论已通过" : status === "rejected" ? "评论已拒绝" : "评论已移回待审核",
        type: "success",
      });
    } catch (error) {
      toast.add({ title: "操作失败", description: (error as Error).message, type: "error" });
    }
  }

  async function handleReply() {
    if (!replying) return;
    if (!replyText.trim()) {
      toast.add({ title: "请填写回复内容", type: "error" });
      return;
    }
    try {
      await replyComment.mutateAsync({ id: replying.id, content: replyText.trim() });
      toast.add({ title: "回复已发布", description: "作者回复会直接显示在前台。", type: "success" });
      setReplying(null);
      setReplyText("");
    } catch (error) {
      toast.add({ title: "回复失败", description: (error as Error).message, type: "error" });
    }
  }

  async function handleDelete() {
    if (!deleting) return;
    try {
      await deleteComment.mutateAsync(deleting.id);
      toast.add({ title: "评论已删除", type: "success" });
      setDeleting(null);
    } catch (error) {
      toast.add({ title: "删除失败", description: (error as Error).message, type: "error" });
    }
  }

  return (
    <>
      <section className="admin-glass-card flex flex-wrap items-center justify-between gap-3 rounded-2xl p-4">
        <ToggleGroup
          variant="outline"
          size="sm"
          spacing={0}
          value={[filter]}
          onValueChange={(value) => {
            const next = value[0];
            if (next === "pending" || next === "approved" || next === "rejected" || next === "all") {
              setFilter(next);
              setPage(1);
              setSelected(new Set());
            }
          }}
        >
          <ToggleGroupItem value="pending">
            待审核{data ? ` (${data.pending_count})` : ""}
          </ToggleGroupItem>
          <ToggleGroupItem value="approved">
            已通过{data ? ` (${data.approved_count})` : ""}
          </ToggleGroupItem>
          <ToggleGroupItem value="rejected">已拒绝</ToggleGroupItem>
          <ToggleGroupItem value="all">全部</ToggleGroupItem>
        </ToggleGroup>
        <div className="flex flex-wrap items-center gap-2">
          <Select
            value={postId}
            onValueChange={(value) => {
              setPostId(String(value ?? "all"));
              setPage(1);
              setSelected(new Set());
            }}
          >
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

      {selected.size > 0 ? (
        <section className="admin-glass-card flex flex-wrap items-center gap-2 rounded-2xl p-3">
          <Checkbox
            checked={allSelected}
            onCheckedChange={(checked) => toggleAll(Boolean(checked))}
            aria-label="全选当前页"
          />
          <span className="text-sm text-muted-foreground">已选 {selected.size} 条</span>
          <Button
            size="sm"
            variant="outline"
            disabled={batchComments.isPending}
            onClick={() => void handleBatch("approve")}
          >
            <CheckIcon data-icon="inline-start" />
            批量通过
          </Button>
          <Button
            size="sm"
            variant="outline"
            disabled={batchComments.isPending}
            onClick={() => void handleBatch("reject")}
          >
            <XIcon data-icon="inline-start" />
            批量拒绝
          </Button>
          <Button
            size="sm"
            variant="outline"
            className="text-destructive hover:text-destructive"
            disabled={batchComments.isPending}
            onClick={() => setBatchDeleting(true)}
          >
            <Trash2Icon data-icon="inline-start" />
            批量删除
          </Button>
        </section>
      ) : null}

      {commentsQuery.isPending ? (
        <div className="flex flex-col gap-3">
          {Array.from({ length: 4 }).map((_, index) => (
            <Skeleton key={index} className="h-32 rounded-2xl" />
          ))}
        </div>
      ) : commentsQuery.isError ? (
        <Alert variant="destructive">
          <AlertTitle>评论加载失败</AlertTitle>
          <AlertDescription>{(commentsQuery.error as Error).message}</AlertDescription>
        </Alert>
      ) : !data || data.items.length === 0 ? (
        <section className="admin-glass-card rounded-2xl p-5 sm:p-6">
          <Empty className="border-0 py-12">
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <MessageSquareIcon />
              </EmptyMedia>
              <EmptyTitle>
                {filter === "pending" ? "没有待审核的评论" : "没有符合条件的评论"}
              </EmptyTitle>
              <EmptyDescription>访客在文章下提交评论后会出现在这里。</EmptyDescription>
            </EmptyHeader>
          </Empty>
        </section>
      ) : (
        <>
          <div className="flex items-center gap-2 px-1">
            <Checkbox
              checked={allSelected}
              onCheckedChange={(checked) => toggleAll(Boolean(checked))}
              aria-label="全选当前页"
            />
            <span className="text-xs text-muted-foreground">
              全选当前页 · 当前筛选共 {data.total} 条留言/评论
            </span>
          </div>
          <div className="flex flex-col gap-3">
            {data.items.map((comment) => (
              <article key={comment.id} className="admin-glass-card rounded-2xl p-4 sm:p-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <Checkbox
                      checked={selected.has(comment.id)}
                      onCheckedChange={(checked) =>
                        toggleSelected(comment.id, Boolean(checked))
                      }
                      aria-label={`选择 ${comment.author_name} 的评论`}
                    />
                    <span className="admin-quick-icon grid size-9 shrink-0 place-items-center rounded-full text-sm font-semibold">
                      {comment.author_name.slice(0, 1).toUpperCase()}
                    </span>
                    <div className="flex flex-col">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-semibold">{comment.author_name}</span>
                        {comment.is_author ? <Badge>博主</Badge> : null}
                        <Badge
                          variant={
                            comment.status === "approved"
                              ? "default"
                              : comment.status === "pending"
                                ? "secondary"
                                : "outline"
                          }
                        >
                          {COMMENT_STATUS_LABEL[comment.status]}
                        </Badge>
                        {comment.parent_author_name ? (
                          <span className="text-xs text-muted-foreground">
                            回复 @{comment.parent_author_name}
                          </span>
                        ) : null}
                      </div>
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-muted-foreground">
                        <span>{comment.author_email || "未填写邮箱"}</span>
                        {comment.author_website ? (
                          <a
                            href={comment.author_website}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-primary hover:underline"
                          >
                            {comment.author_website.replace(/^https?:\/\//, "")}
                            <ExternalLinkIcon className="size-3" />
                          </a>
                        ) : null}
                        <span>{formatDateTime(comment.created_at)}</span>
                        {comment.like_count > 0 ? <span>{comment.like_count} 个赞</span> : null}
                      </div>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {comment.status !== "approved" ? (
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={moderate.isPending}
                        onClick={() => void setStatus(comment, "approved")}
                      >
                        <CheckIcon data-icon="inline-start" />
                        通过
                      </Button>
                    ) : null}
                    {comment.status !== "rejected" ? (
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={moderate.isPending}
                        onClick={() => void setStatus(comment, "rejected")}
                      >
                        <XIcon data-icon="inline-start" />
                        拒绝
                      </Button>
                    ) : null}
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        setReplying(comment);
                        setReplyText("");
                      }}
                    >
                      <ReplyIcon data-icon="inline-start" />
                      回复
                    </Button>
                    <Button
                      size="icon-sm"
                      variant="ghost"
                      className="text-destructive hover:text-destructive"
                      aria-label="删除评论"
                      onClick={() => setDeleting(comment)}
                    >
                      <Trash2Icon data-icon="inline-start" />
                    </Button>
                  </div>
                </div>

                <p className="mt-3 text-sm leading-relaxed whitespace-pre-wrap">
                  {comment.content}
                </p>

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
              </article>
            ))}
          </div>
          <AdminPager
            page={page}
            pages={Math.max(1, Math.ceil(data.total / PAGE_SIZE))}
            total={data.total}
            onPage={changePage}
          />
        </>
      )}

      <Dialog
        open={Boolean(replying)}
        onOpenChange={(open) => {
          if (!open) {
            setReplying(null);
            setReplyText("");
          }
        }}
      >
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>回复评论</DialogTitle>
            <DialogDescription>
              回复 @{replying?.author_name}：{replying?.content.slice(0, 80)}
              {(replying?.content.length ?? 0) > 80 ? "…" : ""}
            </DialogDescription>
          </DialogHeader>
          <FieldGroup>
            <Field>
              <FieldLabel htmlFor="comment-reply-content">回复内容</FieldLabel>
              <ReplyTemplates currentText={replyText} onPick={setReplyText} />
              <Textarea
                id="comment-reply-content"
                value={replyText}
                onChange={(event) => setReplyText(event.target.value)}
                rows={4}
                placeholder="写下你的回复…"
                autoFocus
              />
            </Field>
          </FieldGroup>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setReplyText("")}>
              清空
            </Button>
            <Button type="button" disabled={replyComment.isPending} onClick={() => void handleReply()}>
              {replyComment.isPending ? <Spinner data-icon="inline-start" /> : null}
              发布回复
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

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
        description={`确定删除选中的 ${selected.size} 条评论吗？其下的回复也会一并删除。`}
        confirmLabel="批量删除"
        pending={batchComments.isPending}
        onConfirm={() => void handleBatch("delete")}
      />
    </>
  );
}
