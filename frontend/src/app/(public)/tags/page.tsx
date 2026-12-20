import type { Metadata } from "next";

import { getSiteConfig, getTags } from "@/lib/public-api";
import { resolveTheme } from "@/themes/registry";

export const metadata: Metadata = { title: "标签" };

export const instant = false;

export default async function TagsPage() {
  const [site, data] = await Promise.all([getSiteConfig(), getTags()]);
  const theme = resolveTheme(site.appearance.theme);
  const View = theme.Tags;
  return <View site={site} data={data} />;
}
