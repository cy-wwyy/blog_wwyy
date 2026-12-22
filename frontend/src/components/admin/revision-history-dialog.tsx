"use client";

import { HistoryIcon, RotateCcwIcon } from "lucide-react";
import { useState } from "react";

import { ConfirmDialog } from "@/components/admin/confirm-dialog";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from "@/components/ui/empty";
import { Skeleton } from "@/components/ui/skeleton";
import { toast } from "@/components/ui/toast";
import {
  useEntityRevisions,
  useRestoreEntityRevision,
  type RevisionEntityType,
} from "@/hooks/use-revisions";
import { formatDateTime } from "@/lib/format";

const ENTITY_LABELS: Record<RevisionEntityType, string> = {
  page: "页面",
  memo: "闪念",
  album: "相册",
  shelf: "书影条目",
};

function summarizeSnapshot(
  entityType: RevisionEntityType,
  snapshot: Record<string, unknown>
): { heading: string; detail: string } {
  if (entityType === "page") {
    return {
      heading: String(snapshot.title ?? "未命名页面"),
      detail: `正文 ${String(snapshot.content ?? "").length} 字 · ${
        snapshot.is_published ? "已发布" : "隐藏"
      }`,
    };
  }
  if (entityType === "memo") {
    const content = String(snapshot.content ?? "").replace(/\s+/g, " ");
    return {
      heading: content.slice(0, 60) + (content.length > 60 ? "…" : ""),
      detail: snapshot.is_published ? "已发布" : "草稿",
    };
  }
  if (entityType === "album") {
    const photos = Array.isArray(snapshot.photos) ? snapshot.photos.length : 0;
    return {
      heading: String(snapshot.title ?? "未命名相册"),
      detail: `${String(snapshot.slug ?? "")} · ${photos} 张照片${
        snapshot.description ? ` · ${String(snapshot.description).slice(0, 40)}` : ""
      }`,
    };
  }
  const parts = [
    snapshot.creator ? String(snapshot.creator) : "",
    snapshot.rating ? `${snapshot.rating}/10` : "",
    snapshot.status ? String(snapshot.status) : "",
  ].filter(Boolean);
  return {
    heading: String(snapshot.title ?? "未命名条目"),
    detail: parts.join(" · ") || "无评分",
  };
}

export function RevisionHistoryDialog({
  open,
  onOpenChange,
  entityType,
  entityId,
  entityTitle,
  onRestored,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  entityType: RevisionEntityType;
  entityId: string | null;
  entityTitle: string;
  onRestored?: () => void;
}) {
  const revisionsQuery = useEntityRevisions(
    entityType,
    entityId ?? undefined,
    open && Boolean(entityId)
  );
  const restoreRevision = useRestoreEntityRevision(entityType, entityId ?? undefined);
  const [restoringId, setRestoringId] = useState<string | null>(null);

  async function handleRestore() {
    if (!restoringId) return;
    try {
      await restoreRevision.mutateAsync(restoringId);
      toast.add({
        title: "已恢复历史版本",
        description: "恢复前的当前内容已自动保存为新版本",
        type: "success",
      });
      setRestoringId(null);
      onRestored?.();
    } catch (error) {
      toast.add({
        title: "恢复失败",
        description: (error as Error).message,
        type: "error",
      });
    }
  }

  const revisions = revisionsQuery.data?.items ?? [];

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>
              <HistoryIcon className="mr-1 inline size-4" aria-hidden="true" />
              历史版本 · {entityTitle}
            </DialogTitle>
            <DialogDescription>
              {ENTITY_LABELS[entityType]}最近保存的 {revisions.length} 个历史版本（最多保留 20 个）。
            </DialogDescription>
          </DialogHeader>
          <div className="flex max-h-[60vh] flex-col gap-2 overflow-y-auto pr-1">
            {revisionsQuery.isPending ? (
              <>
                <Skeleton className="h-16 rounded-xl" />
                <Skeleton className="h-16 rounded-xl" />
                <Skeleton className="h-16 rounded-xl" />
              </>
            ) : revisionsQuery.isError ? (
              <Alert variant="destructive">
                <AlertTitle>历史版本加载失败</AlertTitle>
                <AlertDescription>
                  {(revisionsQuery.error as Error).message}
                </AlertDescription>
              </Alert>
            ) : revisions.length === 0 ? (
              <Empty className="border-0 py-8">
                <EmptyHeader>
                  <EmptyTitle>还没有历史版本</EmptyTitle>
                  <EmptyDescription>修改并保存后，旧内容会自动记录在这里。</EmptyDescription>
                </EmptyHeader>
              </Empty>
            ) : (
              revisions.map((revision) => {
                const summary = summarizeSnapshot(entityType, revision.snapshot);
                return (
                  <div
                    key={revision.id}
                    className="flex items-start justify-between gap-3 rounded-xl border border-border p-3"
                  >
                    <div className="flex min-w-0 flex-col gap-0.5">
                      <span className="truncate text-sm font-medium">
                        {summary.heading}
                      </span>
                      <span className="truncate text-xs text-muted-foreground">
                        {summary.detail}
                      </span>
                      <span className="text-[11px] text-muted-foreground">
                        {formatDateTime(revision.created_at)}
                      </span>
                    </div>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={restoreRevision.isPending}
                      onClick={() => setRestoringId(revision.id)}
                    >
                      <RotateCcwIcon data-icon="inline-start" />
                      恢复
                    </Button>
                  </div>
                );
              })
            )}
          </div>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={Boolean(restoringId)}
        onOpenChange={(next) => !next && setRestoringId(null)}
        title="恢复历史版本"
        description="确定用这个历史版本覆盖当前内容吗？当前内容会先保存为一个新的历史版本。"
        confirmLabel="恢复此版本"
        pending={restoreRevision.isPending}
        onConfirm={() => void handleRestore()}
      />
    </>
  );
}
