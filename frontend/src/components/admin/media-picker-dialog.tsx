"use client";

/* eslint-disable @next/next/no-img-element */

import { CheckIcon, ImageIcon, ImagesIcon, ListChecksIcon, UploadIcon } from "lucide-react";
import { useRef, useState, type ReactNode } from "react";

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
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import { Skeleton } from "@/components/ui/skeleton";
import { Spinner } from "@/components/ui/spinner";
import { toast } from "@/components/ui/toast";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { useAdminMedia, useMediaUploader, type MediaItem } from "@/hooks/use-media";
import { cn } from "@/lib/utils";

const EMPTY_IDS: ReadonlySet<string> = new Set();

const MEDIA_GRID_CLASS =
  "grid max-h-[48vh] grid-cols-3 gap-3 overflow-y-auto pr-1 sm:grid-cols-4";

function MediaPickerGrid({
  query,
  emptyIcon,
  emptyTitle,
  emptyDescription,
  renderItem,
}: {
  query: {
    isPending: boolean;
    isError: boolean;
    error: unknown;
    data?: { items: MediaItem[] };
  };
  emptyIcon: ReactNode;
  emptyTitle: string;
  emptyDescription: string;
  renderItem: (media: MediaItem) => ReactNode;
}) {
  const items = query.data?.items ?? [];
  if (query.isPending) {
    return (
      <div className={MEDIA_GRID_CLASS}>
        {Array.from({ length: 8 }).map((_, index) => (
          <Skeleton key={index} className="aspect-[4/3] rounded-xl" />
        ))}
      </div>
    );
  }
  if (query.isError) {
    return (
      <p className="py-8 text-center text-sm text-destructive">
        {(query.error as Error).message}
      </p>
    );
  }
  if (items.length === 0) {
    return (
      <Empty className="border border-dashed border-border py-10">
        <EmptyHeader>
          <EmptyMedia variant="icon">{emptyIcon}</EmptyMedia>
          <EmptyTitle>{emptyTitle}</EmptyTitle>
          <EmptyDescription>{emptyDescription}</EmptyDescription>
        </EmptyHeader>
      </Empty>
    );
  }
  return <div className={MEDIA_GRID_CLASS}>{items.map(renderItem)}</div>;
}

function MediaThumb({
  media,
  picked,
  disabled,
  title,
  badge,
  onClick,
}: {
  media: MediaItem;
  picked: boolean;
  disabled?: boolean;
  title: string;
  badge?: ReactNode;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      disabled={disabled}
      className={cn(
        "group relative aspect-[4/3] w-full overflow-hidden rounded-xl border bg-muted transition-colors",
        disabled
          ? "cursor-not-allowed opacity-45"
          : picked
            ? "border-primary ring-2 ring-primary/40"
            : "hover:border-primary/50"
      )}
      onClick={onClick}
      title={title}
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
      {badge}
    </button>
  );
}

function MediaUploadButton({
  uploading,
  onClick,
}: {
  uploading: boolean;
  onClick: () => void;
}) {
  return (
    <Button
      type="button"
      size="sm"
      variant="outline"
      disabled={uploading}
      onClick={onClick}
    >
      {uploading ? (
        <Spinner data-icon="inline-start" />
      ) : (
        <UploadIcon data-icon="inline-start" />
      )}
      上传新图片
    </Button>
  );
}

/** Single-select media picker: clicking a thumbnail or uploading selects it and closes. */
export function MediaPickerDialog({
  open,
  onOpenChange,
  onSelect,
  selectedId,
  title = "选择图片",
  description = "从媒体库中选择一张图片，或上传新图片。",
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSelect: (media: MediaItem) => void;
  selectedId?: string | null;
  title?: string;
  description?: string;
}) {
  const [page, setPage] = useState(1);
  const inputRef = useRef<HTMLInputElement>(null);
  const mediaQuery = useAdminMedia(page, 24);
  const { uploading, uploadOne } = useMediaUploader();

  async function handleUpload(file: File | undefined) {
    if (!file) return;
    try {
      const media = await uploadOne(file);
      toast.add({ title: "上传成功", description: media.original_name, type: "success" });
      onSelect(media);
      onOpenChange(false);
    } catch (error) {
      toast.add({
        title: "上传失败",
        description: (error as Error).message,
        type: "error",
      });
    } finally {
      if (inputRef.current) inputRef.current.value = "";
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-3xl">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>

        <div className="flex items-center justify-between gap-2">
          <input
            ref={inputRef}
            type="file"
            accept="image/png,image/jpeg,image/webp,image/gif"
            className="hidden"
            onChange={(event) => void handleUpload(event.target.files?.[0])}
          />
          <MediaUploadButton
            uploading={uploading}
            onClick={() => inputRef.current?.click()}
          />
          {mediaQuery.data ? (
            <span className="text-xs text-muted-foreground">
              共 {mediaQuery.data.total} 张图片
            </span>
          ) : null}
        </div>

        <MediaPickerGrid
          query={mediaQuery}
          emptyIcon={<ImageIcon />}
          emptyTitle="媒体库还是空的"
          emptyDescription="点击上方按钮上传第一张图片。"
          renderItem={(media) => (
            <MediaThumb
              key={media.id}
              media={media}
              picked={selectedId === media.id}
              title={media.alt_text || media.original_name}
              onClick={() => {
                onSelect(media);
                onOpenChange(false);
              }}
            />
          )}
        />

        {mediaQuery.data && mediaQuery.data.pages > 1 ? (
          <AdminPager
            page={page}
            pages={mediaQuery.data.pages}
            total={mediaQuery.data.total}
            onPage={setPage}
          />
        ) : null}
      </DialogContent>
    </Dialog>
  );
}

/**
 * Multi-select media picker shared by albums, footprints and other places that
 * attach several images. Items already present in `existingIds` are disabled.
 */
export function MediaMultiPickerDialog({
  open,
  onOpenChange,
  onConfirm,
  existingIds = EMPTY_IDS,
  pending = false,
  title = "选择图片",
  description = "从媒体库中选择图片（可多选），或上传新图片。",
  existingBadge = "已添加",
  existingHint = "已添加",
  enableUnusedFilter = false,
  confirmLabel = "确定",
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onConfirm: (media: MediaItem[]) => void;
  existingIds?: ReadonlySet<string>;
  pending?: boolean;
  title?: string;
  description?: string;
  existingBadge?: string;
  existingHint?: string;
  enableUnusedFilter?: boolean;
  confirmLabel?: string;
}) {
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState<Map<string, MediaItem>>(new Map());
  const [filter, setFilter] = useState<"all" | "unused">("all");
  const inputRef = useRef<HTMLInputElement>(null);
  const mediaQuery = useAdminMedia(page, 24, {
    unused: enableUnusedFilter && filter === "unused" ? true : undefined,
  });
  const { uploading, uploadFiles } = useMediaUploader();
  const items = mediaQuery.data?.items ?? [];
  const selectableItems = items.filter((media) => !existingIds.has(media.id));
  const allSelected =
    selectableItems.length > 0 &&
    selectableItems.every((media) => selected.has(media.id));

  function toggle(media: MediaItem) {
    if (existingIds.has(media.id)) return;
    setSelected((current) => {
      const next = new Map(current);
      if (next.has(media.id)) next.delete(media.id);
      else next.set(media.id, media);
      return next;
    });
  }

  function toggleSelectAll() {
    setSelected((current) => {
      const next = new Map(current);
      if (allSelected) {
        for (const media of selectableItems) next.delete(media.id);
      } else {
        for (const media of selectableItems) next.set(media.id, media);
      }
      return next;
    });
  }

  async function handleUpload(files: FileList | null) {
    if (!files || files.length === 0) return;
    const uploaded = await uploadFiles(Array.from(files));
    if (uploaded.length > 0) {
      setSelected((current) => {
        const next = new Map(current);
        for (const media of uploaded) next.set(media.id, media);
        return next;
      });
      setPage(1);
    }
    if (inputRef.current) inputRef.current.value = "";
  }

  const unusedEmpty = enableUnusedFilter && filter === "unused";

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-3xl">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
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
            <MediaUploadButton
              uploading={uploading}
              onClick={() => inputRef.current?.click()}
            />
            {enableUnusedFilter ? (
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
            ) : null}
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

        <MediaPickerGrid
          query={mediaQuery}
          emptyIcon={<ImagesIcon />}
          emptyTitle={unusedEmpty ? "没有未引用的图片" : "媒体库还是空的"}
          emptyDescription={
            unusedEmpty
              ? "媒体库里的图片都已被使用，切换到「全部」查看或上传新图片。"
              : "点击上方按钮上传第一张图片。"
          }
          renderItem={(media) => {
            const already = existingIds.has(media.id);
            return (
              <MediaThumb
                key={media.id}
                media={media}
                picked={selected.has(media.id)}
                disabled={already}
                title={already ? `${media.original_name}（${existingHint}）` : media.original_name}
                onClick={() => toggle(media)}
                badge={
                  already ? (
                    <Badge
                      variant="secondary"
                      className="absolute bottom-1.5 left-1.5 bg-background/90 text-[10px]"
                    >
                      {existingBadge}
                    </Badge>
                  ) : undefined
                }
              />
            );
          }}
        />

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
            onClick={() => onConfirm([...selected.values()])}
          >
            {pending ? <Spinner data-icon="inline-start" /> : null}
            {confirmLabel}
            {selected.size > 0 ? `（${selected.size} 张）` : ""}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export function AdminPager({
  page,
  pages,
  onPage,
  total,
}: {
  page: number;
  pages: number;
  onPage: (page: number) => void;
  total?: number;
}) {
  if (pages <= 1) {
    return total !== undefined ? (
      <p className="text-xs text-muted-foreground">共 {total} 条</p>
    ) : null;
  }
  return (
    <div className="flex items-center justify-between gap-3">
      <p className="text-xs text-muted-foreground">
        第 {page} / {pages} 页{total !== undefined ? ` · 共 ${total} 条` : ""}
      </p>
      <div className="flex items-center gap-2">
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={page <= 1}
          onClick={() => onPage(page - 1)}
        >
          上一页
        </Button>
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={page >= pages}
          onClick={() => onPage(page + 1)}
        >
          下一页
        </Button>
      </div>
    </div>
  );
}
