"use client";

/* eslint-disable @next/next/no-img-element */

import { useEffect, useRef, useState } from "react";

import type { components } from "@/lib/api/schema";

import { useLightboxA11y } from "./use-lightbox-a11y";

type AlbumPhotoPublic = components["schemas"]["AlbumPhotoPublic"];

const ZOOM_SCALE = 2;
const DRAG_THRESHOLD = 3;

function ChevronIcon({ direction }: { direction: "left" | "right" }) {
  return (
    <svg
      viewBox="0 0 24 24"
      width="22"
      height="22"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {direction === "left" ? <path d="M15 5l-7 7 7 7" /> : <path d="M9 5l7 7-7 7" />}
    </svg>
  );
}

function CloseIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      width="20"
      height="20"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      aria-hidden="true"
    >
      <path d="M6 6l12 12M18 6 6 18" />
    </svg>
  );
}

interface DragState {
  pointerId: number;
  startX: number;
  startY: number;
  startTx: number;
  startTy: number;
}

interface ZoomState {
  scale: number;
  tx: number;
  ty: number;
}

export function AlbumGallery({
  photos,
  title,
}: {
  photos: AlbumPhotoPublic[];
  title?: string;
}) {
  const [index, setIndex] = useState<number | null>(null);
  const [zoom, setZoom] = useState<ZoomState | null>(null);
  const [dragging, setDragging] = useState(false);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const imgRef = useRef<HTMLImageElement | null>(null);
  const dragRef = useRef<DragState | null>(null);
  const movedRef = useRef(false);
  const dialogRef = useRef<HTMLDivElement | null>(null);
  const open = index !== null;
  const count = photos.length;
  const active = index !== null ? photos[index] : null;

  useLightboxA11y(open, dialogRef);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setZoom(null);
        setDragging(false);
        dragRef.current = null;
        setIndex(null);
      } else if (event.key === "ArrowLeft") {
        setZoom(null);
        setDragging(false);
        dragRef.current = null;
        setIndex((current) =>
          current === null ? current : (current - 1 + count) % count
        );
      } else if (event.key === "ArrowRight") {
        setZoom(null);
        setDragging(false);
        dragRef.current = null;
        setIndex((current) => (current === null ? current : (current + 1) % count));
      }
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
    };
  }, [open, count]);

  if (count === 0) return null;

  function resetZoom() {
    dragRef.current = null;
    movedRef.current = false;
    setDragging(false);
    setZoom(null);
  }

  function closeLightbox() {
    resetZoom();
    setIndex(null);
  }

  function step(delta: number) {
    resetZoom();
    setIndex((current) =>
      current === null ? current : (current + delta + count) % count
    );
  }

  function clampPan(tx: number, ty: number, scale: number) {
    const img = imgRef.current;
    const stage = stageRef.current;
    if (!img || !stage) return { tx, ty };
    const maxX = Math.max(0, (img.offsetWidth * scale - stage.clientWidth) / 2);
    const maxY = Math.max(0, (img.offsetHeight * scale - stage.clientHeight) / 2);
    return {
      tx: Math.min(maxX, Math.max(-maxX, tx)),
      ty: Math.min(maxY, Math.max(-maxY, ty)),
    };
  }

  function zoomInAt(clientX: number, clientY: number) {
    const img = imgRef.current;
    if (!img) return;
    const rect = img.getBoundingClientRect();
    const centerX = rect.left + rect.width / 2;
    const centerY = rect.top + rect.height / 2;
    // Keep the clicked point fixed while scaling around the image center.
    const rawTx = (clientX - centerX) * (1 - ZOOM_SCALE);
    const rawTy = (clientY - centerY) * (1 - ZOOM_SCALE);
    const { tx, ty } = clampPan(rawTx, rawTy, ZOOM_SCALE);
    setZoom({ scale: ZOOM_SCALE, tx, ty });
  }

  function handleImageClick(event: React.MouseEvent<HTMLImageElement>) {
    event.stopPropagation();
    if (movedRef.current) {
      movedRef.current = false;
      return;
    }
    if (zoom) {
      resetZoom();
      return;
    }
    zoomInAt(event.clientX, event.clientY);
  }

  function handleImageKeyDown(event: React.KeyboardEvent<HTMLImageElement>) {
    if (event.key !== "Enter" && event.key !== " ") return;
    event.preventDefault();
    if (zoom) {
      resetZoom();
      return;
    }
    const img = imgRef.current;
    if (!img) return;
    const rect = img.getBoundingClientRect();
    zoomInAt(rect.left + rect.width / 2, rect.top + rect.height / 2);
  }

  function handlePointerDown(event: React.PointerEvent<HTMLImageElement>) {
    if (!zoom) return;
    if (event.pointerType === "mouse" && event.button !== 0) return;
    movedRef.current = false;
    dragRef.current = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      startTx: zoom.tx,
      startTy: zoom.ty,
    };
    event.currentTarget.setPointerCapture(event.pointerId);
    setDragging(true);
  }

  function handlePointerMove(event: React.PointerEvent<HTMLImageElement>) {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    const dx = event.clientX - drag.startX;
    const dy = event.clientY - drag.startY;
    if (Math.abs(dx) > DRAG_THRESHOLD || Math.abs(dy) > DRAG_THRESHOLD) {
      movedRef.current = true;
    }
    if (!movedRef.current) return;
    setZoom((current) => {
      if (!current) return current;
      const { tx, ty } = clampPan(drag.startTx + dx, drag.startTy + dy, current.scale);
      return { ...current, tx, ty };
    });
  }

  function handlePointerUp(event: React.PointerEvent<HTMLImageElement>) {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    dragRef.current = null;
    setDragging(false);
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
  }

  return (
    <>
      <div className="album-gallery">
        {photos.map((photo, photoIndex) => (
          <figure key={photo.id} className="album-photo">
            <button
              type="button"
              className="album-photo__btn"
              onClick={() => {
                resetZoom();
                setIndex(photoIndex);
              }}
              aria-label={
                photo.caption
                  ? `查看照片：${photo.caption}`
                  : `查看第 ${photoIndex + 1} 张照片`
              }
            >
              <img
                src={photo.url}
                alt={photo.caption ?? ""}
                width={photo.width ?? undefined}
                height={photo.height ?? undefined}
                loading="lazy"
                decoding="async"
              />
            </button>
            {photo.caption ? (
              <figcaption className="album-photo__caption">{photo.caption}</figcaption>
            ) : null}
          </figure>
        ))}
      </div>

      {active ? (
        <div
          ref={dialogRef}
          className="album-lightbox is-open"
          role="dialog"
          aria-modal="true"
          aria-label={title ? `${title} · 照片预览` : "照片预览"}
          tabIndex={-1}
          onClick={closeLightbox}
        >
          <button
            type="button"
            className="album-lightbox__close"
            aria-label="关闭预览"
            onClick={(event) => {
              event.stopPropagation();
              closeLightbox();
            }}
          >
            <CloseIcon />
          </button>
          {count > 1 ? (
            <button
              type="button"
              className="album-lightbox__nav album-lightbox__nav--prev"
              aria-label="上一张"
              onClick={(event) => {
                event.stopPropagation();
                step(-1);
              }}
            >
              <ChevronIcon direction="left" />
            </button>
          ) : null}
          <div
            ref={stageRef}
            className={`album-lightbox__stage${zoom ? " is-zoomed" : ""}${
              dragging ? " is-dragging" : ""
            }`}
            onClick={closeLightbox}
          >
            <img
              ref={imgRef}
              className="album-lightbox__img"
              src={active.url}
              alt={active.caption ?? ""}
              style={
                zoom
                  ? { transform: `translate(${zoom.tx}px, ${zoom.ty}px) scale(${zoom.scale})` }
                  : undefined
              }
              role="button"
              tabIndex={0}
              draggable={false}
              aria-label={zoom ? "缩小图片" : "放大图片"}
              title={zoom ? "再次点击还原，按住拖动平移" : "点击放大"}
              onClick={handleImageClick}
              onKeyDown={handleImageKeyDown}
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
              onPointerCancel={handlePointerUp}
            />
          </div>
          {active.caption ? (
            <div className="album-lightbox__caption">{active.caption}</div>
          ) : null}
          {count > 1 ? (
            <span className="album-lightbox__counter">
              {(index ?? 0) + 1} / {count}
            </span>
          ) : null}
          {count > 1 ? (
            <button
              type="button"
              className="album-lightbox__nav album-lightbox__nav--next"
              aria-label="下一张"
              onClick={(event) => {
                event.stopPropagation();
                step(1);
              }}
            >
              <ChevronIcon direction="right" />
            </button>
          ) : null}
        </div>
      ) : null}
    </>
  );
}
