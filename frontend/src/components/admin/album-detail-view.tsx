"use client";

/* eslint-disable @next/next/no-img-element */

import {
  ArrowLeftIcon,
  ImagePlusIcon,
  ImagesIcon,
  PencilIcon,
} from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";

import { AlbumFormDialog } from "@/components/admin/album-form-dialog";
import { AlbumPhotoCard } from "@/components/admin/album-photo-card";
import { ConfirmDialog } from "@/components/admin/confirm-dialog";
import { MediaMultiPickerDialog } from "@/components/admin/media-picker-dialog";
import { AdminPageActions } from "@/components/admin/page-actions";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import { Skeleton } from "@/components/ui/skeleton";
import { toast } from "@/components/ui/toast";
import {
  useAddAlbumPhotos,
  useAdminAlbum,
  useDeleteAlbumPhoto,
  useReorderAlbumPhotos,
  useUpdateAlbum,
  useUpdateAlbumPhoto,
  type AlbumPhotoAdmin,
} from "@/hooks/use-albums";
import { formatDate, formatDateTime } from "@/lib/format";

export function AdminAlbumDetailView({ albumId }: { albumId: string }) {
  const albumQuery = useAdminAlbum(albumId);
  const addPhotos = useAddAlbumPhotos();
  const updateAlbum = useUpdateAlbum();
  const updatePhoto = useUpdateAlbumPhoto();
  const deletePhoto = useDeleteAlbumPhoto();
  const reorderPhotos = useReorderAlbumPhotos();

  const [editOpen, setEditOpen] = useState(false);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [previewPhoto, setPreviewPhoto] = useState<AlbumPhotoAdmin | null>(null);
  const [removing, setRemoving] = useState<AlbumPhotoAdmin | null>(null);

  const [visibleCount, setVisibleCount] = useState(24);
  const gridSentinelRef = useRef<HTMLDivElement | null>(null);

  const album = albumQuery.data;
  const photos = album?.photos ?? [];
  const visiblePhotos = photos.slice(0, visibleCount);
  const hasHiddenPhotos = visibleCount < photos.length;
  const existingMediaIds = new Set(photos.map((photo) => photo.media_id));

  useEffect(() => {
    if (!hasHiddenPhotos) return;
    const node = gridSentinelRef.current;
    if (!node) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setVisibleCount((current) =>
            Math.min(photos.length, current + 24)
          );
        }
      },
      { rootMargin: "400px 0px" }
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [hasHiddenPhotos, photos.length, visibleCount]);

  async function handleAddPhotos(mediaIds: string[]) {
    try {
      await addPhotos.mutateAsync({ albumId, mediaIds });
      toast.add({ title: `已添加 ${mediaIds.length} 张照片`, type: "success" });
      setPickerOpen(false);
    } catch (error) {
      toast.add({ title: "添加照片失败", description: (error as Error).message, type: "error" });
    }
  }

  async function handleSaveCaption(
    photo: AlbumPhotoAdmin,
    caption: string | null
  ): Promise<boolean> {
    try {
      await updatePhoto.mutateAsync({ albumId, photoId: photo.id, caption });
      return true;
    } catch (error) {
      toast.add({ title: "保存说明失败", description: (error as Error).message, type: "error" });
      return false;
    }
  }

  async function handleSetCover(photo: AlbumPhotoAdmin) {
    try {
      await updateAlbum.mutateAsync({
        id: albumId,
        payload: { cover_media_id: photo.media_id },
      });
      toast.add({ title: "已设为封面", type: "success" });
    } catch (error) {
      toast.add({ title: "设置封面失败", description: (error as Error).message, type: "error" });
    }
  }

  async function handleMove(index: number, delta: number) {
    if (!album) return;
    const target = index + delta;
    if (target < 0 || target >= album.photos.length) return;
    const ids = album.photos.map((photo) => photo.id);
    [ids[index], ids[target]] = [ids[target], ids[index]];
    try {
      await reorderPhotos.mutateAsync({ albumId, photoIds: ids });
    } catch (error) {
      toast.add({ title: "调整顺序失败", description: (error as Error).message, type: "error" });
    }
  }

  async function handleRemove() {
    if (!removing) return;
    try {
      await deletePhoto.mutateAsync({ albumId, photoId: removing.id });
      toast.add({ title: "已从相册移除", type: "success" });
      setRemoving(null);
    } catch (error) {
      toast.add({ title: "移除失败", description: (error as Error).message, type: "error" });
    }
  }

  return (
    <>
      <AdminPageActions>
        <Button
          variant="outline"
          render={<Link href="/admin/albums" />}
          nativeButton={false}
        >
          <ArrowLeftIcon data-icon="inline-start" />
          返回相册
        </Button>
        <Button variant="outline" disabled={!album} onClick={() => setEditOpen(true)}>
          <PencilIcon data-icon="inline-start" />
          相册信息
        </Button>
        <Button disabled={!album} onClick={() => setPickerOpen(true)}>
          <ImagePlusIcon data-icon="inline-start" />
          添加照片
        </Button>
      </AdminPageActions>

      {albumQuery.isPending ? (
        <div className="flex flex-col gap-4">
          <Skeleton className="h-36 rounded-2xl" />
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {Array.from({ length: 4 }).map((_, index) => (
              <Skeleton key={index} className="h-64 rounded-2xl" />
            ))}
          </div>
        </div>
      ) : albumQuery.isError ? (
        <Alert variant="destructive">
          <AlertTitle>相册加载失败</AlertTitle>
          <AlertDescription>{(albumQuery.error as Error).message}</AlertDescription>
        </Alert>
      ) : album ? (
        <>
          <section className="admin-glass-card flex flex-col gap-4 rounded-2xl p-4 sm:flex-row sm:items-center sm:p-5">
            <div className="relative h-28 w-full shrink-0 overflow-hidden rounded-xl bg-muted sm:w-44">
              {album.cover_url ? (
                <img
                  src={album.cover_thumbnail_url ?? album.cover_url}
                  alt={album.title}
                  className="size-full object-cover"
                />
              ) : (
                <span className="grid size-full place-items-center text-muted-foreground">
                  <ImagesIcon className="size-7" />
                </span>
              )}
            </div>
            <div className="flex min-w-0 flex-1 flex-col gap-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-lg font-semibold tracking-tight">{album.title}</h2>
                <Badge variant="secondary">{album.photo_count} 张照片</Badge>
              </div>
              <p className="text-sm text-muted-foreground">
                {album.description || "还没有简介。"}
              </p>
              <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
                <span className="font-mono">/albums/{album.slug}</span>
                <span>创建于 {formatDate(album.created_at)}</span>
                <span>更新于 {formatDateTime(album.updated_at)}</span>
              </div>
            </div>
            <Button
              variant="outline"
              size="sm"
              className="w-fit"
              render={
                <Link href={`/albums/${album.slug}`} target="_blank" rel="noreferrer" />
              }
              nativeButton={false}
            >
              查看前台
            </Button>
          </section>

          {photos.length === 0 ? (
            <section className="admin-glass-card rounded-2xl p-5 sm:p-6">
              <Empty className="border-0 py-12">
                <EmptyHeader>
                  <EmptyMedia variant="icon">
                    <ImagesIcon />
                  </EmptyMedia>
                  <EmptyTitle>相册里还没有照片</EmptyTitle>
                  <EmptyDescription>从媒体库选择照片，或上传新照片。</EmptyDescription>
                </EmptyHeader>
                <EmptyContent>
                  <Button onClick={() => setPickerOpen(true)}>
                    <ImagePlusIcon data-icon="inline-start" />
                    添加照片
                  </Button>
                </EmptyContent>
              </Empty>
            </section>
          ) : (
            <>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                {visiblePhotos.map((photo, index) => (
                  <AlbumPhotoCard
                    key={photo.id}
                    photo={photo}
                    index={index}
                    total={photos.length}
                    isCover={album.cover_media_id === photo.media_id}
                    reorderPending={reorderPhotos.isPending}
                    coverPending={updateAlbum.isPending}
                    onMove={(from, delta) => void handleMove(from, delta)}
                    onSetCover={(item) => void handleSetCover(item)}
                    onRemove={(item) => setRemoving(item)}
                    onPreview={(item) => setPreviewPhoto(item)}
                    onSaveCaption={(item, caption) => handleSaveCaption(item, caption)}
                  />
                ))}
              </div>
              {hasHiddenPhotos ? (
                <div ref={gridSentinelRef} className="flex justify-center py-2">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() =>
                      setVisibleCount((current) =>
                        Math.min(photos.length, current + 24)
                      )
                    }
                  >
                    加载更多（剩余 {photos.length - visibleCount} 张）
                  </Button>
                </div>
              ) : null}
            </>
          )}
        </>
      ) : null}

      <AlbumFormDialog
        key={`album-edit-${editOpen ? "open" : "closed"}-${albumId}`}
        open={editOpen}
        onOpenChange={setEditOpen}
        album={album ?? null}
      />

      <MediaMultiPickerDialog
        key={`album-picker-${pickerOpen ? "open" : "closed"}-${albumId}`}
        open={pickerOpen}
        onOpenChange={setPickerOpen}
        title="添加照片"
        description="从媒体库中选择照片（可多选），或上传新照片。已在相册中的照片不会重复添加。"
        existingIds={existingMediaIds}
        existingBadge="已在相册"
        existingHint="已在相册中"
        enableUnusedFilter
        confirmLabel="添加"
        onConfirm={(items) => void handleAddPhotos(items.map((item) => item.id))}
        pending={addPhotos.isPending}
      />

      <Dialog
        open={Boolean(previewPhoto)}
        onOpenChange={(open) => {
          if (!open) setPreviewPhoto(null);
        }}
      >
        <DialogContent className="sm:max-w-4xl">
          <DialogHeader>
            <DialogTitle>
              {previewPhoto?.caption || previewPhoto?.original_name || "查看照片"}
            </DialogTitle>
            <DialogDescription className="font-mono text-xs">
              {previewPhoto?.original_name}
            </DialogDescription>
          </DialogHeader>
          {previewPhoto ? (
            <img
              src={previewPhoto.url}
              alt={previewPhoto.caption ?? previewPhoto.original_name}
              className="max-h-[70vh] w-full rounded-lg object-contain"
            />
          ) : null}
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={Boolean(removing)}
        onOpenChange={(open) => !open && setRemoving(null)}
        title="移除照片"
        description="确定把这张照片从相册中移除吗？媒体库中的原图不会被删除。"
        confirmLabel="移除"
        pending={deletePhoto.isPending}
        onConfirm={() => void handleRemove()}
      />
    </>
  );
}
