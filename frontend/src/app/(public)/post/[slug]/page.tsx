import { notFound } from "next/navigation";

import {
  getPost,
  getSiteConfig,
  PublicApiError,
  type PostDetailPublic,
  type SiteConfigPublic,
} from "@/lib/public-api";
import { resolveTheme } from "@/themes/registry";

export const instant = false;

export default async function PostDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  let site: SiteConfigPublic;
  let post: PostDetailPublic;
  try {
    [site, post] = await Promise.all([
      getSiteConfig(),
      getPost(decodeURIComponent(slug)),
    ]);
  } catch (error) {
    if (error instanceof PublicApiError && error.status === 404) notFound();
    throw error;
  }
  const theme = resolveTheme(site.appearance.theme);
  const View = theme.PostDetail;
  return <View site={site} post={post} />;
}
