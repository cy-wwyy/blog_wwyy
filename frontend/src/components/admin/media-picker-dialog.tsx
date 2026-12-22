"use client";

/* eslint-disable @next/next/no-img-element */

import { CheckIcon, ImageIcon, UploadIcon } from "lucide-react";
import { useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import { Skeleton } from "@/components/ui/skeleton";
import { Spinner } from "@/components/ui/spinner";
import { toast } from "@/components/ui/toast";
import { useAdminMedia, useUploadMedia, type MediaItem } from "@/hooks/use-media";
import { cn } from "@/lib/utils";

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
  const [uploading, setUploading] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const mediaQuery = useAdminMedia(page, 24);
  const uploadMedia = useUploadMedia();

  async function handleUpload(file: File | undefined) {
    if (!file) return;
    setUploading(true);
    try {
      const media = await uploadMedia.mutateAsync(file);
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
      setUploading(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  }

  const items = mediaQuery.data?.items ?? [];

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
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={uploading}
            onClick={() => inputRef.current?.click()}
          >
            {uploading ? <Spinner data-icon="inline-start" /> : <UploadIcon data-icon="inline-start" />}
            上传新图片
          </Button>
          {mediaQuery.data ? (
            <span className="text-xs text-muted-foreground">
              共 {mediaQuery.data.total} 张图片
            </span>
          ) : null}
        </div>

        {mediaQuery.isLoading ? (
          <div className="grid max-h-[52vh] grid-cols-3 gap-3 overflow-y-auto sm:grid-cols-4">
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
                <ImageIcon />
              </EmptyMedia>
              <EmptyTitle>媒体库还是空的</EmptyTitle>
              <EmptyDescription>点击上方按钮上传第一张图片。</EmptyDescription>
            </EmptyHeader>
          </Empty>
        ) : (
          <div className="grid max-h-[52vh] grid-cols-3 gap-3 overflow-y-auto pr-1 sm:grid-cols-4">
            {items.map((media) => {
              const selected = selectedId ? media.id === selectedId : false;
              return (
                <button
                  key={media.id}
                  type="button"
                  className={cn(
                    "group relative aspect-[4/3] w-full overflow-hidden rounded-xl border bg-muted transition-colors",
                    selected ? "border-primary ring-2 ring-primary/40" : "hover:border-primary/50"
                  )}
                  onClick={() => {
                    onSelect(media);
                    onOpenChange(false);
                  }}
                  title={media.alt_text || media.original_name}
                >
                  <img
                    src={media.thumbnail_url ?? media.url}
                    alt={media.alt_text || media.original_name}
                    className="absolute inset-0 size-full object-cover"
                    loading="lazy"
                  />
                  {selected ? (
                    <span className="absolute top-1.5 right-1.5 grid size-5 place-items-center rounded-full bg-primary text-primary-foreground">
                      <CheckIcon className="size-3" />
                    </span>
                  ) : null}
                </button>
              );
            })}
          </div>
        )}

        {mediaQuery.data && mediaQuery.data.pages > 1 ? (
          <div className="flex items-center justify-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={page <= 1}
              onClick={() => setPage((current) => Math.max(1, current - 1))}
            >
              上一页
            </Button>
            <span className="text-xs text-muted-foreground">
              {mediaQuery.data.page} / {mediaQuery.data.pages}
            </span>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={page >= mediaQuery.data.pages}
              onClick={() => setPage((current) => current + 1)}
            >
              下一页
            </Button>
          </div>
        ) : null}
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
