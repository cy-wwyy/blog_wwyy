import type { Metadata } from "next";

import { getSiteConfig, getTags, searchPosts } from "@/lib/public-api";
import { resolveTheme } from "@/themes/registry";

export const metadata: Metadata = { title: "搜索" };

export const instant = false;

export default async function SearchPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  const { q } = await searchParams;
  const query = (q ?? "").trim();
  const [site, data, tags] = await Promise.all([
    getSiteConfig(),
    query
      ? searchPosts(query)
      : Promise.resolve({ query: "", items: [], total: 0 }),
    getTags().catch(() => []),
  ]);
  const theme = resolveTheme(site.appearance.theme);
  const View = theme.Search;
  return <View site={site} query={query} data={data} tags={tags} />;
}
