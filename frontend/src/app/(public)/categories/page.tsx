import type { Metadata } from "next";

import { getCategories, getSiteConfig } from "@/lib/public-api";
import { resolveTheme } from "@/themes/registry";

export const metadata: Metadata = { title: "分类" };

export const instant = false;

export default async function CategoriesPage() {
  const [site, data] = await Promise.all([getSiteConfig(), getCategories()]);
  const theme = resolveTheme(site.appearance.theme);
  const View = theme.Categories;
  return <View site={site} data={data} />;
}
