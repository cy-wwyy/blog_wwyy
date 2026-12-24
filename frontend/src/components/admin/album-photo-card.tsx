"use client";

/* eslint-disable @next/next/no-img-element */

import { ArrowLeftIcon, ArrowRightIcon, Trash2Icon } from "lucide-react";
import { useState } from "react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Field, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import type { AlbumPhotoAdmin } from "@/hooks/use-albums";

export function AlbumPhotoCard({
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
