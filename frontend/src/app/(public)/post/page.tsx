import type { Metadata } from "next";

import { getPosts, getSiteConfig } from "@/lib/public-api";
import { resolveTheme } from "@/themes/registry";

export const metadata: Metadata = { title: "文章" };

export const instant = false;

export default async function PostListPage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string }>;
}) {
  const { page: pageParam } = await searchParams;
  const parsed = Number.parseInt(pageParam ?? "1", 10);
  const page = Number.isFinite(parsed) && parsed > 0 ? parsed : 1;
  const [site, data] = await Promise.all([
    getSiteConfig(),
    getPosts({ page, pageSize: 12 }),
  ]);
  const theme = resolveTheme(site.appearance.theme);
  const View = theme.PostList;
  return <View site={site} data={data} />;
}
