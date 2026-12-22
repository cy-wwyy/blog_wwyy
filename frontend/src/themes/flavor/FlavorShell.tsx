import Link from "next/link";
import type { CSSProperties } from "react";

import { runningDays } from "@/lib/format";
import { translate, type TranslationKey } from "@/lib/i18n/dictionaries";
import type { ThemeShellProps } from "@/themes/types";

import { FlavorHeader } from "./FlavorHeader";

const FOOTER_NAV: Array<{ href: string; key: TranslationKey }> = [
  { href: "/", key: "nav.home" },
  { href: "/post", key: "nav.blog" },
  { href: "/footprints", key: "nav.footprints" },
  { href: "/albums", key: "nav.albums" },
  { href: "/memos", key: "nav.memos" },
  { href: "/shelf", key: "nav.shelf" },
  { href: "/read-later", key: "nav.readLater" },
  { href: "/guestbook", key: "nav.guestbook" },
  { href: "/subscribe", key: "nav.subscribe" },
  { href: "/about", key: "nav.about" },
];

function GitHubIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M12 0C5.37 0 0 5.37 0 12c0 5.31 3.435 9.795 8.205 11.385.6.105.825-.255.825-.57 0-.285-.015-1.23-.015-2.235-3.015.555-3.795-.735-4.035-1.41-.135-.345-.72-1.41-1.23-1.695-.42-.225-1.02-.78-.015-.795.945-.015 1.62.87 1.845 1.23 1.08 1.815 2.805 1.305 3.495.99.105-.78.42-1.305.765-1.605-2.67-.3-5.46-1.335-5.46-5.925 0-1.305.465-2.385 1.23-3.225-.12-.3-.54-1.53.12-3.18 0 0 1.005-.315 3.3 1.23.96-.27 1.98-.405 3-.405s2.04.135 3 .405c2.295-1.56 3.3-1.23 3.3-1.23.66 1.65.24 2.88.12 3.18.765.84 1.23 1.905 1.23 3.225 0 4.605-2.805 5.625-5.475 5.925.435.375.81 1.095.81 2.22 0 1.605-.015 2.895-.015 3.3 0 .315.225.69.825.57A12.02 12.02 0 0024 12c0-6.63-5.37-12-12-12z" />
    </svg>
  );
}

function WeiboIcon() {
  return (
    <svg viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">
      <path d="M10.878 1.093a4.23 4.23 0 0 1 4.031 1.305 4.22 4.22 0 0 1 .886 4.14v.001a.612.612 0 0 1-1.166-.377 3.01 3.01 0 0 0-3.495-3.873.611.611 0 1 1-.256-1.196M3.753 9.465c.548-1.11 1.972-1.74 3.233-1.411 1.304.338 1.971 1.568 1.437 2.764-.541 1.221-2.095 1.875-3.416 1.449-1.271-.411-1.812-1.67-1.254-2.802m2.658.567c.16.066.365-.009.458-.168.088-.16.03-.34-.129-.397-.156-.062-.353.013-.446.168-.09.154-.041.333.117.397m-1.607 1.314c.413.188.963.009 1.219-.4.252-.413.12-.883-.296-1.062-.41-.172-.94.005-1.194.402-.256.4-.135.874.271 1.06" />
      <path d="m12.014 7.238.005.001c.919.285 1.941.974 1.939 2.188 0 2.007-2.895 4.535-7.246 4.535C3.393 13.962 0 12.352 0 9.708c0-1.385.876-2.985 2.384-4.493C4.4 3.199 6.751 2.28 7.634 3.165c.39.392.427 1.065.177 1.87-.132.405.38.182.38.182 1.63-.682 3.051-.722 3.57.02.278.397.252.951-.004 1.594-.116.293.035.34.257.407m-10.4 3.101c.172 1.738 2.46 2.936 5.109 2.674 2.647-.26 4.656-1.883 4.482-3.623-.17-1.738-2.458-2.937-5.107-2.674-2.647.263-4.656 1.883-4.484 3.623m11.681-6.484a2.06 2.06 0 0 0-1.962-.634.526.526 0 1 0 .219 1.031 1.008 1.008 0 0 1 1.17 1.296.528.528 0 0 0 1.005.325 2.06 2.06 0 0 0-.432-2.018" />
    </svg>
  );
}

function RssIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M6.18 15.64a2.18 2.18 0 110 4.36 2.18 2.18 0 010-4.36zM4 4.44A15.56 15.56 0 0119.56 20h-2.83A12.73 12.73 0 004 7.27V4.44zm0 5.66a9.9 9.9 0 019.9 9.9h-2.83A7.07 7.07 0 004 12.93V10.1z" />
    </svg>
  );
}

export function FlavorShell({
  site,
  locale,
  categoryCount,
  tagCount,
  randomPost,
  children,
}: ThemeShellProps) {
  const year = new Date().getFullYear();
  const days = runningDays(site.site.site_started_at);
  const t = (key: TranslationKey, params?: Record<string, string | number>) =>
    translate(locale, key, params);
  const tokenStyle = Object.fromEntries(
    Object.entries(site.appearance.tokens?.flavor ?? {}).filter(([key]) =>
      key.startsWith("--")
    )
  ) as CSSProperties;
  return (
    <div className="theme-flavor" style={tokenStyle}>
      <FlavorHeader
        site={site}
        categoryCount={categoryCount}
        tagCount={tagCount}
      />
      <div className="header-spacer" />
      <main className="site-main">{children}</main>
      <footer className="site-footer">
        <div className="footer-inner">
          <nav className="footer-nav" aria-label={t("nav.footer")}>
            {FOOTER_NAV.map((item) => (
              <Link key={item.href} href={item.href} className="footer-nav__link">
                {t(item.key)}
              </Link>
            ))}
            {randomPost ? (
              <Link
                href={`/post/${randomPost.slug}`}
                className="footer-nav__link"
                title={randomPost.title}
              >
                {t("footer.random")}
              </Link>
            ) : null}
          </nav>
          <div className="footer-social">
            {site.social.github_url ? (
              <a
                className="footer-social__link"
                href={site.social.github_url}
                target="_blank"
                rel="noopener noreferrer"
                aria-label="GitHub"
              >
                <GitHubIcon />
              </a>
            ) : null}
            {site.social.weibo_url ? (
              <a
                className="footer-social__link"
                href={site.social.weibo_url}
                target="_blank"
                rel="noopener noreferrer"
                aria-label="微博"
              >
                <WeiboIcon />
              </a>
            ) : null}
            {site.social.x_url ? (
              <a
                className="footer-social__link"
                href={site.social.x_url}
                target="_blank"
                rel="noopener noreferrer"
                aria-label="X"
              >
                <span className="footer-social__text">X</span>
              </a>
            ) : null}
            {site.social.bilibili_url ? (
              <a
                className="footer-social__link"
                href={site.social.bilibili_url}
                target="_blank"
                rel="noopener noreferrer"
                aria-label="哔哩哔哩"
              >
                <span className="footer-social__text">B</span>
              </a>
            ) : null}
            <a className="footer-social__link" href="/feed.xml" aria-label="RSS">
              <RssIcon />
            </a>
          </div>
          <div className="footer-copyright">
            <p>
              © {year} {site.site.title}. {site.site.footer_text || "All rights reserved."}
              {days ? ` · ${t("footer.runningDays", { days })}` : ""}
            </p>
            {site.site.icp_number ? (
              <p className="footer-icp">
                <a
                  href="https://beian.miit.gov.cn/"
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  {site.site.icp_number}
                </a>
              </p>
            ) : null}
          </div>
          <div className="footer-powered">
            <span>
              Powered by <Link href="/admin">blog_wwyy</Link>
            </span>
          </div>
        </div>
      </footer>
    </div>
  );
}
