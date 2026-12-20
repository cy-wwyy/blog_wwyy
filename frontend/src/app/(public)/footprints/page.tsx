import type { Metadata } from "next";

import { getFootprints, getSiteConfig } from "@/lib/public-api";
import { resolveTheme } from "@/themes/registry";

export const metadata: Metadata = { title: "足迹" };

export const instant = false;

export default async function FootprintsPage() {
  const [site, data] = await Promise.all([getSiteConfig(), getFootprints()]);
  const theme = resolveTheme(site.appearance.theme);
  const View = theme.Footprints;
  return <View site={site} data={data} />;
}
