"use client";

import { RotateCcwIcon, Trash2Icon } from "lucide-react";
import { useState } from "react";

import { ConfirmDialog } from "@/components/admin/confirm-dialog";
import { AdminPager } from "@/components/admin/media-picker-dialog";
import { AdminPageActions } from "@/components/admin/page-actions";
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
  useAdminPosts,
  useDeletePostPermanently,
  useEmptyTrash,
  useRestorePost,
  type PostAdminListItem,
} from "@/hooks/use-posts";
import { formatDateTime } from "@/lib/format";
import { POST_STATUS_LABEL, POST_VISIBILITY_LABEL } from "@/lib/labels";

const PAGE_SIZE = 10;

export function AdminTrashView() {
  const [page, setPage] = useState(1);
  const [permanentTarget, setPermanentTarget] = useState<PostAdminListItem | null>(null);
  const [emptying, setEmptying] = useState(false);

  const postsQuery = useAdminPosts({ page, pageSize: PAGE_SIZE, deleted: true });
  const restorePost = useRestorePost();
  const deleteForever = useDeletePostPermanently();
  const emptyTrash = useEmptyTrash();

  const data = postsQuery.data;

  async function handleRestore(post: PostAdminListItem) {
    try {
      await restorePost.mutateAsync(post.id);
      toast.add({ title: "文章已恢复", description: post.title, type: "success" });
    } catch (error) {
      toast.add({
        title: "恢复失败",
        description: (error as Error).message,
        type: "error",
      });
    }
  }

  async function handlePermanentDelete() {
    if (!permanentTarget) return;
    try {
      await deleteForever.mutateAsync(permanentTarget.id);
      toast.add({
        title: "已彻底删除",
        description: permanentTarget.title,
        type: "success",
      });
      setPermanentTarget(null);
    } catch (error) {
      toast.add({
        title: "删除失败",
        description: (error as Error).message,
        type: "error",
      });
    }
  }

  async function handleEmpty() {
    try {
      const result = await emptyTrash.mutateAsync();
      toast.add({
        title: `已清空回收站（${result.updated} 篇）`,
        type: "success",
      });
      setEmptying(false);
      setPage(1);
    } catch (error) {
      toast.add({
        title: "清空失败",
        description: (error as Error).message,
        type: "error",
      });
    }
  }

  return (
    <>
      <AdminPageActions>
        <Button
          variant="outline"
          className="text-destructive hover:text-destructive"
          disabled={!data || data.total === 0 || emptyTrash.isPending}
          onClick={() => setEmptying(true)}
        >
          <Trash2Icon data-icon="inline-start" />
          清空回收站
        </Button>
      </AdminPageActions>

      <section className="admin-glass-card overflow-hidden rounded-2xl">
        {postsQuery.isPending ? (
          <div className="flex flex-col gap-2 p-4">
            {Array.from({ length: 4 }).map((_, index) => (
              <Skeleton key={index} className="h-12 rounded-lg" />
            ))}
          </div>
        ) : postsQuery.isError ? (
          <div className="p-4">
            <Alert variant="destructive">
              <AlertTitle>回收站加载失败</AlertTitle>
              <AlertDescription>{(postsQuery.error as Error).message}</AlertDescription>
            </Alert>
          </div>
        ) : !data || data.items.length === 0 ? (
          <Empty className="border-0 py-12">
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <Trash2Icon />
              </EmptyMedia>
              <EmptyTitle>回收站是空的</EmptyTitle>
              <EmptyDescription>删除的文章会先移到这里，可以恢复或彻底删除。</EmptyDescription>
            </EmptyHeader>
          </Empty>
        ) : (
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>标题</TableHead>
                  <TableHead>状态</TableHead>
                  <TableHead>可见性</TableHead>
                  <TableHead>删除时间</TableHead>
                  <TableHead className="w-36 text-right">操作</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.items.map((post) => (
                  <TableRow key={post.id}>
                    <TableCell className="max-w-[360px]">
                      <div className="flex flex-col gap-0.5">
                        <span className="truncate font-medium">{post.title}</span>
                        <span className="truncate font-mono text-[11px] text-muted-foreground">
                          /{post.slug}
                        </span>
                      </div>
                    </TableCell>
                    <TableCell>
                      <Badge variant="secondary">{POST_STATUS_LABEL[post.status]}</Badge>
                    </TableCell>
                    <TableCell>
                      <Badge variant="outline">
                        {POST_VISIBILITY_LABEL[post.visibility]}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-xs whitespace-nowrap text-muted-foreground">
                      {post.deleted_at ? formatDateTime(post.deleted_at) : "—"}
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center justify-end gap-1">
                        <Button
                          variant="outline"
                          size="sm"
                          aria-label={`恢复 ${post.title}`}
                          disabled={restorePost.isPending}
                          onClick={() => void handleRestore(post)}
                        >
                          <RotateCcwIcon data-icon="inline-start" />
                          恢复
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          className="text-destructive hover:text-destructive"
                          aria-label={`彻底删除 ${post.title}`}
                          onClick={() => setPermanentTarget(post)}
                        >
                          <Trash2Icon data-icon="inline-start" />
                          彻底删除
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
        open={Boolean(permanentTarget)}
        onOpenChange={(open) => {
          if (!open) setPermanentTarget(null);
        }}
        title="彻底删除文章"
        description={`确定彻底删除「${permanentTarget?.title ?? ""}」吗？文章下的评论、点赞、版本记录与阅读统计会一并删除，且无法恢复。`}
        confirmLabel="彻底删除"
        pending={deleteForever.isPending}
        onConfirm={() => void handlePermanentDelete()}
      />

      <ConfirmDialog
        open={emptying}
        onOpenChange={setEmptying}
        title="清空回收站"
        description={`确定彻底删除回收站中的 ${data?.total ?? 0} 篇文章吗？此操作无法恢复。`}
        confirmLabel="清空回收站"
        pending={emptyTrash.isPending}
        onConfirm={() => void handleEmpty()}
      />
    </>
  );
}
