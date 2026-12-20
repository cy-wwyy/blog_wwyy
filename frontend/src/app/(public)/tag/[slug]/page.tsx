import { notFound } from "next/navigation";

import {
  getSiteConfig,
  getTag,
  PublicApiError,
  type SiteConfigPublic,
  type TagPostsResponse,
} from "@/lib/public-api";
import { resolveTheme } from "@/themes/registry";

export const instant = false;

export default async function TagPage({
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
  let data: TagPostsResponse;
  try {
    [site, data] = await Promise.all([
      getSiteConfig(),
      getTag(decodeURIComponent(slug), page, 12),
    ]);
  } catch (error) {
    if (error instanceof PublicApiError && error.status === 404) notFound();
    throw error;
  }
  const theme = resolveTheme(site.appearance.theme);
  const View = theme.TagPage;
  return <View site={site} data={data} />;
}
