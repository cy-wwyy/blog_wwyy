"use client";

/* eslint-disable @next/next/no-img-element */

import { useEffect, useRef, useState } from "react";

import type { FootprintPhotoPublic } from "@/lib/public-api";

import { useLightboxA11y } from "./use-lightbox-a11y";

export function FootprintPointPhotos({
  photos,
  title,
}: {
  photos: FootprintPhotoPublic[];
  title?: string;
}) {
  const [index, setIndex] = useState<number | null>(null);
  const dialogRef = useRef<HTMLDivElement | null>(null);
  const count = photos.length;
  const open = index !== null;
  const active = index !== null ? photos[index] : null;

  useLightboxA11y(open, dialogRef);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setIndex(null);
      } else if (event.key === "ArrowLeft") {
        setIndex((current) =>
          current === null ? current : (current - 1 + count) % count
        );
      } else if (event.key === "ArrowRight") {
        setIndex((current) => (current === null ? current : (current + 1) % count));
      }
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
    };
  }, [open, count]);

  if (count === 0) return null;

  function step(delta: number) {
    setIndex((current) =>
      current === null ? current : (current + delta + count) % count
    );
  }

  return (
    <>
      <div className="footprint-photos">
        {photos.map((photo, photoIndex) => (
          <button
            key={photo.id}
            type="button"
            className="footprint-photo"
            onClick={() => setIndex(photoIndex)}
            aria-label={`查看第 ${photoIndex + 1} 张图片`}
          >
            <img
              src={photo.url}
              alt={title ? `${title} 图片 ${photoIndex + 1}` : ""}
              width={photo.width ?? undefined}
              height={photo.height ?? undefined}
              loading="lazy"
              decoding="async"
            />
          </button>
        ))}
      </div>

      {active ? (
        <div
          ref={dialogRef}
          className="footprint-lightbox is-open"
          role="dialog"
          aria-modal="true"
          aria-label={title ? `${title} · 图片预览` : "图片预览"}
          tabIndex={-1}
          onClick={() => setIndex(null)}
        >
          <button
            type="button"
            className="footprint-lightbox__close"
            aria-label="关闭预览"
            onClick={(event) => {
              event.stopPropagation();
              setIndex(null);
            }}
          >
            ×
          </button>
          {count > 1 ? (
            <button
              type="button"
              className="footprint-lightbox__nav footprint-lightbox__nav--prev"
              aria-label="上一张"
              onClick={(event) => {
                event.stopPropagation();
                step(-1);
              }}
            >
              ‹
            </button>
          ) : null}
          <div className="footprint-lightbox__stage">
            <img
              className="footprint-lightbox__img"
              src={active.url}
              alt=""
              onClick={() => setIndex(null)}
            />
          </div>
          {count > 1 ? (
            <span className="footprint-lightbox__counter">
              {(index ?? 0) + 1} / {count}
            </span>
          ) : null}
          {count > 1 ? (
            <button
              type="button"
              className="footprint-lightbox__nav footprint-lightbox__nav--next"
              aria-label="下一张"
              onClick={(event) => {
                event.stopPropagation();
                step(1);
              }}
            >
              ›
            </button>
          ) : null}
        </div>
      ) : null}
    </>
  );
}
