import type { Metadata } from "next";
import { notFound } from "next/navigation";

import {
  getCategory,
  getSiteConfig,
  PublicApiError,
  type CategoryPostsResponse,
  type SiteConfigPublic,
} from "@/lib/public-api";
import { FEED_ALTERNATE_TYPES } from "@/lib/feeds";
import { resolveTheme } from "@/themes/registry";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  return {
    alternates: {
      types: {
        ...FEED_ALTERNATE_TYPES,
        "application/rss+xml": `/feed/category/${encodeURIComponent(slug)}`,
      },
    },
  };
}

export const instant = false;

export default async function CategoryPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ page?: string }>;
}) {
  const { slug } = await params;
  const { page: pageParam } = await searchParams;
  const parsed = Number.parseInt(pageParam ?? "1", 10);
  const page = Number.isFinite(parsed) && parsed > 0 ? parsed : 1;
  let site: SiteConfigPublic;
  let data: CategoryPostsResponse;
  try {
    [site, data] = await Promise.all([
      getSiteConfig(),
      getCategory(decodeURIComponent(slug), page, 12),
    ]);
  } catch (error) {
    if (error instanceof PublicApiError && error.status === 404) notFound();
    throw error;
  }
  const theme = resolveTheme(site.appearance.theme);
  const View = theme.CategoryPage;
  return <View site={site} data={data} />;
}
