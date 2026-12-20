import type { Metadata } from "next";

import { getMemos, getSiteConfig } from "@/lib/public-api";
import { resolveTheme } from "@/themes/registry";

export const metadata: Metadata = { title: "闪念" };

export const instant = false;

export default async function MemosPage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string }>;
}) {
  const { page: pageParam } = await searchParams;
  const parsed = Number.parseInt(pageParam ?? "1", 10);
  const page = Number.isFinite(parsed) && parsed > 0 ? parsed : 1;
  const [site, data] = await Promise.all([getSiteConfig(), getMemos(page)]);
  const theme = resolveTheme(site.appearance.theme);
  const View = theme.Memos;
  return <View site={site} data={data} />;
}
