import type { Metadata } from "next";

import { getLinks, getSiteConfig } from "@/lib/public-api";
import { resolveTheme } from "@/themes/registry";

export const metadata: Metadata = { title: "友链" };

export const instant = false;

export default async function LinksPage() {
  const [site, data] = await Promise.all([getSiteConfig(), getLinks()]);
  const theme = resolveTheme(site.appearance.theme);
  const View = theme.Links;
  return <View site={site} data={data} />;
}
