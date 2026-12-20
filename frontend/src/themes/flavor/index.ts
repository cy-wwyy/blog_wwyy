import type { ThemeDefinition } from "@/themes/types";

import { FlavorHome } from "./FlavorHome";
import { FlavorPostDetail } from "./FlavorPostDetail";
import {
  FlavorAbout,
  FlavorAlbumDetail,
  FlavorAlbums,
  FlavorArchives,
  FlavorCategories,
  FlavorCategoryPage,
  FlavorFootprintJourney,
  FlavorFootprints,
  FlavorGuestbook,
  FlavorLinks,
  FlavorMemos,
  FlavorPageView,
  FlavorPostList,
  FlavorSearch,
  FlavorTagPage,
  FlavorTags,
} from "./FlavorPages";
import { FlavorShelf } from "./FlavorShelf";
import { FlavorShell } from "./FlavorShell";

export const flavorTheme: ThemeDefinition = {
  id: "flavor",
  name: "Flavor",
  tagline: "黑纸白字 · 一点朱砂红",
  description: "极简阅读体验，固定顶栏、通栏头图与克制的红色点缀。",
  defaultMode: "dark",
  previewGradient: "linear-gradient(135deg, #0b0b0c 0%, #232326 55%, #ff3546 100%)",
  Shell: FlavorShell,
  Home: FlavorHome,
  PostList: FlavorPostList,
  PostDetail: FlavorPostDetail,
  Archives: FlavorArchives,
  Categories: FlavorCategories,
  CategoryPage: FlavorCategoryPage,
  Tags: FlavorTags,
  TagPage: FlavorTagPage,
  About: FlavorAbout,
  PageView: FlavorPageView,
  Memos: FlavorMemos,
  Shelf: FlavorShelf,
  Links: FlavorLinks,
  Search: FlavorSearch,
  Guestbook: FlavorGuestbook,
  Footprints: FlavorFootprints,
  FootprintJourney: FlavorFootprintJourney,
  Albums: FlavorAlbums,
  AlbumDetail: FlavorAlbumDetail,
};
