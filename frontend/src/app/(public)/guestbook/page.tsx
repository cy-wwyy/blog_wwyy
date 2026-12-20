import type { Metadata } from "next";

import { getSiteConfig } from "@/lib/public-api";
import { resolveTheme } from "@/themes/registry";

export const metadata: Metadata = { title: "留言板" };

export const instant = false;

export default async function GuestbookPage() {
  const site = await getSiteConfig();
  const theme = resolveTheme(site.appearance.theme);
  const View = theme.Guestbook;
  return <View site={site} />;
}
