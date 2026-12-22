import type { Metadata } from "next";

import { getHome, getSiteConfig } from "@/lib/public-api";
import { FEED_ALTERNATE_TYPES } from "@/lib/feeds";
import { resolveTheme } from "@/themes/registry";

export const metadata: Metadata = {
  alternates: { canonical: "/", types: FEED_ALTERNATE_TYPES },
};

export const instant = false;

export default async function HomePage() {
  const [site, data] = await Promise.all([getSiteConfig(), getHome()]);
  const theme = resolveTheme(site.appearance.theme);
  const Home = theme.Home;
  return <Home site={site} data={data} />;
}
