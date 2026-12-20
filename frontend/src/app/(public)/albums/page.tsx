import type { Metadata } from "next";

import { getAlbums, getSiteConfig } from "@/lib/public-api";
import { resolveTheme } from "@/themes/registry";

export const metadata: Metadata = { title: "相册" };

export const instant = false;

export default async function AlbumsPage() {
  const [site, data] = await Promise.all([getSiteConfig(), getAlbums()]);
  const theme = resolveTheme(site.appearance.theme);
  const View = theme.Albums;
  return <View site={site} data={data} />;
}
