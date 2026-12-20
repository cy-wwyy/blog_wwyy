import type { Metadata } from "next";

import { getShelf, getSiteConfig } from "@/lib/public-api";
import { resolveTheme } from "@/themes/registry";

export const metadata: Metadata = { title: "书影" };

export const instant = false;

export default async function ShelfPage() {
  const [site, data] = await Promise.all([getSiteConfig(), getShelf()]);
  const theme = resolveTheme(site.appearance.theme);
  const View = theme.Shelf;
  return <View site={site} data={data} />;
}
