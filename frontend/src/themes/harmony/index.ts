import type { ThemeDefinition } from "@/themes/types";

import { HarmonyHome } from "./HarmonyHome";
import {
  HarmonyAbout,
  HarmonyAlbumDetail,
  HarmonyAlbums,
  HarmonyArchives,
  HarmonyCategories,
  HarmonyCategoryPage,
  HarmonyFootprintJourney,
  HarmonyFootprints,
  HarmonyGuestbook,
  HarmonyLinks,
  HarmonyMemos,
  HarmonyPageView,
  HarmonyPostList,
  HarmonySearch,
  HarmonyShelf,
  HarmonyTagPage,
  HarmonyTags,
} from "./HarmonyPages";
import { HarmonyPostDetail } from "./HarmonyPostDetail";
import { HarmonyShell } from "./HarmonyShell";

export const harmonyTheme: ThemeDefinition = {
  id: "harmony",
  name: "HarmonyHues",
  tagline: "清爽卡片 · 蓝调点缀",
  description: "浅灰底、圆角卡片与柔和阴影，左侧导航栏、轮播头图与侧栏小组件。",
  defaultMode: "light",
  previewGradient: "linear-gradient(135deg, #f3f1ed 0%, #fbfaf8 55%, #4468cb 100%)",
  Shell: HarmonyShell,
  Home: HarmonyHome,
  PostList: HarmonyPostList,
  PostDetail: HarmonyPostDetail,
  Archives: HarmonyArchives,
  Categories: HarmonyCategories,
  CategoryPage: HarmonyCategoryPage,
  Tags: HarmonyTags,
  TagPage: HarmonyTagPage,
  About: HarmonyAbout,
  PageView: HarmonyPageView,
  Memos: HarmonyMemos,
  Shelf: HarmonyShelf,
  Links: HarmonyLinks,
  Search: HarmonySearch,
  Guestbook: HarmonyGuestbook,
  Footprints: HarmonyFootprints,
  FootprintJourney: HarmonyFootprintJourney,
  Albums: HarmonyAlbums,
  AlbumDetail: HarmonyAlbumDetail,
};
