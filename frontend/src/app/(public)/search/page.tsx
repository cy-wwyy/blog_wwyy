import type { Metadata } from "next";

import { getSiteConfig, getTags, searchPosts } from "@/lib/public-api";
import { resolveTheme } from "@/themes/registry";

export const metadata: Metadata = { title: "搜索" };

export const instant = false;

export default async function SearchPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; page?: string }>;
}) {
  const { q, page: pageParam } = await searchParams;
  const query = (q ?? "").trim();
  const page = Math.max(1, Number.parseInt(pageParam ?? "1", 10) || 1);
  const [site, data, tags] = await Promise.all([
    getSiteConfig(),
    query
      ? searchPosts(query, page)
      : Promise.resolve({
          query: "",
          items: [],
          total: 0,
          page: 1,
          page_size: 10,
          pages: 0,
        }),
    getTags().catch(() => []),
  ]);
  const theme = resolveTheme(site.appearance.theme);
  const View = theme.Search;
  return <View site={site} query={query} data={data} tags={tags} />;
}
