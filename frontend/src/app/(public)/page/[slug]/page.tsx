import { notFound } from "next/navigation";

import {
  getPage,
  getSiteConfig,
  PublicApiError,
  type PagePublic,
  type SiteConfigPublic,
} from "@/lib/public-api";
import { resolveTheme } from "@/themes/registry";

export const instant = false;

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
