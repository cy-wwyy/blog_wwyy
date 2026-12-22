import type { Metadata } from "next";
import { notFound } from "next/navigation";

import {
  getPreviewMemo,
  getSiteConfig,
  PublicApiError,
  type MemoPublic,
  type SiteConfigPublic,
} from "@/lib/public-api";
import { resolveTheme } from "@/themes/registry";

export const metadata: Metadata = {
  title: "闪念预览",
  robots: { index: false, follow: false },
};

export const instant = false;

export default async function PreviewMemoRoute({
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
  let memo: MemoPublic;
  try {
    [site, memo] = await Promise.all([
      getSiteConfig(),
      getPreviewMemo(decodeURIComponent(id), token),
    ]);
  } catch (error) {
    if (error instanceof PublicApiError && error.status === 404) notFound();
    throw error;
  }
  const theme = resolveTheme(site.appearance.theme);
  const View = theme.Memos;
  const data = { items: [memo], total: 1, page: 1, page_size: 20, pages: 1 };
  return (
    <>
      <div className="preview-banner" role="status">
        闪念预览 · 未发布内容，仅持有此链接可见
      </div>
      <View site={site} data={data} />
    </>
  );
}
