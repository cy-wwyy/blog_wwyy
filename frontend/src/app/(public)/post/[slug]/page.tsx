import type { Metadata } from "next";
import { notFound } from "next/navigation";

import {
  getPost,
  getSiteConfig,
  PublicApiError,
  type PostDetailPublic,
  type SiteConfigPublic,
} from "@/lib/public-api";
import { FEED_ALTERNATE_TYPES } from "@/lib/feeds";
import { resolveTheme } from "@/themes/registry";

export const instant = false;

async function loadPost(slug: string) {
  const decoded = decodeURIComponent(slug);
  const [site, post] = await Promise.all([getSiteConfig(), getPost(decoded)]);
  return { site, post };
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  try {
    const { site, post } = await loadPost(slug);
    const title = post.seo_title || post.title;
    const description =
      post.seo_description ||
      post.summary ||
      site.site.description ||
      site.site.subtitle ||
      "";
    const canonical = post.canonical_url || `/post/${post.slug}`;
    const ogImage = {
      url: `/api/v1/public/og/post/${post.slug}.png`,
      width: 1200,
      height: 630,
      alt: title,
    };
    return {
      title,
      description,
      keywords: post.tags.map((tag) => tag.name),
      robots: post.noindex ? { index: false, follow: true } : undefined,
      openGraph: {
        type: "article",
        title,
        description,
        url: `/post/${post.slug}`,
        publishedTime: post.published_at ?? undefined,
        modifiedTime: post.updated_at ?? undefined,
        authors: [site.author.display_name],
        tags: post.tags.map((tag) => tag.name),
        images: [ogImage],
      },
      twitter: {
        card: "summary_large_image",
        title,
        description,
        images: [ogImage.url],
      },
      alternates: { canonical, types: FEED_ALTERNATE_TYPES },
    };
  } catch {
    return { title: "文章" };
  }
}

export default async function PostDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  let site: SiteConfigPublic;
  let post: PostDetailPublic;
  try {
    ({ site, post } = await loadPost(slug));
  } catch (error) {
    if (error instanceof PublicApiError && error.status === 404) notFound();
    throw error;
  }
  const theme = resolveTheme(site.appearance.theme);
  const View = theme.PostDetail;
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "BlogPosting",
    headline: post.title,
    description: post.summary || site.site.description || site.site.subtitle,
    image: post.cover_url ? [post.cover_url] : undefined,
    datePublished: post.published_at ?? undefined,
    dateModified: post.updated_at ?? post.published_at ?? undefined,
    author: {
      "@type": "Person",
      name: site.author.display_name,
    },
    publisher: {
      "@type": "Person",
      name: site.author.display_name,
    },
    mainEntityOfPage: {
      "@type": "WebPage",
      "@id": `/post/${post.slug}`,
    },
    keywords: post.tags.map((tag) => tag.name).join(", "),
  };
  return (
    <>
      <View site={site} post={post} />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c"),
        }}
      />
    </>
  );
}
