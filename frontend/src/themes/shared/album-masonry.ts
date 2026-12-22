import type { components } from "@/lib/api/schema";

export type AlbumPhotoPublic = components["schemas"]["AlbumPhotoPublic"];

export const MOBILE_BREAKPOINT = 768;
export const ABOVE_BUFFER_TOTAL = 4;
export const BELOW_BUFFER_TOTAL = 8;

const FALLBACK_ASPECT_RATIO = 3 / 4;
const CAPTION_PADDING = 20;
const CAPTION_LINE_HEIGHT = 21;
const CAPTION_CHAR_WIDTH = 12;

export interface PlacedPhoto {
  photo: AlbumPhotoPublic;
  index: number;
  top: number;
  height: number;
}

export interface MasonryLayout {
  columns: PlacedPhoto[][];
}

export interface GalleryRange {
  start: number;
  end: number;
}

export interface GalleryWindowState {
  ranges: GalleryRange[];
  viewTop: number;
  viewBottom: number;
}

export function columnCountForViewport(viewportWidth: number): number {
  return viewportWidth <= MOBILE_BREAKPOINT ? 2 : 3;
}

export function estimatePhotoHeight(
  photo: AlbumPhotoPublic,
  columnWidth: number
): number {
  const ratio =
    photo.width && photo.height
      ? photo.height / photo.width
      : FALLBACK_ASPECT_RATIO;
  // The figure has a 1px border; images span its content box.
  const imageHeight = Math.max(0, columnWidth - 2) * ratio + 2;
  if (!photo.caption) return imageHeight;
  const availableWidth = Math.max(60, columnWidth - 24);
  const charsPerLine = Math.max(6, Math.floor(availableWidth / CAPTION_CHAR_WIDTH));
  const lines = Math.max(1, Math.ceil(photo.caption.length / charsPerLine));
  return imageHeight + 1 + CAPTION_PADDING + lines * CAPTION_LINE_HEIGHT;
}

export function buildMasonryLayout(
  photos: AlbumPhotoPublic[],
  columnCount: number,
  columnWidth: number,
  itemGap: number
): MasonryLayout {
  const safeColumnCount = Math.max(1, columnCount);
  const columns: PlacedPhoto[][] = Array.from(
    { length: safeColumnCount },
    () => []
  );
  const heights = new Array<number>(safeColumnCount).fill(0);
  photos.forEach((photo, index) => {
    let target = 0;
    for (let column = 1; column < safeColumnCount; column += 1) {
      if (heights[column] < heights[target]) target = column;
    }
    const height = estimatePhotoHeight(photo, columnWidth);
    const top = heights[target];
    columns[target].push({ photo, index, top, height });
    heights[target] = top + height + itemGap;
  });
  return { columns };
}

export function totalColumnHeight(items: PlacedPhoto[]): number {
  if (items.length === 0) return 0;
  const last = items[items.length - 1];
  return last.top + last.height;
}

export function computeGalleryWindow(
  layout: MasonryLayout,
  galleryTop: number,
  viewportHeight: number
): GalleryWindowState {
  const columnCount = Math.max(1, layout.columns.length);
  const abovePerColumn = Math.max(
    1,
    Math.round(ABOVE_BUFFER_TOTAL / columnCount)
  );
  const belowPerColumn = Math.max(
    1,
    Math.round(BELOW_BUFFER_TOTAL / columnCount)
  );
  const viewTop = -galleryTop;
  const viewBottom = viewportHeight - galleryTop;
  const ranges = layout.columns.map((items): GalleryRange => {
    if (items.length === 0) return { start: 0, end: -1 };
    let firstVisible = -1;
    let lastVisible = -1;
    for (let i = 0; i < items.length; i += 1) {
      const item = items[i];
      if (item.top + item.height > viewTop && item.top < viewBottom) {
        if (firstVisible === -1) firstVisible = i;
        lastVisible = i;
      }
    }
    if (firstVisible === -1) {
      const columnHeight = totalColumnHeight(items);
      if (galleryTop + columnHeight <= 0) {
        return {
          start: Math.max(0, items.length - 1 - abovePerColumn),
          end: items.length - 1,
        };
      }
      if (viewBottom <= 0) {
        return { start: 0, end: -1 };
      }
      return {
        start: 0,
        end: Math.min(items.length - 1, belowPerColumn - 1),
      };
    }
    return {
      start: Math.max(0, firstVisible - abovePerColumn),
      end: Math.min(items.length - 1, lastVisible + belowPerColumn),
    };
  });
  return { ranges, viewTop, viewBottom };
}
