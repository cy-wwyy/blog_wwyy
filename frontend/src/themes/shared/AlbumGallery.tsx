"use client";

/* eslint-disable @next/next/no-img-element */

import { useCallback, useEffect, useRef, useState } from "react";

import type { components } from "@/lib/api/schema";
import { ALBUM_PHOTOS_PAGE_SIZE } from "@/lib/albums";

import { useLightboxA11y } from "./use-lightbox-a11y";

type AlbumPhotoPublic = components["schemas"]["AlbumPhotoPublic"];
type AlbumPhotoListResponse = components["schemas"]["AlbumPhotoListResponse"];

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
  slug,
  total,
}: {
  photos: AlbumPhotoPublic[];
  title?: string;
  slug?: string;
  total?: number;
}) {
  const [items, setItems] = useState<AlbumPhotoPublic[]>(photos);
  const [totalCount, setTotalCount] = useState(total ?? photos.length);
  const [hasMore, setHasMore] = useState(
    Boolean(slug) && photos.length < (total ?? photos.length)
  );
  const [loadingMore, setLoadingMore] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [index, setIndex] = useState<number | null>(null);
  const [zoom, setZoom] = useState<ZoomState | null>(null);
  const [dragging, setDragging] = useState(false);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const imgRef = useRef<HTMLImageElement | null>(null);
  const dragRef = useRef<DragState | null>(null);
  const movedRef = useRef(false);
  const dialogRef = useRef<HTMLDivElement | null>(null);
  const sentinelRef = useRef<HTMLDivElement | null>(null);
  const itemsRef = useRef<AlbumPhotoPublic[]>(photos);
  const nextPageRef = useRef(2);
  const inFlightRef = useRef<Promise<AlbumPhotoPublic[]> | null>(null);
  const exhaustedRef = useRef(
    !slug || photos.length >= (total ?? photos.length)
  );
  const open = index !== null;
  const count = items.length;
  const active = index !== null ? (items[index] ?? null) : null;

  useLightboxA11y(open, dialogRef);

  const loadMore = useCallback(async (): Promise<AlbumPhotoPublic[]> => {
    if (inFlightRef.current) return inFlightRef.current;
    if (!slug || exhaustedRef.current) return [];
    const targetPage = nextPageRef.current;
    const request = (async () => {
      setLoadingMore(true);
      setLoadError(null);
      try {
        const response = await fetch(
          `/api/v1/public/albums/${encodeURIComponent(slug)}/photos?page=${targetPage}&page_size=${ALBUM_PHOTOS_PAGE_SIZE}`
        );
        if (!response.ok) {
          throw new Error(`加载失败（${response.status}）`);
        }
        const data = (await response.json()) as AlbumPhotoListResponse;
        nextPageRef.current = targetPage + 1;
        setTotalCount(data.total);
        if (targetPage >= data.pages || data.items.length === 0) {
          exhaustedRef.current = true;
          setHasMore(false);
        }
        const seen = new Set(itemsRef.current.map((photo) => photo.id));
        const appended = data.items.filter((photo) => !seen.has(photo.id));
        if (appended.length > 0) {
          const next = [...itemsRef.current, ...appended];
          itemsRef.current = next;
          setItems(next);
        }
        return appended;
      } catch (error) {
        setLoadError((error as Error).message || "加载更多照片失败");
        return [];
      } finally {
        setLoadingMore(false);
      }
    })();
    inFlightRef.current = request;
    try {
      return await request;
    } finally {
      if (inFlightRef.current === request) inFlightRef.current = null;
    }
  }, [slug]);

  const resetZoom = useCallback(() => {
    dragRef.current = null;
    movedRef.current = false;
    setDragging(false);
    setZoom(null);
  }, []);

  const stepPrev = useCallback(() => {
    resetZoom();
    setIndex((current) => {
      if (current === null) return current;
      const totalItems = itemsRef.current.length;
      return (current - 1 + totalItems) % totalItems;
    });
  }, [resetZoom]);

  const stepNext = useCallback(async () => {
    if (index === null) return;
    resetZoom();
    if (index >= itemsRef.current.length - 1) {
      if (!exhaustedRef.current) {
        const added = await loadMore();
        if (added.length > 0) {
          setIndex(index + 1);
          return;
        }
        if (!exhaustedRef.current) return;
      }
      if (itemsRef.current.length <= 1) return;
      setIndex(0);
      return;
    }
    setIndex(index + 1);
  }, [index, loadMore, resetZoom]);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        resetZoom();
        setIndex(null);
      } else if (event.key === "ArrowLeft") {
        stepPrev();
      } else if (event.key === "ArrowRight") {
        void stepNext();
      }
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
    };
  }, [open, resetZoom, stepNext, stepPrev]);

  useEffect(() => {
    if (!hasMore || loadError) return;
    const node = sentinelRef.current;
    if (!node) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          void loadMore();
        }
      },
      { rootMargin: "600px 0px" }
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [hasMore, loadError, loadMore, items.length]);

  useEffect(() => {
    if (!open || index === null || !hasMore || loadError) return;
    if (index < items.length - 3) return;
    const timer = window.setTimeout(() => {
      void loadMore();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [open, index, items.length, hasMore, loadError, loadMore]);

  if (count === 0) return null;

  function closeLightbox() {
    resetZoom();
    setIndex(null);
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
        {items.map((photo, photoIndex) => (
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
                src={photo.thumbnail_url ?? photo.url}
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

      {hasMore && !loadError ? (
        <div ref={sentinelRef} className="album-gallery__sentinel" aria-hidden="true" />
      ) : null}
      {loadingMore ? (
        <p className="album-gallery__status" role="status">
          正在加载更多照片…
        </p>
      ) : null}
      {loadError ? (
        <p className="album-gallery__status album-gallery__status--error" role="status">
          加载更多照片失败：{loadError}
          <button type="button" onClick={() => void loadMore()}>
            重试
          </button>
        </p>
      ) : null}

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
          {totalCount > 1 ? (
            <button
              type="button"
              className="album-lightbox__nav album-lightbox__nav--prev"
              aria-label="上一张"
              onClick={(event) => {
                event.stopPropagation();
                stepPrev();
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
          {totalCount > 1 ? (
            <span className="album-lightbox__counter">
              {(index ?? 0) + 1} / {totalCount}
            </span>
          ) : null}
          {totalCount > 1 ? (
            <button
              type="button"
              className="album-lightbox__nav album-lightbox__nav--next"
              aria-label="下一张"
              onClick={(event) => {
                event.stopPropagation();
                void stepNext();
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
