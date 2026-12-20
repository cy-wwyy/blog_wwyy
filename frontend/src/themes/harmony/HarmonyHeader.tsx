"use client";

/* eslint-disable @next/next/no-img-element */

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";

import type { SiteConfigPublic } from "@/lib/public-api";

import { SearchOverlay } from "../shared/SearchOverlay";
import { ThemeToggle } from "../shared/ThemeToggle";

type SubKey = "blog" | "about";

interface NavItem {
  href: string;
  label: string;
  sub?: SubKey;
  isActive: (pathname: string) => boolean;
}

const NAV_ITEMS: NavItem[] = [
  { href: "/", label: "首页", isActive: (p) => p === "/" },
  {
    href: "/post",
    label: "博客",
    sub: "blog",
    isActive: (p) =>
      ["/post", "/archives", "/categories", "/category", "/tags", "/tag"].some(
        (prefix) => p === prefix || p.startsWith(`${prefix}/`)
      ),
  },
  { href: "/memos", label: "闪念", isActive: (p) => p.startsWith("/memos") },
  { href: "/shelf", label: "书影", isActive: (p) => p.startsWith("/shelf") },
  { href: "/links", label: "友链", isActive: (p) => p.startsWith("/links") },
  {
    href: "/about",
    label: "关于",
    sub: "about",
    isActive: (p) => p.startsWith("/about"),
  },
];

function ChevronIcon() {
  return (
    <svg
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="m4 6 4 4 4-4" />
    </svg>
  );
}

function GridIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
    >
      <rect x="3" y="3" width="8" height="8" rx="2" />
      <rect x="13" y="3" width="8" height="8" rx="2" />
      <rect x="3" y="13" width="8" height="8" rx="2" />
      <rect x="13" y="13" width="8" height="8" rx="2" />
    </svg>
  );
}

function SearchIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <circle cx="11" cy="11" r="7.5" />
      <line x1="20.5" y1="20.5" x2="16.4" y2="16.4" />
    </svg>
  );
}

export function HarmonyHeader({
  site,
  categoryCount,
  tagCount,
}: {
  site: SiteConfigPublic;
  categoryCount: number;
  tagCount: number;
}) {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [openSub, setOpenSub] = useState<SubKey | null>(null);
  const [searchOpen, setSearchOpen] = useState(false);

  const [prevPathname, setPrevPathname] = useState(pathname);
  if (pathname !== prevPathname) {
    setPrevPathname(pathname);
    setMobileOpen(false);
    setOpenSub(null);
    setSearchOpen(false);
  }

  useEffect(() => {
    if (!mobileOpen) return;
    const previous = document.documentElement.style.overflow;
    document.documentElement.style.overflow = "hidden";
    return () => {
      document.documentElement.style.overflow = previous;
    };
  }, [mobileOpen]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setMobileOpen(false);
        setOpenSub(null);
      } else if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setSearchOpen(true);
      }
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, []);

  return (
    <>
      <header className="hm-navbar">
        <div className="hm-navbar__box">
          <Link href="/" className="hm-logo" aria-label={site.site.title}>
            {site.site.avatar_url ? (
              <img
                className="hm-logo__avatar"
                src={site.site.avatar_url}
                alt=""
              />
            ) : null}
            {site.site.title}
          </Link>

          <nav className="hm-nav" aria-label="主导航">
            {NAV_ITEMS.map((item) => {
              const active = item.isActive(pathname);
              return (
                <div
                  key={item.href}
                  className="hm-nav-item"
                  onMouseEnter={() => {
                    if (item.sub) setOpenSub(item.sub);
                  }}
                  onMouseLeave={() => {
                    if (item.sub) setOpenSub((current) => (current === item.sub ? null : current));
                  }}
                >
                  <Link
                    href={item.href}
                    className={`hm-nav-link${active ? " is-active" : ""}`}
                    aria-haspopup={item.sub ? "true" : undefined}
                    aria-expanded={item.sub ? openSub === item.sub : undefined}
                    onClick={(event) => {
                      if (item.sub) {
                        event.preventDefault();
                        setOpenSub((current) => (current === item.sub ? null : item.sub ?? null));
                      }
                    }}
                  >
                    {item.label}
                    {item.sub ? <ChevronIcon /> : null}
                  </Link>
                  {item.sub ? (
                    <div
                      className={`hm-submenu-wrap${openSub === item.sub ? " is-open" : ""}`}
                    >
                      {item.sub === "blog" ? (
                        <div className="hm-submenu">
                          <Link href="/post" onClick={() => setOpenSub(null)}>
                            文章
                          </Link>
                          <Link href="/archives" onClick={() => setOpenSub(null)}>
                            归档
                          </Link>
                          <Link href="/categories" onClick={() => setOpenSub(null)}>
                            分类（{categoryCount}）
                          </Link>
                          <Link href="/tags" onClick={() => setOpenSub(null)}>
                            标签（{tagCount}）
                          </Link>
                        </div>
                      ) : (
                        <div className="hm-submenu">
                          <Link href="/about" onClick={() => setOpenSub(null)}>
                            关于我
                          </Link>
                          <Link href="/about#关于博客" onClick={() => setOpenSub(null)}>
                            关于博客
                          </Link>
                          <Link href="/about#正在做的事" onClick={() => setOpenSub(null)}>
                            正在做的事
                          </Link>
                          <Link href="/about#订阅本站" onClick={() => setOpenSub(null)}>
                            订阅本站
                          </Link>
                          {site.social.github_url ? (
                            <a
                              href={site.social.github_url}
                              target="_blank"
                              rel="noopener noreferrer"
                              onClick={() => setOpenSub(null)}
                            >
                              GitHub
                            </a>
                          ) : null}
                        </div>
                      )}
                    </div>
                  ) : null}
                </div>
              );
            })}
          </nav>

          <div className="hm-nav-actions">
            <button
              type="button"
              className="hm-icon-btn"
              aria-label="搜索"
              onClick={() => setSearchOpen(true)}
            >
              <SearchIcon />
            </button>
            <ThemeToggle defaultMode="light" className="hm-icon-btn" />
            <button
              type="button"
              className="hm-icon-btn hm-mobile-toggle"
              aria-label="切换菜单"
              aria-expanded={mobileOpen}
              onClick={() => setMobileOpen((open) => !open)}
            >
              <GridIcon />
            </button>
          </div>
        </div>
      </header>

      {mobileOpen ? (
        <div className="hm-mobile-menu">
          <Link href="/" onClick={() => setMobileOpen(false)}>
            首页
          </Link>
          <div className="hm-mobile-menu__label">博客</div>
          <div className="hm-mobile-menu__sub">
            <Link href="/post" onClick={() => setMobileOpen(false)}>
              文章
            </Link>
            <Link href="/archives" onClick={() => setMobileOpen(false)}>
              归档
            </Link>
            <Link href="/categories" onClick={() => setMobileOpen(false)}>
              分类
            </Link>
            <Link href="/tags" onClick={() => setMobileOpen(false)}>
              标签
            </Link>
          </div>
          <Link href="/memos" onClick={() => setMobileOpen(false)}>
            闪念
          </Link>
          <Link href="/shelf" onClick={() => setMobileOpen(false)}>
            书影
          </Link>
          <Link href="/links" onClick={() => setMobileOpen(false)}>
            友链
          </Link>
          <div className="hm-mobile-menu__label">关于</div>
          <div className="hm-mobile-menu__sub">
            <Link href="/about" onClick={() => setMobileOpen(false)}>
              关于我
            </Link>
            <Link href="/about#关于博客" onClick={() => setMobileOpen(false)}>
              关于博客
            </Link>
            <Link href="/feed.xml" onClick={() => setMobileOpen(false)}>
              RSS 订阅
            </Link>
          </div>
        </div>
      ) : null}

      <SearchOverlay key={searchOpen ? "open" : "closed"} open={searchOpen} onClose={() => setSearchOpen(false)} />
    </>
  );
}
