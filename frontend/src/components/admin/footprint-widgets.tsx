"use client";

/* eslint-disable @next/next/no-img-element */

import type { FootprintAdmin } from "@/hooks/use-footprints";

export function formatDateRange(
  startedOn: string | null | undefined,
  endedOn: string | null | undefined
): string {
  if (startedOn && endedOn) return `${startedOn} — ${endedOn}`;
  if (startedOn) return `${startedOn} 出发`;
  if (endedOn) return `截至 ${endedOn}`;
  return "未填写日期";
}

export function PointThumbnails({ photos }: { photos: FootprintAdmin["photos"] }) {
  if (photos.length === 0) return null;
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      {photos.slice(0, 4).map((photo) => (
        <span
          key={photo.id}
          className="relative size-12 shrink-0 overflow-hidden rounded-md border bg-muted"
        >
          <img
            src={photo.url}
            alt={photo.original_name}
            className="absolute inset-0 size-full object-cover"
            loading="lazy"
          />
        </span>
      ))}
      {photos.length > 4 ? (
        <span className="text-xs text-muted-foreground">+{photos.length - 4}</span>
      ) : null}
    </div>
  );
}
