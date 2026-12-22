"use client";

/* eslint-disable @next/next/no-img-element */

import {
  CheckIcon,
  CopyIcon,
  ImageIcon,
  SearchIcon,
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
  useDeleteMedia,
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
  const [deleting, setDeleting] = useState<MediaItem | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const mediaQuery = useAdminMedia(page, 24, {
    q: search,
    sort,
    unused: unusedOnly,
  });
  const uploadMedia = useUploadMedia();
  const deleteMedia = useDeleteMedia();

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
      if (preview?.id === deleting.id) setPreview(null);
    } catch (error) {
      toast.add({ title: "删除失败", description: (error as Error).message, type: "error" });
    }
  }

  const data = mediaQuery.data;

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
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
            {data.items.map((media) => (
              <article
                key={media.id}
                className="admin-glass-card group relative flex flex-col overflow-hidden rounded-2xl"
              >
                <button
                  type="button"
                  className="relative aspect-[4/3] w-full shrink-0 overflow-hidden bg-muted"
                  onClick={() => setPreview(media)}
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
    </>
  );
}
