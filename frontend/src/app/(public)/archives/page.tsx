import type { Metadata } from "next";

import { getArchives, getSiteConfig } from "@/lib/public-api";
import { resolveTheme } from "@/themes/registry";

export const metadata: Metadata = { title: "归档" };

export const instant = false;

export default async function ArchivesPage() {
  const [site, data] = await Promise.all([getSiteConfig(), getArchives()]);
  const theme = resolveTheme(site.appearance.theme);
  const View = theme.Archives;
  return <View site={site} data={data} />;
}
