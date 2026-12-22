import type { Metadata } from "next";
import { notFound } from "next/navigation";

import {
  getPreviewPage,
  getSiteConfig,
  PublicApiError,
  type PagePublic,
  type SiteConfigPublic,
} from "@/lib/public-api";
import { resolveTheme } from "@/themes/registry";

export const metadata: Metadata = {
  title: "页面预览",
  robots: { index: false, follow: false },
};

export const instant = false;

export default async function PreviewPageRoute({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ token?: string }>;
}) {
  const { id } = await params;
  const { token } = await searchParams;
  if (!token) notFound();
  let site: SiteConfigPublic;
  let page: PagePublic;
  try {
    [site, page] = await Promise.all([
      getSiteConfig(),
      getPreviewPage(decodeURIComponent(id), token),
    ]);
  } catch (error) {
    if (error instanceof PublicApiError && error.status === 404) notFound();
    throw error;
  }
  const theme = resolveTheme(site.appearance.theme);
  const View = theme.PageView;
  return (
    <>
      <div className="preview-banner" role="status">
        页面预览 · 未发布内容，仅持有此链接可见
      </div>
      <View site={site} page={page} />
    </>
  );
}
