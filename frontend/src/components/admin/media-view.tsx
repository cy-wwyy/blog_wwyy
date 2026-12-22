"use client";

/* eslint-disable @next/next/no-img-element */

import {
  CheckIcon,
  CopyIcon,
  ImageIcon,
  SaveIcon,
  SearchIcon,
  SparklesIcon,
  Trash2Icon,
  UploadIcon,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { ConfirmDialog } from "@/components/admin/confirm-dialog";
import { AdminPager } from "@/components/admin/media-picker-dialog";
import { AdminPageActions } from "@/components/admin/page-actions";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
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
import { toast } from "@/components/ui/toast";
import {
  useAdminMedia,
  useBatchDeleteMedia,
  useCleanupUnusedMedia,
  useDeleteMedia,
  useUpdateMediaMeta,
  useUploadMedia,
  type MediaItem,
  type MediaListOptions,
} from "@/hooks/use-media";
import { formatDateTime } from "@/lib/format";

const SORT_LABELS: Record<NonNullable<MediaListOptions["sort"]>, string> = {
  newest: "最新上传",
  oldest: "最早上传",
  name: "按文件名",
  size: "按文件大小",
};

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(2)} MB`;
}

export function AdminMediaView() {
  const [page, setPage] = useState(1);
  const [uploading, setUploading] = useState(false);
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [sort, setSort] = useState<NonNullable<MediaListOptions["sort"]>>("newest");
  const [unusedOnly, setUnusedOnly] = useState(false);
  const [preview, setPreview] = useState<MediaItem | null>(null);
  const [altText, setAltText] = useState("");
  const [caption, setCaption] = useState("");
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [deleting, setDeleting] = useState<MediaItem | null>(null);
  const [batchDeleting, setBatchDeleting] = useState(false);
  const [cleanupOpen, setCleanupOpen] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const mediaQuery = useAdminMedia(page, 24, {
    q: search,
    sort,
    unused: unusedOnly,
  });
  const uploadMedia = useUploadMedia();
  const deleteMedia = useDeleteMedia();
  const batchDeleteMedia = useBatchDeleteMedia();
  const cleanupUnused = useCleanupUnusedMedia();
  const updateMediaMeta = useUpdateMediaMeta();

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setSearch(searchInput.trim());
      setPage(1);
    }, 300);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  async function handleUpload(files: FileList | null) {
    if (!files || files.length === 0) return;
    setUploading(true);
    let successCount = 0;
    for (const file of Array.from(files)) {
      try {
        await uploadMedia.mutateAsync(file);
        successCount += 1;
      } catch (error) {
        toast.add({
          title: `上传失败：${file.name}`,
          description: (error as Error).message,
          type: "error",
        });
      }
    }
    setUploading(false);
    if (successCount > 0) {
      toast.add({ title: `已上传 ${successCount} 张图片`, type: "success" });
      setPage(1);
    }
    if (inputRef.current) inputRef.current.value = "";
  }

  async function copyUrl(media: MediaItem) {
    try {
      await navigator.clipboard.writeText(media.url);
      setCopiedId(media.id);
      window.setTimeout(() => setCopiedId((current) => (current === media.id ? null : current)), 1500);
      toast.add({ title: "已复制图片地址", description: media.url, type: "success" });
    } catch {
      toast.add({ title: "复制失败", type: "error" });
    }
  }

  async function handleDelete() {
    if (!deleting) return;
    try {
      await deleteMedia.mutateAsync(deleting.id);
      toast.add({ title: "图片已删除", description: deleting.original_name, type: "success" });
      setDeleting(null);
      setSelected((current) => {
        const next = new Set(current);
        next.delete(deleting.id);
        return next;
      });
      if (preview?.id === deleting.id) setPreview(null);
    } catch (error) {
      toast.add({ title: "删除失败", description: (error as Error).message, type: "error" });
    }
  }

  function openPreview(media: MediaItem) {
    setPreview(media);
    setAltText(media.alt_text ?? "");
    setCaption(media.caption ?? "");
  }

  function toggleSelected(id: string, checked: boolean) {
    setSelected((current) => {
      const next = new Set(current);
      if (checked) next.add(id);
      else next.delete(id);
      return next;
    });
  }

  async function handleBatchDelete() {
    const ids = Array.from(selected);
    if (ids.length === 0) return;
    try {
      const result = await batchDeleteMedia.mutateAsync(ids);
      toast.add({ title: `已删除 ${result.deleted} 张图片`, type: "success" });
      setSelected(new Set());
      setBatchDeleting(false);
    } catch (error) {
      toast.add({ title: "批量删除失败", description: (error as Error).message, type: "error" });
    }
  }

  async function handleCleanupUnused() {
    try {
      const result = await cleanupUnused.mutateAsync();
      toast.add({ title: `已清理 ${result.deleted} 张未引用图片`, type: "success" });
      setCleanupOpen(false);
      setSelected(new Set());
      setPage(1);
    } catch (error) {
      toast.add({ title: "清理失败", description: (error as Error).message, type: "error" });
    }
  }

  async function handleSaveMeta() {
    if (!preview) return;
    try {
      const updated = await updateMediaMeta.mutateAsync({
        id: preview.id,
        payload: {
          alt_text: altText.trim() || null,
          caption: caption.trim() || null,
        },
      });
      setPreview(updated);
      setAltText(updated.alt_text ?? "");
      setCaption(updated.caption ?? "");
      toast.add({ title: "图片信息已保存", type: "success" });
    } catch (error) {
      toast.add({ title: "保存失败", description: (error as Error).message, type: "error" });
    }
  }

  const data = mediaQuery.data;
  const allSelected =
    Boolean(data?.items.length) &&
    (data?.items ?? []).every((item) => selected.has(item.id));

  return (
    <>
      <AdminPageActions>
        <input
          ref={inputRef}
          type="file"
          accept="image/png,image/jpeg,image/webp,image/gif"
          multiple
          className="hidden"
          onChange={(event) => void handleUpload(event.target.files)}
        />
        <Button
          variant="outline"
          disabled={cleanupUnused.isPending}
          onClick={() => setCleanupOpen(true)}
        >
          <SparklesIcon data-icon="inline-start" />
          清理未引用
        </Button>
        <Button disabled={uploading} onClick={() => inputRef.current?.click()}>
          {uploading ? <Spinner data-icon="inline-start" /> : <UploadIcon data-icon="inline-start" />}
          上传图片
        </Button>
      </AdminPageActions>

      <section className="admin-glass-card flex flex-wrap items-center gap-3 rounded-2xl p-4">
        <div className="relative min-w-48 flex-1">
          <SearchIcon className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            className="pl-8"
            placeholder="搜索图片文件名"
            value={searchInput}
            onChange={(event) => setSearchInput(event.target.value)}
          />
        </div>
        <Select
          value={sort}
          onValueChange={(value) => {
            const next = value as NonNullable<MediaListOptions["sort"]> | null;
            if (next && next in SORT_LABELS) {
              setSort(next);
              setPage(1);
            }
          }}
        >
          <SelectTrigger className="w-32">
            <SelectValue>{SORT_LABELS[sort]}</SelectValue>
          </SelectTrigger>
          <SelectContent>
            <SelectGroup>
              {(Object.keys(SORT_LABELS) as Array<keyof typeof SORT_LABELS>).map((key) => (
                <SelectItem key={key} value={key}>
                  {SORT_LABELS[key]}
                </SelectItem>
              ))}
            </SelectGroup>
          </SelectContent>
        </Select>
        <label className="flex cursor-pointer items-center gap-2 text-sm text-muted-foreground">
          <Checkbox
            checked={unusedOnly}
            onCheckedChange={(checked) => {
              setUnusedOnly(Boolean(checked));
              setPage(1);
            }}
          />
          仅看未使用
        </label>
      </section>

      {mediaQuery.isPending ? (
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
          {Array.from({ length: 8 }).map((_, index) => (
            <Skeleton key={index} className="aspect-[4/3] rounded-2xl" />
          ))}
        </div>
      ) : mediaQuery.isError ? (
        <Alert variant="destructive">
          <AlertTitle>媒体加载失败</AlertTitle>
          <AlertDescription>{(mediaQuery.error as Error).message}</AlertDescription>
        </Alert>
      ) : !data || data.items.length === 0 ? (
        <section className="admin-glass-card rounded-2xl p-5 sm:p-6">
          <Empty className="border-0 py-12">
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <ImageIcon />
              </EmptyMedia>
              <EmptyTitle>媒体库还是空的</EmptyTitle>
              <EmptyDescription>上传 JPG、PNG、WebP 或 GIF 图片（单张不超过 10MB）。</EmptyDescription>
            </EmptyHeader>
          </Empty>
        </section>
      ) : (
        <>
          <section className="admin-glass-card flex flex-wrap items-center gap-3 rounded-2xl p-3">
            <label className="flex cursor-pointer items-center gap-2 text-sm text-muted-foreground">
              <Checkbox
                checked={allSelected}
                onCheckedChange={(checked) => {
                  if (checked) {
                    setSelected((current) => {
                      const next = new Set(current);
                      data.items.forEach((item) => next.add(item.id));
                      return next;
                    });
                  } else {
                    setSelected((current) => {
                      const next = new Set(current);
                      data.items.forEach((item) => next.delete(item.id));
                      return next;
                    });
                  }
                }}
                aria-label="全选当前页"
              />
              全选当前页
            </label>
            {selected.size > 0 ? (
              <>
                <span className="text-sm text-muted-foreground">
                  已选 {selected.size} 张
                </span>
                <Button
                  size="sm"
                  variant="outline"
                  className="text-destructive hover:text-destructive"
                  onClick={() => setBatchDeleting(true)}
                >
                  <Trash2Icon data-icon="inline-start" />
                  批量删除
                </Button>
                <Button size="sm" variant="ghost" onClick={() => setSelected(new Set())}>
                  取消选择
                </Button>
              </>
            ) : null}
          </section>
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
            {data.items.map((media) => (
              <article
                key={media.id}
                className={`admin-glass-card group relative flex flex-col overflow-hidden rounded-2xl ${
                  selected.has(media.id) ? "ring-2 ring-primary" : ""
                }`}
              >
                <div
                  className="absolute top-2 right-2 z-10 rounded-md bg-background/90 p-1 shadow-sm"
                  onClick={(event) => event.stopPropagation()}
                >
                  <Checkbox
                    checked={selected.has(media.id)}
                    onCheckedChange={(checked) =>
                      toggleSelected(media.id, Boolean(checked))
                    }
                    aria-label={`选择 ${media.original_name}`}
                  />
                </div>
                <button
                  type="button"
                  className="relative aspect-[4/3] w-full shrink-0 overflow-hidden bg-muted"
                  onClick={() => openPreview(media)}
                  aria-label={`预览 ${media.original_name}`}
                >
                  <img
                    src={media.thumbnail_url ?? media.url}
                    alt={media.original_name}
                    loading="lazy"
                    className="absolute inset-0 size-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                  />
                  {!media.is_used ? (
                    <Badge
                      variant="outline"
                      className="absolute top-2 left-2 bg-background/90 text-[10px]"
                    >
                      未引用
                    </Badge>
                  ) : null}
                </button>
                <div className="flex flex-col gap-1.5 p-3">
                  <p className="truncate text-[13px] font-medium" title={media.original_name}>
                    {media.original_name}
                  </p>
                  <p className="text-[11px] text-muted-foreground">
                    {media.width && media.height ? `${media.width}×${media.height} · ` : ""}
                    {formatBytes(media.size_bytes)}
                  </p>
                  <div className="mt-1 flex items-center gap-1">
                    <Button
                      variant="outline"
                      size="sm"
                      className="h-7 flex-1"
                      onClick={() => void copyUrl(media)}
                    >
                      {copiedId === media.id ? (
                        <CheckIcon data-icon="inline-start" />
                      ) : (
                        <CopyIcon data-icon="inline-start" />
                      )}
                      复制地址
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      className="text-destructive hover:text-destructive"
                      aria-label={`删除 ${media.original_name}`}
                      onClick={() => setDeleting(media)}
                    >
                      <Trash2Icon data-icon="inline-start" />
                    </Button>
                  </div>
                </div>
              </article>
            ))}
          </div>
          <div className="mt-4">
            <AdminPager
              page={data.page}
              pages={data.pages}
              total={data.total}
              onPage={setPage}
            />
          </div>
        </>
      )}

      <Dialog open={Boolean(preview)} onOpenChange={(open) => !open && setPreview(null)}>
        <DialogContent className="sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>{preview?.original_name}</DialogTitle>
            <DialogDescription>
              {preview
                ? `${preview.width ?? "?"}×${preview.height ?? "?"} · ${formatBytes(preview.size_bytes)} · ${preview.mime_type} · ${formatDateTime(preview.created_at)}`
                : ""}
            </DialogDescription>
          </DialogHeader>
          {preview ? (
            <div className="flex flex-col gap-3">
              <div className="max-h-[60vh] overflow-hidden rounded-xl bg-muted">
                <img
                  src={preview.url}
                  alt={preview.original_name}
                  className="mx-auto max-h-[60vh] object-contain"
                />
              </div>
              <div className="flex items-center gap-2">
                <code className="flex-1 truncate rounded-lg bg-muted px-3 py-2 font-mono text-xs">
                  {preview.url}
                </code>
                <Button variant="outline" size="sm" onClick={() => void copyUrl(preview)}>
                  <CopyIcon data-icon="inline-start" />
                  复制地址
                </Button>
              </div>
              <FieldGroup>
                <Field>
                  <FieldLabel htmlFor="media-alt">替代文本（alt）</FieldLabel>
                  <Input
                    id="media-alt"
                    value={altText}
                    onChange={(event) => setAltText(event.target.value)}
                    maxLength={255}
                    placeholder="描述图片内容，用于无障碍与插入正文时的默认 alt"
                  />
                </Field>
                <Field>
                  <FieldLabel htmlFor="media-caption">图片说明</FieldLabel>
                  <Input
                    id="media-caption"
                    value={caption}
                    onChange={(event) => setCaption(event.target.value)}
                    maxLength={500}
                    placeholder="插入正文时作为图片标题（图注）"
                  />
                </Field>
              </FieldGroup>
              <div className="flex justify-end">
                <Button
                  size="sm"
                  disabled={updateMediaMeta.isPending}
                  onClick={() => void handleSaveMeta()}
                >
                  <SaveIcon data-icon="inline-start" />
                  保存图片信息
                </Button>
              </div>
            </div>
          ) : null}
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={Boolean(deleting)}
        onOpenChange={(open) => !open && setDeleting(null)}
        title="删除图片"
        description={`确定删除「${deleting?.original_name ?? ""}」吗？作为文章封面的引用会被清空，文件无法恢复。`}
        confirmLabel="删除图片"
        pending={deleteMedia.isPending}
        onConfirm={() => void handleDelete()}
      />

      <ConfirmDialog
        open={batchDeleting}
        onOpenChange={setBatchDeleting}
        title="批量删除图片"
        description={`确定删除选中的 ${selected.size} 张图片吗？作为封面的引用会被清空，文件无法恢复。`}
        confirmLabel="批量删除"
        pending={batchDeleteMedia.isPending}
        onConfirm={() => void handleBatchDelete()}
      />

      <ConfirmDialog
        open={cleanupOpen}
        onOpenChange={setCleanupOpen}
        title="清理未引用图片"
        description="将删除媒体库中所有未被文章、页面、封面、相册、足迹或站点设置引用的图片，文件无法恢复。"
        confirmLabel="清理未引用"
        pending={cleanupUnused.isPending}
        onConfirm={() => void handleCleanupUnused()}
      />
    </>
  );
}
