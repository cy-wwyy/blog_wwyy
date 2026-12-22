export interface ThemeCatalogItem {
  id: "flavor" | "harmony";
  name: string;
  tagline: string;
  description: string;
  defaultMode: "dark" | "light";
  previewGradient: string;
  features: string[];
}

export const THEME_CATALOG: ThemeCatalogItem[] = [
  {
    id: "flavor",
    name: "Flavor",
    tagline: "黑纸白字 · 一点朱砂红",
    description:
      "极简阅读体验：固定半透明顶栏、通栏头图、桌面四宫格 / 手机聚光灯热门文章、文章页沉浸题图与克制红色点缀。",
    defaultMode: "dark",
    previewGradient: "linear-gradient(135deg, #0b0b0c 0%, #232326 55%, #ff3546 100%)",
    features: ["深色默认", "可切浅色", "通栏 Hero", "侧栏标签"],
  },
  {
    id: "harmony",
    name: "HarmonyHues",
    tagline: "清爽卡片 · 蓝调点缀",
    description:
      "浅灰底圆角卡片与柔和阴影：左侧导航栏、轮播头图、三栏卡片流、日期一言 / 热门排行 / 最新评论小组件。",
    defaultMode: "light",
    previewGradient: "linear-gradient(135deg, #f3f1ed 0%, #fbfaf8 55%, #4468cb 100%)",
    features: ["浅色默认", "可切深色", "卡片流", "侧栏小组件"],
  },
];

export const DEFAULT_THEME_ID = "harmony";

export function themeCatalogItem(id: string | undefined | null): ThemeCatalogItem {
  return (
    THEME_CATALOG.find((item) => item.id === id) ??
    (THEME_CATALOG.find((item) => item.id === DEFAULT_THEME_ID) as ThemeCatalogItem)
  );
}
