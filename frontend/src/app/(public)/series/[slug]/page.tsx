import type { Metadata } from "next";
import { notFound } from "next/navigation";

import {
  getSeries,
  getSiteConfig,
  PublicApiError,
  type SeriesPostsResponse,
  type SiteConfigPublic,
} from "@/lib/public-api";
import { resolveTheme } from "@/themes/registry";

export const instant = false;

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  try {
    const data = await getSeries(decodeURIComponent(slug));
    return {
      title: data.series.name,
      description: data.series.description ?? `系列「${data.series.name}」`,
      alternates: { canonical: `/series/${data.series.slug}` },
    };
  } catch {
    return { title: "系列" };
  }
}

export default async function SeriesPage({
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
  let data: SeriesPostsResponse;
  try {
    [site, data] = await Promise.all([
      getSiteConfig(),
      getSeries(decodeURIComponent(slug), page, 20),
    ]);
  } catch (error) {
    if (error instanceof PublicApiError && error.status === 404) notFound();
    throw error;
  }
  const theme = resolveTheme(site.appearance.theme);
  const View = theme.SeriesPage;
  return <View site={site} data={data} />;
}
