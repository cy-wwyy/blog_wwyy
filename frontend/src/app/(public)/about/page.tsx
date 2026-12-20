import type { Metadata } from "next";
import { notFound } from "next/navigation";

import {
  getPage,
  getSiteConfig,
  PublicApiError,
  type PagePublic,
  type SiteConfigPublic,
} from "@/lib/public-api";
import { resolveTheme } from "@/themes/registry";

export const metadata: Metadata = { title: "关于" };

export const instant = false;

export default async function AboutPage() {
  let site: SiteConfigPublic;
  let page: PagePublic;
  try {
    [site, page] = await Promise.all([getSiteConfig(), getPage("about")]);
  } catch (error) {
    if (error instanceof PublicApiError && error.status === 404) notFound();
    throw error;
  }
  const theme = resolveTheme(site.appearance.theme);
  const View = theme.About;
  return <View site={site} page={page} />;
}
