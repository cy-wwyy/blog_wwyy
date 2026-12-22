import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense, type ReactNode } from "react";

import { CustomHead } from "@/components/public/custom-head";
import { DeferredClawdCrab } from "@/components/public/deferred-clawd-crab";
import { getOptionalCurrentUser } from "@/lib/auth-server";
import { LocaleProvider } from "@/lib/i18n/client";
import { htmlLang } from "@/lib/i18n/config";
import { getLocale } from "@/lib/i18n/server";
import { getCategories, getRandomPost, getSiteConfig, getTags } from "@/lib/public-api";
import { FEED_ALTERNATE_TYPES } from "@/lib/feeds";
import { resolveTheme } from "@/themes/registry";

import "@/themes/flavor/flavor.css";
import "@/themes/harmony/harmony.css";

export const instant = false;

function siteBaseUrl(siteUrl: string | null | undefined): string {
  const candidates = [
    siteUrl,
    process.env.NEXT_PUBLIC_SITE_URL,
    process.env.SITE_BASE_URL,
    "http://localhost",
  ];
  for (const raw of candidates) {
    if (!raw) continue;
    try {
      const parsed = new URL(raw.trim());
      if (parsed.protocol === "http:" || parsed.protocol === "https:") {
        return `${parsed.origin}${parsed.pathname.replace(/\/+$/, "")}`;
      }
    } catch {
      // Try the next candidate when the configured URL is malformed.
    }
  }
  return "http://localhost";
}

export async function generateMetadata(): Promise<Metadata> {
  const site = await getSiteConfig();
  const baseUrl = siteBaseUrl(site.site.site_url);
  const title = site.site.title || "blog";
  const description = site.site.description || site.site.subtitle || "";
  const image =
    site.site.hero_image_url || site.site.avatar_url || "/api/v1/public/og/site.png";
  const keywords = site.site.keywords
    ? site.site.keywords
        .split(/[,，]/)
        .map((item) => item.trim())
        .filter(Boolean)
    : undefined;
  return {
    metadataBase: new URL(baseUrl),
    title: {
      default: title,
      template: `%s · ${title}`,
    },
    description,
    keywords,
    openGraph: {
      type: "website",
      siteName: title,
      title,
      description,
      url: "/",
      locale: "zh_CN",
      images: image ? [image] : undefined,
    },
    twitter: {
      card: image ? "summary_large_image" : "summary",
      title,
      description,
      images: image ? [image] : undefined,
    },
    alternates: {
      types: FEED_ALTERNATE_TYPES,
    },
  };
}

export default function PublicLayout({ children }: { children: ReactNode }) {
  return (
    <Suspense fallback={<PublicFallback />}>
      <PublicChrome>{children}</PublicChrome>
    </Suspense>
  );
}

async function PublicChrome({ children }: { children: ReactNode }) {
  await connection();
  const [site, categories, tags, random, currentUser, locale] = await Promise.all([
    getSiteConfig(),
    getCategories(),
    getTags(),
    getRandomPost().catch(() => ({ post: null })),
    getOptionalCurrentUser(),
    getLocale(),
  ]);
  const theme = resolveTheme(site.appearance.theme);
  const Shell = theme.Shell;
  const baseUrl = siteBaseUrl(site.site.site_url);
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "WebSite",
    name: site.site.title,
    url: baseUrl,
    description: site.site.description || site.site.subtitle,
    inLanguage: htmlLang(locale),
    author: {
      "@type": "Person",
      name: site.author.display_name,
    },
    potentialAction: {
      "@type": "SearchAction",
      target: `${baseUrl}/search?q={search_term_string}`,
      "query-input": "required name=search_term_string",
    },
  };
  const analytics = site.site.analytics_script?.trim();
  const customCss = site.site.custom_css?.trim();
  return (
    <>
      <CustomHead html={site.site.custom_head_html} />
      {customCss ? (
        <style id="site-custom-css" dangerouslySetInnerHTML={{ __html: customCss }} />
      ) : null}
      <LocaleProvider locale={locale}>
        <Shell
          site={site}
          locale={locale}
          categoryCount={categories.length}
          tagCount={tags.length}
          categories={categories}
          randomPost={random.post ?? null}
          authenticated={currentUser !== null}
        >
          {children}
        </Shell>
        <DeferredClawdCrab sign="微云" />
      </LocaleProvider>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c"),
        }}
      />
      {analytics ? (
        <div
          suppressHydrationWarning
          className="site-analytics"
          dangerouslySetInnerHTML={{ __html: analytics }}
        />
      ) : null}
    </>
  );
}

function PublicFallback() {
  return <div style={{ minHeight: "100svh", background: "#000" }} />;
}
