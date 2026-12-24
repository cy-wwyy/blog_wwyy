"use client";

import { HistoryIcon, XIcon } from "lucide-react";
import { useState } from "react";

import { ConfirmDialog } from "@/components/admin/confirm-dialog";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import { toast } from "@/components/ui/toast";
import {
  usePostRevisions,
  useRestoreRevision,
  type PostAdminDetail,
  type PostRevision,
} from "@/hooks/use-posts";
import { formatDateTime } from "@/lib/format";

export function PostRevisionSheet({
  open,
  onOpenChange,
  postId,
  onRestored,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  postId?: string;
  onRestored: (data: PostAdminDetail) => void;
}) {
  const revisionsQuery = usePostRevisions(postId, open);
  const restoreRevision = useRestoreRevision(postId ?? "");
  const [expandedRevisionId, setExpandedRevisionId] = useState<string | null>(null);
  const [restoring, setRestoring] = useState<PostRevision | null>(null);

  async function handleRestore() {
    if (!restoring || !postId) return;
    try {
      const updated = await restoreRevision.mutateAsync(restoring.id);
      onRestored(updated);
      toast.add({
        title: "已恢复历史版本",
        description: `内容已恢复为 ${formatDateTime(restoring.created_at)} 的版本`,
        type: "success",
      });
      setRestoring(null);
      onOpenChange(false);
    } catch (error) {
      toast.add({ title: "恢复失败", description: (error as Error).message, type: "error" });
    }
  }

  return (
    <>
      <Sheet open={open} onOpenChange={onOpenChange}>
        <SheetContent
          side="right"
          showCloseButton={false}
          className="gap-0 p-0 data-[side=right]:w-[min(30rem,94vw)] data-[side=right]:sm:max-w-xl"
        >
          <SheetHeader className="border-b border-border px-4 py-3.5 pr-12">
            <SheetTitle>历史版本</SheetTitle>
            <SheetDescription>
              修改已发布文章或恢复旧版本时会自动留下快照，每篇文章最多保留 20 个版本。
            </SheetDescription>
          </SheetHeader>
          <SheetClose
            render={
              <Button
                variant="ghost"
                size="icon-sm"
                aria-label="关闭历史版本"
                className="absolute top-2.5 right-3"
              />
            }
          >
            <XIcon />
          </SheetClose>
          <div className="flex-1 overflow-y-auto p-4">
            {revisionsQuery.isPending ? (
              <div className="flex flex-col gap-2">
                {Array.from({ length: 4 }).map((_, index) => (
                  <Skeleton key={index} className="h-20 rounded-xl" />
                ))}
              </div>
            ) : revisionsQuery.isError ? (
              <Alert variant="destructive">
                <AlertTitle>历史版本加载失败</AlertTitle>
                <AlertDescription>
                  {(revisionsQuery.error as Error).message}
                </AlertDescription>
              </Alert>
            ) : (revisionsQuery.data?.items ?? []).length === 0 ? (
              <Empty className="border-0 py-10">
                <EmptyHeader>
                  <EmptyMedia variant="icon">
                    <HistoryIcon />
                  </EmptyMedia>
                  <EmptyTitle>还没有历史版本</EmptyTitle>
                  <EmptyDescription>
                    保存对已发布文章的修改后，这里会出现可恢复的旧版本。
                  </EmptyDescription>
                </EmptyHeader>
              </Empty>
            ) : (
              <div className="flex flex-col gap-3">
                {(revisionsQuery.data?.items ?? []).map((revision) => {
                  const expanded = expandedRevisionId === revision.id;
                  return (
                    <article
                      key={revision.id}
                      className="admin-glass-card rounded-xl p-3.5"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-medium">{revision.title}</p>
                          <p className="text-xs text-muted-foreground">
                            {formatDateTime(revision.created_at)}
                          </p>
                        </div>
                        <div className="flex items-center gap-1">
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            onClick={() =>
                              setExpandedRevisionId((current) =>
                                current === revision.id ? null : revision.id
                              )
                            }
                          >
                            {expanded ? "收起" : "查看"}
                          </Button>
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => setRestoring(revision)}
                          >
                            恢复
                          </Button>
                        </div>
                      </div>
                      {revision.summary ? (
                        <p className="mt-2 line-clamp-2 text-xs text-muted-foreground">
                          {revision.summary}
                        </p>
                      ) : null}
                      {expanded ? (
                        <pre className="mt-3 max-h-64 overflow-auto rounded-lg bg-muted p-3 text-xs leading-relaxed whitespace-pre-wrap">
                          {revision.content}
                        </pre>
                      ) : null}
                    </article>
                  );
                })}
              </div>
            )}
          </div>
        </SheetContent>
      </Sheet>

      <ConfirmDialog
        open={Boolean(restoring)}
        onOpenChange={(next) => !next && setRestoring(null)}
        title="恢复历史版本"
        description={`将文章内容恢复为 ${restoring ? formatDateTime(restoring.created_at) : ""} 的版本吗？当前内容会先自动另存为一个历史版本。`}
        confirmLabel="恢复此版本"
        pending={restoreRevision.isPending}
        onConfirm={() => void handleRestore()}
      />
    </>
  );
}
