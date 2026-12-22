import "server-only";

import { cookies } from "next/headers";

import { ALBUM_PHOTOS_PAGE_SIZE } from "./albums";
import type { components } from "./api/schema";

export type SiteConfigPublic = components["schemas"]["SiteConfigPublic"];
export type HomeResponse = components["schemas"]["HomeResponse"];
export type PostCardPublic = components["schemas"]["PostCardPublic"];
export type PostDetailPublic = components["schemas"]["PostDetailPublic"];
export type PostListResponse = components["schemas"]["PostListResponse"];
export type PostNavItem = components["schemas"]["PostNavItem"];
export type ArchiveYear = components["schemas"]["ArchiveYear"];
export type ArchiveMonth = components["schemas"]["ArchiveMonth"];
export type CategoryPublic = components["schemas"]["CategoryPublic"];
export type CategoryWithCount = components["schemas"]["CategoryWithCount"];
export type CategoryPostsResponse = components["schemas"]["CategoryPostsResponse"];
export type TagPublic = components["schemas"]["TagPublic"];
export type TagWithCount = components["schemas"]["TagWithCount"];
export type TagPostsResponse = components["schemas"]["TagPostsResponse"];
export type SearchResponse = components["schemas"]["SearchResponse"];
export type PagePublic = components["schemas"]["PagePublic"];
export type MemoPublic = components["schemas"]["MemoPublic"];
export type MemoPublicListResponse = components["schemas"]["MemoPublicListResponse"];
export type ShelfItemPublic = components["schemas"]["ShelfItemPublic"];
export type ShelfListPublicResponse = components["schemas"]["ShelfListPublicResponse"];
export type CommentPublic = components["schemas"]["CommentPublic"];
export type CommentListResponse = components["schemas"]["CommentListResponse"];
export type PostBrief = components["schemas"]["PostBrief"];
export type PostCardPublicOrNull = PostCardPublic | null;
export type AlbumPhotoPublic = components["schemas"]["AlbumPhotoPublic"];
export type AlbumPhotoListResponse =
  components["schemas"]["AlbumPhotoListResponse"];
export type AlbumPublic = components["schemas"]["AlbumPublic"];
export type AlbumDetailPublic = components["schemas"]["AlbumDetailPublic"];
export type FootprintPhotoPublic = components["schemas"]["FootprintPhotoPublic"];
export type FootprintPublic = components["schemas"]["FootprintPublic"];
export type JourneyDetailPublic = components["schemas"]["JourneyDetailPublic"];
export type PublicFootprintsResponse =
  components["schemas"]["PublicFootprintsResponse"];
export type RandomPostResponse = components["schemas"]["RandomPostResponse"];
export type TocItem = components["schemas"]["TocItem"];
export type GuestbookMessagePublic = components["schemas"]["GuestbookMessagePublic"];
export type GuestbookListResponse = components["schemas"]["GuestbookListResponse"];

export class PublicApiError extends Error {
  status: number;

  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

export const PUBLIC_API_BASE =
  process.env.INTERNAL_API_URL ?? process.env.API_URL ?? "http://localhost:8000";

type QueryValue = string | number | boolean | undefined | null;

export async function publicApiGet<T>(
  path: string,
  options: { query?: Record<string, QueryValue>; forwardCookies?: boolean } = {}
): Promise<T> {
  const url = new URL(`/api/v1${path}`, PUBLIC_API_BASE);
  if (options.query) {
    for (const [key, value] of Object.entries(options.query)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
  }
  const headers: Record<string, string> = { Accept: "application/json" };
  if (options.forwardCookies) {
    try {
      const store = await cookies();
      const cookie = store.toString();
      if (cookie) headers.cookie = cookie;
    } catch {
      // cookies() is unavailable in some build contexts; public data still loads.
    }
  }
  const response = await fetch(url, { headers, cache: "no-store" });
  if (!response.ok) {
    throw new PublicApiError(response.status, `Request failed: ${path}`);
  }
  return (await response.json()) as T;
}

export function getSiteConfig(): Promise<SiteConfigPublic> {
  return publicApiGet<SiteConfigPublic>("/public/site");
}

export function getHome(): Promise<HomeResponse> {
  return publicApiGet<HomeResponse>("/public/home");
}

export function getPost(slug: string): Promise<PostDetailPublic> {
  return publicApiGet<PostDetailPublic>(`/public/posts/${encodeURIComponent(slug)}`, {
    forwardCookies: true,
  });
}

export function getPreviewPost(id: string, token: string): Promise<PostDetailPublic> {
  return publicApiGet<PostDetailPublic>(
    `/public/preview/${encodeURIComponent(id)}`,
    { query: { token } }
  );
}

export function getPreviewPage(id: string, token: string): Promise<PagePublic> {
  return publicApiGet<PagePublic>(`/public/preview/page/${encodeURIComponent(id)}`, {
    query: { token },
  });
}

export function getPreviewMemo(id: string, token: string): Promise<MemoPublic> {
  return publicApiGet<MemoPublic>(`/public/preview/memo/${encodeURIComponent(id)}`, {
    query: { token },
  });
}

export function getRandomPost(): Promise<RandomPostResponse> {
  return publicApiGet<RandomPostResponse>("/public/random-post");
}

export function getAlbums(): Promise<AlbumPublic[]> {
  return publicApiGet<AlbumPublic[]>("/public/albums");
}

export function getAlbum(
  slug: string,
  options: { includePhotos?: boolean } = {}
): Promise<AlbumDetailPublic> {
  return publicApiGet<AlbumDetailPublic>(
    `/public/albums/${encodeURIComponent(slug)}`,
    {
      query: {
        include_photos: options.includePhotos === false ? false : undefined,
      },
    }
  );
}

export function getAlbumPhotos(
  slug: string,
  page = 1,
  pageSize = ALBUM_PHOTOS_PAGE_SIZE
): Promise<AlbumPhotoListResponse> {
  return publicApiGet<AlbumPhotoListResponse>(
    `/public/albums/${encodeURIComponent(slug)}/photos`,
    { query: { page, page_size: pageSize } }
  );
}

export function getFootprints(): Promise<PublicFootprintsResponse> {
  return publicApiGet<PublicFootprintsResponse>("/public/footprints");
}

export function getFootprintJourney(slug: string): Promise<JourneyDetailPublic> {
  return publicApiGet<JourneyDetailPublic>(
    `/public/footprints/${encodeURIComponent(slug)}`
  );
}

export function getPosts(params: {
  page?: number;
  pageSize?: number;
  category?: string;
  tag?: string;
}): Promise<PostListResponse> {
  return publicApiGet<PostListResponse>("/public/posts", {
    query: {
      page: params.page ?? 1,
      page_size: params.pageSize ?? 10,
      category: params.category,
      tag: params.tag,
    },
  });
}

export function getArchives(): Promise<ArchiveYear[]> {
  return publicApiGet<ArchiveYear[]>("/public/archives");
}

export function getCategories(): Promise<CategoryWithCount[]> {
  return publicApiGet<CategoryWithCount[]>("/public/categories");
}

export function getCategory(
  slug: string,
  page = 1,
  pageSize = 10
): Promise<CategoryPostsResponse> {
  return publicApiGet<CategoryPostsResponse>(
    `/public/categories/${encodeURIComponent(slug)}`,
    { query: { page, page_size: pageSize } }
  );
}

export function getTags(): Promise<TagWithCount[]> {
  return publicApiGet<TagWithCount[]>("/public/tags");
}

export function getTag(slug: string, page = 1, pageSize = 10): Promise<TagPostsResponse> {
  return publicApiGet<TagPostsResponse>(`/public/tags/${encodeURIComponent(slug)}`, {
    query: { page, page_size: pageSize },
  });
}

export function searchPosts(
  q: string,
  page = 1,
  pageSize = 10
): Promise<SearchResponse> {
  return publicApiGet<SearchResponse>("/public/search", {
    query: { q, page, page_size: pageSize },
  });
}

export function getPage(slug: string): Promise<PagePublic> {
  return publicApiGet<PagePublic>(`/public/pages/${encodeURIComponent(slug)}`);
}

export function getMemos(page = 1): Promise<MemoPublicListResponse> {
  return publicApiGet<MemoPublicListResponse>("/public/memos", {
    query: { page, page_size: 20 },
  });
}

export function getShelf(): Promise<ShelfListPublicResponse> {
  return publicApiGet<ShelfListPublicResponse>("/public/shelf");
}
