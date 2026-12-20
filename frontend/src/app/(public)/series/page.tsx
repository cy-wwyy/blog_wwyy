import type { Metadata } from "next";

import { getSeriesList, getSiteConfig } from "@/lib/public-api";
import { resolveTheme } from "@/themes/registry";

export const metadata: Metadata = { title: "系列" };

export const instant = false;

export default async function SeriesListPage() {
  const [site, data] = await Promise.all([getSiteConfig(), getSeriesList()]);
  const theme = resolveTheme(site.appearance.theme);
  const View = theme.SeriesList;
  return <View site={site} data={data} />;
}
