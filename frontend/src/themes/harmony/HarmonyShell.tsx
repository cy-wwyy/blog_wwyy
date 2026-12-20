import Link from "next/link";

import type { ThemeShellProps } from "@/themes/types";

import { HarmonyHeader } from "./HarmonyHeader";

const FOOTER_NAV = [
  { href: "/", label: "首页" },
  { href: "/post", label: "文章" },
  { href: "/archives", label: "归档" },
  { href: "/memos", label: "闪念" },
  { href: "/shelf", label: "书影" },
  { href: "/links", label: "友链" },
  { href: "/about", label: "关于" },
];

function GitHubIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M12 0C5.37 0 0 5.37 0 12c0 5.31 3.435 9.795 8.205 11.385.6.105.825-.255.825-.57 0-.285-.015-1.23-.015-2.235-3.015.555-3.795-.735-4.035-1.41-.135-.345-.72-1.41-1.23-1.695-.42-.225-1.02-.78-.015-.795.945-.015 1.62.87 1.845 1.23 1.08 1.815 2.805 1.305 3.495.99.105-.78.42-1.305.765-1.605-2.67-.3-5.46-1.335-5.46-5.925 0-1.305.465-2.385 1.23-3.225-.12-.3-.54-1.53.12-3.18 0 0 1.005-.315 3.3 1.23.96-.27 1.98-.405 3-.405s2.04.135 3 .405c2.295-1.56 3.3-1.23 3.3-1.23.66 1.65.24 2.88.12 3.18.765.84 1.23 1.905 1.23 3.225 0 4.605-2.805 5.625-5.475 5.925.435.375.81 1.095.81 2.22 0 1.605-.015 2.895-.015 3.3 0 .315.225.69.825.57A12.02 12.02 0 0024 12c0-6.63-5.37-12-12-12z" />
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

export function HarmonyShell({
  site,
  categoryCount,
  tagCount,
  children,
}: ThemeShellProps) {
  const year = new Date().getFullYear();
  return (
    <div className="theme-harmony">
      <div className="hm-header-spacer" />
      <HarmonyHeader
        site={site}
        categoryCount={categoryCount}
        tagCount={tagCount}
      />
      <main className="hm-container">{children}</main>
      <footer className="hm-footer">
        <div className="hm-footer__inner">
          <nav className="hm-footer__nav" aria-label="页脚导航">
            {FOOTER_NAV.map((item) => (
              <Link key={item.href} href={item.href}>
                {item.label}
              </Link>
            ))}
          </nav>
          <div className="hm-footer__social">
            {site.social.github_url ? (
              <a
                href={site.social.github_url}
                target="_blank"
                rel="noopener noreferrer"
                aria-label="GitHub"
              >
                <GitHubIcon />
              </a>
            ) : null}
            <a href="/feed.xml" aria-label="RSS">
              <RssIcon />
            </a>
          </div>
          <div className="hm-footer__copy">
            © {year} {site.site.title}. {site.site.footer_text || "All rights reserved."}{" "}
            · Powered by <Link href="/admin">blog_wwyy</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
