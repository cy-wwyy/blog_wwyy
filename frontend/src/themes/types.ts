import type { ComponentType, ReactNode } from "react";

import type {
  ArchiveYear,
  CategoryPostsResponse,
  CategoryWithCount,
  FriendLinkPublicListResponse,
  HomeResponse,
  MemoPublicListResponse,
  PagePublic,
  PostBrief,
  PostDetailPublic,
  PostListResponse,
  SearchResponse,
  SeriesPostsResponse,
  SeriesWithCount,
  ShelfListPublicResponse,
  SiteConfigPublic,
  TagPostsResponse,
  TagWithCount,
} from "@/lib/public-api";

export type ThemeId = "flavor" | "harmony";

export interface ThemeShellProps {
  site: SiteConfigPublic;
  categoryCount: number;
  tagCount: number;
  categories: CategoryWithCount[];
  randomPost: PostBrief | null;
  children: ReactNode;
}

export interface HomePageProps {
  site: SiteConfigPublic;
  data: HomeResponse;
}

export interface PostListPageProps {
  site: SiteConfigPublic;
  data: PostListResponse;
}

export interface PostDetailPageProps {
  site: SiteConfigPublic;
  post: PostDetailPublic;
  preview?: boolean;
}

export interface ArchivesPageProps {
  site: SiteConfigPublic;
  data: ArchiveYear[];
}

export interface CategoriesPageProps {
  site: SiteConfigPublic;
  data: CategoryWithCount[];
}

export interface CategoryPageProps {
  site: SiteConfigPublic;
  data: CategoryPostsResponse;
}

export interface TagsPageProps {
  site: SiteConfigPublic;
  data: TagWithCount[];
}

export interface TagPageProps {
  site: SiteConfigPublic;
  data: TagPostsResponse;
}

export interface AboutPageProps {
  site: SiteConfigPublic;
  page: PagePublic;
}

export interface PageViewProps {
  site: SiteConfigPublic;
  page: PagePublic;
}

export interface MemosPageProps {
  site: SiteConfigPublic;
  data: MemoPublicListResponse;
}

export interface ShelfPageProps {
  site: SiteConfigPublic;
  data: ShelfListPublicResponse;
}

export interface LinksPageProps {
  site: SiteConfigPublic;
  data: FriendLinkPublicListResponse;
}

export interface SearchPageProps {
  site: SiteConfigPublic;
  query: string;
  data: SearchResponse;
  tags?: TagWithCount[];
}

export interface SeriesListPageProps {
  site: SiteConfigPublic;
  data: SeriesWithCount[];
}

export interface SeriesPageProps {
  site: SiteConfigPublic;
  data: SeriesPostsResponse;
}

export interface GuestbookPageProps {
  site: SiteConfigPublic;
}

export interface FootprintsPageProps {
  site: SiteConfigPublic;
}

export interface AlbumsPageProps {
  site: SiteConfigPublic;
}

export interface ThemeDefinition {
  id: ThemeId;
  name: string;
  tagline: string;
  description: string;
  defaultMode: "dark" | "light";
  previewGradient: string;
  Shell: ComponentType<ThemeShellProps>;
  Home: ComponentType<HomePageProps>;
  PostList: ComponentType<PostListPageProps>;
  PostDetail: ComponentType<PostDetailPageProps>;
  Archives: ComponentType<ArchivesPageProps>;
  Categories: ComponentType<CategoriesPageProps>;
  CategoryPage: ComponentType<CategoryPageProps>;
  Tags: ComponentType<TagsPageProps>;
  TagPage: ComponentType<TagPageProps>;
  About: ComponentType<AboutPageProps>;
  PageView: ComponentType<PageViewProps>;
  Memos: ComponentType<MemosPageProps>;
  Shelf: ComponentType<ShelfPageProps>;
  Links: ComponentType<LinksPageProps>;
  Search: ComponentType<SearchPageProps>;
  SeriesList: ComponentType<SeriesListPageProps>;
  SeriesPage: ComponentType<SeriesPageProps>;
  Guestbook: ComponentType<GuestbookPageProps>;
  Footprints: ComponentType<FootprintsPageProps>;
  Albums: ComponentType<AlbumsPageProps>;
}

export interface ThemeModeContextValue {
  defaultMode: "dark" | "light";
}
