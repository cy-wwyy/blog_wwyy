"use client";

/* eslint-disable @next/next/no-img-element */

import {
  ArrowLeftIcon,
  ArrowRightIcon,
  CheckIcon,
  HistoryIcon,
  ImagePlusIcon,
  ImagesIcon,
  ListChecksIcon,
  PencilIcon,
  PlusIcon,
  Trash2Icon,
  UploadIcon,
} from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";

import { ConfirmDialog } from "@/components/admin/confirm-dialog";
import { AdminPager, MediaPickerDialog } from "@/components/admin/media-picker-dialog";
import { AdminPageActions } from "@/components/admin/page-actions";
import { RevisionHistoryDialog } from "@/components/admin/revision-history-dialog";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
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
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import {
  Field,
  FieldDescription,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Spinner } from "@/components/ui/spinner";
import { Textarea } from "@/components/ui/textarea";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { toast } from "@/components/ui/toast";
import {
  useAddAlbumPhotos,
  useAdminAlbum,
  useAdminAlbums,
  useCreateAlbum,
  useDeleteAlbum,
  useDeleteAlbumPhoto,
  useReorderAlbumPhotos,
  useUpdateAlbum,
  useUpdateAlbumPhoto,
  type AlbumAdmin,
  type AlbumPhotoAdmin,
} from "@/hooks/use-albums";
import { useAdminMedia, useUploadMedia, type MediaItem } from "@/hooks/use-media";
import { formatDate, formatDateTime } from "@/lib/format";
import { cn } from "@/lib/utils";

function AlbumFormDialog({
  open,
  onOpenChange,
  album,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  album: AlbumAdmin | null;
}) {
  const createAlbum = useCreateAlbum();
  const updateAlbum = useUpdateAlbum();
  const [title, setTitle] = useState(album?.title ?? "");
  const [slug, setSlug] = useState(album?.slug ?? "");
  const [description, setDescription] = useState(album?.description ?? "");
  const [coverId, setCoverId] = useState<string | null>(
    album?.cover_media_id ?? null
  );
  const [coverUrl, setCoverUrl] = useState<string | null>(
    album?.cover_media_id
      ? (album.cover_thumbnail_url ?? album.cover_url ?? null)
      : null
  );
  const [coverPickerOpen, setCoverPickerOpen] = useState(false);

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    const trimmedTitle = title.trim();
    if (!trimmedTitle) {
      toast.add({ title: "请填写相册名称", type: "error" });
      return;
    }
    const payload = {
      title: trimmedTitle,
      slug: slug.trim(),
      description: description.trim() || null,
      cover_media_id: coverId,
    };
    try {
      if (album) {
        await updateAlbum.mutateAsync({ id: album.id, payload });
        toast.add({ title: "相册已更新", description: trimmedTitle, type: "success" });
      } else {
        await createAlbum.mutateAsync(payload);
        toast.add({ title: "相册已创建", description: trimmedTitle, type: "success" });
      }
      onOpenChange(false);
    } catch (error) {
      toast.add({ title: "保存失败", description: (error as Error).message, type: "error" });
    }
  }

  const saving = createAlbum.isPending || updateAlbum.isPending;

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>{album ? "编辑相册" : "新建相册"}</DialogTitle>
            <DialogDescription>
              相册用来整理媒体库里的照片，可在相册中添加说明并调整展示顺序。
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSubmit}>
            <FieldGroup>
              <Field>
                <FieldLabel htmlFor="album-title">名称</FieldLabel>
                <Input
                  id="album-title"
                  value={title}
                  onChange={(event) => setTitle(event.target.value)}
                  maxLength={100}
                  placeholder="例如：秋日散步"
                  autoFocus
                />
              </Field>
              <Field>
                <FieldLabel htmlFor="album-slug">Slug（可选）</FieldLabel>
                <Input
                  id="album-slug"
                  value={slug}
                  onChange={(event) => setSlug(event.target.value)}
                  maxLength={100}
                  placeholder="留空根据名称自动生成"
                  className="font-mono text-xs"
                />
                <FieldDescription>相册页地址：/albums/&lt;slug&gt;</FieldDescription>
              </Field>
              <Field>
                <FieldLabel htmlFor="album-description">简介</FieldLabel>
                <Textarea
                  id="album-description"
                  value={description}
                  onChange={(event) => setDescription(event.target.value)}
                  rows={3}
                  placeholder="记录这组照片的时间、地点或心情…"
                />
              </Field>
              <Field>
                <FieldLabel>封面图</FieldLabel>
                {coverUrl ? (
                  <div className="flex items-center gap-3">
                    <img
                      src={coverUrl}
                      alt="封面"
                      className="h-20 w-28 rounded-lg object-cover"
                    />
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => setCoverPickerOpen(true)}
                    >
                      <ImagePlusIcon data-icon="inline-start" />
                      更换
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => {
                        setCoverId(null);
                        setCoverUrl(null);
                      }}
                    >
                      移除
                    </Button>
                  </div>
                ) : (
                  <Button
                    type="button"
                    variant="outline"
                    className="w-fit"
                    onClick={() => setCoverPickerOpen(true)}
                  >
                    <ImagePlusIcon data-icon="inline-start" />
                    选择封面
                  </Button>
                )}
                <FieldDescription>留空时使用相册第一张照片作为封面。</FieldDescription>
              </Field>
            </FieldGroup>
            <DialogFooter className="mt-4">
              <Button
                type="button"
                variant="outline"
                onClick={() => onOpenChange(false)}
              >
                取消
              </Button>
              <Button type="submit" disabled={saving}>
                {saving ? <Spinner data-icon="inline-start" /> : null}
                {album ? "保存修改" : "创建相册"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <MediaPickerDialog
        open={coverPickerOpen}
        onOpenChange={setCoverPickerOpen}
        title="选择封面"
        onSelect={(media) => {
          setCoverId(media.id);
          setCoverUrl(media.thumbnail_url ?? media.url);
        }}
        selectedId={coverId}
      />
    </>
  );
}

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

function AlbumPhotoPickerDialog({
  open,
  onOpenChange,
  existingMediaIds,
  onConfirm,
  pending,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  existingMediaIds: Set<string>;
  onConfirm: (mediaIds: string[]) => void;
  pending?: boolean;
}) {
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [filter, setFilter] = useState<"all" | "unused">("all");
  const [uploading, setUploading] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const mediaQuery = useAdminMedia(page, 24, { unused: filter === "unused" });
  const uploadMedia = useUploadMedia();
  const items = mediaQuery.data?.items ?? [];
  const selectableItems = items.filter((media) => !existingMediaIds.has(media.id));
  const allSelected =
    selectableItems.length > 0 &&
    selectableItems.every((media) => selected.has(media.id));

  function toggle(media: MediaItem) {
    if (existingMediaIds.has(media.id)) return;
    setSelected((current) => {
      const next = new Set(current);
      if (next.has(media.id)) next.delete(media.id);
      else next.add(media.id);
      return next;
    });
  }

  function toggleSelectAll() {
    setSelected((current) => {
      const next = new Set(current);
      if (allSelected) {
        for (const media of selectableItems) next.delete(media.id);
      } else {
        for (const media of selectableItems) next.add(media.id);
      }
      return next;
    });
  }

  async function handleUpload(files: FileList | null) {
    if (!files || files.length === 0) return;
    setUploading(true);
    let uploadedCount = 0;
    for (const file of Array.from(files)) {
      try {
        const media = await uploadMedia.mutateAsync(file);
        setSelected((current) => {
          const next = new Set(current);
          next.add(media.id);
          return next;
        });
        uploadedCount += 1;
      } catch (error) {
        toast.add({
          title: `上传失败：${file.name}`,
          description: (error as Error).message,
          type: "error",
        });
      }
    }
    setUploading(false);
    if (inputRef.current) inputRef.current.value = "";
    if (uploadedCount > 0) {
      toast.add({ title: `已上传 ${uploadedCount} 张图片`, type: "success" });
      setPage(1);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-3xl">
        <DialogHeader>
          <DialogTitle>添加照片</DialogTitle>
          <DialogDescription>
            从媒体库中选择照片（可多选），或上传新照片。已在相册中的照片不会重复添加。
          </DialogDescription>
        </DialogHeader>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <input
              ref={inputRef}
              type="file"
              accept="image/png,image/jpeg,image/webp,image/gif"
              multiple
              className="hidden"
              onChange={(event) => void handleUpload(event.target.files)}
            />
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={uploading}
              onClick={() => inputRef.current?.click()}
            >
              {uploading ? (
                <Spinner data-icon="inline-start" />
              ) : (
                <UploadIcon data-icon="inline-start" />
              )}
              上传新图片
            </Button>
            <ToggleGroup
              variant="outline"
              size="sm"
              spacing={0}
              value={[filter]}
              onValueChange={(value) => {
                const next = value[0];
                if (next === "all" || next === "unused") {
                  setFilter(next);
                  setPage(1);
                }
              }}
            >
              <ToggleGroupItem value="unused">未引用</ToggleGroupItem>
              <ToggleGroupItem value="all">全部</ToggleGroupItem>
            </ToggleGroup>
          </div>
          <div className="flex items-center gap-2">
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={selectableItems.length === 0}
              onClick={toggleSelectAll}
            >
              <ListChecksIcon data-icon="inline-start" />
              {allSelected ? "取消全选" : "全选"}
            </Button>
            {mediaQuery.data ? (
              <span className="text-xs text-muted-foreground">
                共 {mediaQuery.data.total} 张图片
              </span>
            ) : null}
          </div>
        </div>

        {mediaQuery.isPending ? (
          <div className="grid max-h-[48vh] grid-cols-3 gap-3 overflow-y-auto sm:grid-cols-4">
            {Array.from({ length: 8 }).map((_, index) => (
              <Skeleton key={index} className="aspect-[4/3] rounded-xl" />
            ))}
          </div>
        ) : mediaQuery.isError ? (
          <p className="py-8 text-center text-sm text-destructive">
            {(mediaQuery.error as Error).message}
          </p>
        ) : items.length === 0 ? (
          <Empty className="border border-dashed border-border py-10">
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <ImagesIcon />
              </EmptyMedia>
              <EmptyTitle>
                {filter === "unused" ? "没有未引用的图片" : "媒体库还是空的"}
              </EmptyTitle>
              <EmptyDescription>
                {filter === "unused"
                  ? "媒体库里的图片都已被使用，切换到「全部」查看或上传新图片。"
                  : "点击上方按钮上传第一张图片。"}
              </EmptyDescription>
            </EmptyHeader>
          </Empty>
        ) : (
          <div className="grid max-h-[48vh] grid-cols-3 gap-3 overflow-y-auto pr-1 sm:grid-cols-4">
            {items.map((media) => {
              const already = existingMediaIds.has(media.id);
              const picked = selected.has(media.id);
              return (
                <button
                  key={media.id}
                  type="button"
                  disabled={already}
                  className={cn(
                    "group relative aspect-[4/3] w-full overflow-hidden rounded-xl border bg-muted transition-colors",
                    already
                      ? "cursor-not-allowed opacity-45"
                      : picked
                        ? "border-primary ring-2 ring-primary/40"
                        : "hover:border-primary/50"
                  )}
                  onClick={() => toggle(media)}
                  title={already ? `${media.original_name}（已在相册中）` : media.original_name}
                >
                  <img
                    src={media.thumbnail_url ?? media.url}
                    alt={media.original_name}
                    className="absolute inset-0 size-full object-cover"
                    loading="lazy"
                  />
                  {picked ? (
                    <span className="absolute top-1.5 right-1.5 grid size-5 place-items-center rounded-full bg-primary text-primary-foreground">
                      <CheckIcon className="size-3" />
                    </span>
                  ) : null}
                  {already ? (
                    <Badge
                      variant="secondary"
                      className="absolute bottom-1.5 left-1.5 bg-background/90 text-[10px]"
                    >
                      已在相册
                    </Badge>
                  ) : null}
                </button>
              );
            })}
          </div>
        )}

        {mediaQuery.data && mediaQuery.data.pages > 1 ? (
          <AdminPager
            page={page}
            pages={mediaQuery.data.pages}
            total={mediaQuery.data.total}
            onPage={setPage}
          />
        ) : null}

        <DialogFooter>
          <span className="mr-auto text-xs text-muted-foreground">
            已选 {selected.size} 张
          </span>
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
            取消
          </Button>
          <Button
            type="button"
            disabled={selected.size === 0 || pending}
            onClick={() => onConfirm([...selected])}
          >
            {pending ? <Spinner data-icon="inline-start" /> : null}
            添加{selected.size > 0 ? ` ${selected.size} 张` : ""}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function AlbumPhotoCard({
  photo,
  index,
  total,
  isCover,
  reorderPending,
  coverPending,
  onMove,
  onSetCover,
  onRemove,
  onPreview,
  onSaveCaption,
}: {
  photo: AlbumPhotoAdmin;
  index: number;
  total: number;
  isCover: boolean;
  reorderPending: boolean;
  coverPending: boolean;
  onMove: (index: number, delta: number) => void;
  onSetCover: (photo: AlbumPhotoAdmin) => void;
  onRemove: (photo: AlbumPhotoAdmin) => void;
  onPreview: (photo: AlbumPhotoAdmin) => void;
  onSaveCaption: (photo: AlbumPhotoAdmin, caption: string | null) => Promise<boolean>;
}) {
  const serverCaption = photo.caption ?? "";
  const [captionDraft, setCaptionDraft] = useState<string | null>(null);
  const caption = captionDraft ?? serverCaption;
  const captionId = `album-photo-caption-${photo.id}`;

  return (
    <article className="admin-glass-card flex flex-col overflow-hidden rounded-2xl">
      <div className="relative aspect-[4/3] w-full shrink-0 overflow-hidden bg-muted">
        <button
          type="button"
          className="absolute inset-0 block size-full cursor-zoom-in"
          onClick={() => onPreview(photo)}
          aria-label={`查看大图 ${photo.original_name}`}
        >
          <img
            src={photo.thumbnail_url ?? photo.url}
            alt={photo.caption ?? photo.original_name}
            loading="lazy"
            className="size-full object-cover"
          />
        </button>
        {isCover ? <Badge className="absolute top-2 left-2">封面</Badge> : null}
      </div>
      <div className="flex flex-1 flex-col gap-2.5 p-3">
        <Field>
          <FieldLabel htmlFor={captionId} className="text-xs text-muted-foreground">
            照片说明
          </FieldLabel>
          <Input
            id={captionId}
            value={caption}
            maxLength={200}
            placeholder="写一句说明（可选）"
            onChange={(event) => setCaptionDraft(event.target.value)}
            onBlur={() => {
              const next = caption.trim();
              setCaptionDraft(null);
              if (next === serverCaption) return;
              void onSaveCaption(photo, next || null);
            }}
          />
        </Field>
        <div className="mt-auto flex items-center justify-between gap-1">
          <div className="flex items-center gap-0.5">
            <Button
              variant="ghost"
              size="icon-sm"
              aria-label="前移"
              title="前移"
              disabled={index === 0 || reorderPending}
              onClick={() => onMove(index, -1)}
            >
              <ArrowLeftIcon data-icon="inline-start" />
            </Button>
            <Button
              variant="ghost"
              size="icon-sm"
              aria-label="后移"
              title="后移"
              disabled={index === total - 1 || reorderPending}
              onClick={() => onMove(index, 1)}
            >
              <ArrowRightIcon data-icon="inline-start" />
            </Button>
          </div>
          <div className="flex items-center gap-0.5">
            {!isCover ? (
              <Button
                variant="ghost"
                size="sm"
                disabled={coverPending}
                onClick={() => onSetCover(photo)}
              >
                设为封面
              </Button>
            ) : null}
            <Button
              variant="ghost"
              size="icon-sm"
              className="text-destructive hover:text-destructive"
              aria-label="从相册移除"
              title="从相册移除"
              onClick={() => onRemove(photo)}
            >
              <Trash2Icon data-icon="inline-start" />
            </Button>
          </div>
        </div>
      </div>
    </article>
  );
}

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

      <AlbumPhotoPickerDialog
        key={`album-picker-${pickerOpen ? "open" : "closed"}-${albumId}`}
        open={pickerOpen}
        onOpenChange={setPickerOpen}
        existingMediaIds={existingMediaIds}
        onConfirm={(mediaIds) => void handleAddPhotos(mediaIds)}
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
