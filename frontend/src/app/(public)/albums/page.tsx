import type { Metadata } from "next";

import { getSiteConfig } from "@/lib/public-api";
import { resolveTheme } from "@/themes/registry";

export const metadata: Metadata = { title: "相册" };

export const instant = false;

export default async function AlbumsPage() {
  const site = await getSiteConfig();
  const theme = resolveTheme(site.appearance.theme);
  const View = theme.Albums;
  return <View site={site} />;
}
