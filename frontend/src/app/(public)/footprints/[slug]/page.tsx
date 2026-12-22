import type { Metadata } from "next";
import { notFound } from "next/navigation";

import {
  getFootprintJourney,
  getSiteConfig,
  PublicApiError,
  type JourneyDetailPublic,
  type SiteConfigPublic,
} from "@/lib/public-api";
import { FEED_ALTERNATE_TYPES } from "@/lib/feeds";
import { resolveTheme } from "@/themes/registry";

export const instant = false;

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  try {
    const data = await getFootprintJourney(decodeURIComponent(slug));
    const cover =
      data.cover_url ??
      data.points.flatMap((point) => point.photos)[0]?.url ??
      undefined;
    return {
      title: data.title,
      description: data.description ?? `足迹「${data.title}」`,
      alternates: { canonical: `/footprints/${data.slug}`, types: FEED_ALTERNATE_TYPES },
      openGraph: cover ? { images: [cover] } : undefined,
    };
  } catch {
    return { title: "足迹" };
  }
}

export default async function FootprintJourneyPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  let site: SiteConfigPublic;
  let data: JourneyDetailPublic;
  try {
    [site, data] = await Promise.all([
      getSiteConfig(),
      getFootprintJourney(decodeURIComponent(slug)),
    ]);
  } catch (error) {
    if (error instanceof PublicApiError && error.status === 404) notFound();
    throw error;
  }
  const theme = resolveTheme(site.appearance.theme);
  const View = theme.FootprintJourney;
  return <View site={site} data={data} />;
}
