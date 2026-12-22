import type { Metadata } from "next";
import { notFound } from "next/navigation";

import {
  getPage,
  getSiteConfig,
  PublicApiError,
  type PagePublic,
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
  const decoded = decodeURIComponent(slug);
  try {
    const [site, page] = await Promise.all([getSiteConfig(), getPage(decoded)]);
    const title = page.seo_title || page.title;
    const description =
      page.seo_description || site.site.description || site.site.subtitle || "";
    const canonical = page.canonical_url || `/page/${page.slug}`;
    const ogImage = {
      url: `/api/v1/public/og/page/${page.slug}.png`,
      width: 1200,
      height: 630,
      alt: title,
    };
    return {
      title,
      description,
      robots: page.noindex ? { index: false, follow: true } : undefined,
      openGraph: {
        type: "article",
        title,
        description,
        url: `/page/${page.slug}`,
        images: [ogImage],
      },
      twitter: {
        card: "summary_large_image",
        title,
        description,
        images: [ogImage.url],
      },
      alternates: { canonical, types: FEED_ALTERNATE_TYPES },
    };
  } catch {
    return { title: "页面" };
  }
}

export default async function StandalonePage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  let site: SiteConfigPublic;
  let page: PagePublic;
  try {
    [site, page] = await Promise.all([
      getSiteConfig(),
      getPage(decodeURIComponent(slug)),
    ]);
  } catch (error) {
    if (error instanceof PublicApiError && error.status === 404) notFound();
    throw error;
  }
  const theme = resolveTheme(site.appearance.theme);
  const View = theme.PageView;
  return <View site={site} page={page} />;
}
