import type { Metadata } from "next";
import { notFound } from "next/navigation";

import {
  getAlbum,
  getSiteConfig,
  PublicApiError,
  type AlbumDetailPublic,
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
    const data = await getAlbum(decodeURIComponent(slug));
    return {
      title: data.title,
      description: data.description ?? `相册「${data.title}」`,
      alternates: { canonical: `/albums/${data.slug}` },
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
  let site: SiteConfigPublic;
  let data: AlbumDetailPublic;
  try {
    [site, data] = await Promise.all([
      getSiteConfig(),
      getAlbum(decodeURIComponent(slug)),
    ]);
  } catch (error) {
    if (error instanceof PublicApiError && error.status === 404) notFound();
    throw error;
  }
  const theme = resolveTheme(site.appearance.theme);
  const View = theme.AlbumDetail;
  return <View site={site} data={data} />;
}
