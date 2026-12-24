"use client";

/* eslint-disable @next/next/no-img-element */

import {
  HistoryIcon,
  ImagesIcon,
  PencilIcon,
  PlusIcon,
  Trash2Icon,
} from "lucide-react";
import Link from "next/link";
import { useState } from "react";

import { AlbumFormDialog } from "@/components/admin/album-form-dialog";
import { ConfirmDialog } from "@/components/admin/confirm-dialog";
import { AdminPageActions } from "@/components/admin/page-actions";
import { RevisionHistoryDialog } from "@/components/admin/revision-history-dialog";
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
import { toast } from "@/components/ui/toast";
import {
  useAdminAlbums,
  useDeleteAlbum,
  type AlbumAdmin,
} from "@/hooks/use-albums";
import { formatDate } from "@/lib/format";

export function AdminAlbumsView() {
  const albumsQuery = useAdminAlbums();
  const deleteAlbum = useDeleteAlbum();

  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<AlbumAdmin | null>(null);
  const [deleting, setDeleting] = useState<AlbumAdmin | null>(null);
  const [historyTarget, setHistoryTarget] = useState<AlbumAdmin | null>(null);

  function openCreate() {
    setEditing(null);
    setDialogOpen(true);
  }

  function openEdit(album: AlbumAdmin) {
    setEditing(album);
    setDialogOpen(true);
  }

  async function handleDelete() {
    if (!deleting) return;
    try {
      await deleteAlbum.mutateAsync(deleting.id);
      toast.add({ title: "相册已删除", description: deleting.title, type: "success" });
      setDeleting(null);
    } catch (error) {
      toast.add({ title: "删除失败", description: (error as Error).message, type: "error" });
    }
  }

  const data = albumsQuery.data ?? [];

  return (
    <>
      <AdminPageActions>
        <Button onClick={openCreate}>
          <PlusIcon data-icon="inline-start" />
          新建相册
        </Button>
      </AdminPageActions>

      {albumsQuery.isPending ? (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: 6 }).map((_, index) => (
            <Skeleton key={index} className="h-64 rounded-2xl" />
          ))}
        </div>
      ) : albumsQuery.isError ? (
        <Alert variant="destructive">
          <AlertTitle>相册加载失败</AlertTitle>
          <AlertDescription>{(albumsQuery.error as Error).message}</AlertDescription>
        </Alert>
      ) : data.length === 0 ? (
        <section className="admin-glass-card rounded-2xl p-5 sm:p-6">
          <Empty className="border-0 py-12">
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <ImagesIcon />
              </EmptyMedia>
              <EmptyTitle>还没有相册</EmptyTitle>
              <EmptyDescription>
                创建相册后，可以从媒体库挑选照片放进去，前台会展示为相册页。
              </EmptyDescription>
            </EmptyHeader>
          </Empty>
        </section>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {data.map((album) => (
            <article
              key={album.id}
              className="admin-glass-card flex flex-col overflow-hidden rounded-2xl"
            >
              <Link
                href={`/admin/albums/${album.id}`}
                className="relative block aspect-[16/10] w-full shrink-0 overflow-hidden bg-muted"
                aria-label={`管理相册 ${album.title}`}
              >
                {album.cover_url ? (
                  <img
                    src={album.cover_thumbnail_url ?? album.cover_url}
                    alt={album.title}
                    loading="lazy"
                    className="absolute inset-0 size-full object-cover"
                  />
                ) : (
                  <span className="absolute inset-0 grid place-items-center text-muted-foreground">
                    <ImagesIcon className="size-8" />
                  </span>
                )}
                <Badge
                  variant="secondary"
                  className="absolute right-2 bottom-2 bg-background/90"
                >
                  {album.photo_count} 张照片
                </Badge>
              </Link>
              <div className="flex flex-1 flex-col gap-2 p-4">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex min-w-0 flex-col gap-0.5">
                    <Link
                      href={`/admin/albums/${album.id}`}
                      className="truncate text-[15px] font-semibold transition-colors hover:text-primary"
                    >
                      {album.title}
                    </Link>
                    <span className="truncate font-mono text-[11px] text-muted-foreground">
                      /albums/{album.slug}
                    </span>
                  </div>
                  <div className="flex shrink-0 items-center gap-0.5">
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      aria-label={`历史版本 ${album.title}`}
                      title="历史版本"
                      onClick={() => setHistoryTarget(album)}
                    >
                      <HistoryIcon data-icon="inline-start" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      aria-label={`编辑 ${album.title}`}
                      title="编辑"
                      onClick={() => openEdit(album)}
                    >
                      <PencilIcon data-icon="inline-start" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      className="text-destructive hover:text-destructive"
                      aria-label={`删除 ${album.title}`}
                      title="删除"
                      onClick={() => setDeleting(album)}
                    >
                      <Trash2Icon data-icon="inline-start" />
                    </Button>
                  </div>
                </div>
                <p className="line-clamp-2 min-h-10 text-sm text-muted-foreground">
                  {album.description || "还没有简介。"}
                </p>
                <div className="mt-auto flex items-center justify-between gap-2 pt-1">
                  <span className="text-xs text-muted-foreground">
                    {formatDate(album.updated_at)} 更新
                  </span>
                  <Button
                    variant="outline"
                    size="sm"
                    render={<Link href={`/admin/albums/${album.id}`} />}
                    nativeButton={false}
                  >
                    管理照片
                  </Button>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}

      <RevisionHistoryDialog
        open={Boolean(historyTarget)}
        onOpenChange={(open) => !open && setHistoryTarget(null)}
        entityType="album"
        entityId={historyTarget?.id ?? null}
        entityTitle={historyTarget?.title ?? ""}
      />

      <AlbumFormDialog
        key={`album-form-${dialogOpen ? "open" : "closed"}-${editing?.id ?? "new"}`}
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        album={editing}
      />

      <ConfirmDialog
        open={Boolean(deleting)}
        onOpenChange={(open) => !open && setDeleting(null)}
        title="删除相册"
        description={`确定删除「${deleting?.title ?? ""}」吗？相册中的照片会从相册移除，但不会被从媒体库删除。`}
        confirmLabel="删除"
        pending={deleteAlbum.isPending}
        onConfirm={() => void handleDelete()}
      />
    </>
  );
}
