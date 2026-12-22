import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { ALBUM_PHOTOS_PAGE_SIZE } from "@/lib/albums";
import {
  getAlbum,
  getAlbumPhotos,
  getSiteConfig,
  PublicApiError,
  type AlbumDetailPublic,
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
    const data = await getAlbum(decodeURIComponent(slug), {
      includePhotos: false,
    });
    return {
      title: data.title,
      description: data.description ?? `相册「${data.title}」`,
      alternates: { canonical: `/albums/${data.slug}`, types: FEED_ALTERNATE_TYPES },
      openGraph: data.cover_url ? { images: [data.cover_url] } : undefined,
    };
  } catch {
    return { title: "相册" };
  }
}

export default async function AlbumDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const decodedSlug = decodeURIComponent(slug);
  let site: SiteConfigPublic;
  let data: AlbumDetailPublic;
  try {
    const [siteConfig, album, firstPage] = await Promise.all([
      getSiteConfig(),
      getAlbum(decodedSlug, { includePhotos: false }),
      getAlbumPhotos(decodedSlug, 1, ALBUM_PHOTOS_PAGE_SIZE),
    ]);
    site = siteConfig;
    data = { ...album, photos: firstPage.items };
  } catch (error) {
    if (error instanceof PublicApiError && error.status === 404) notFound();
    throw error;
  }
  const theme = resolveTheme(site.appearance.theme);
  const View = theme.AlbumDetail;
  return <View site={site} data={data} />;
}
