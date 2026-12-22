"use client";

/* eslint-disable @next/next/no-img-element */

import dynamic from "next/dynamic";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";

import type { SiteConfigPublic } from "@/lib/public-api";

import { ThemeToggle } from "../shared/ThemeToggle";

const SearchOverlay = dynamic(
  () =>
    import("../shared/SearchOverlay").then((module) => module.SearchOverlay),
  { ssr: false }
);

type SubKey = "blog" | "about";

interface NavItem {
  href: string;
  label: string;
  sub?: SubKey;
  isActive: (pathname: string) => boolean;
}

const NAV_ITEMS: NavItem[] = [
  {
    href: "/",
    label: "首页",
    isActive: (pathname) => pathname === "/",
  },
  {
    href: "/post",
    label: "博客",
    sub: "blog",
    isActive: (pathname) =>
      ["/post", "/archives", "/categories", "/category", "/tags", "/tag"].some(
        (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)
      ),
  },
  {
    href: "/memos",
    label: "闪念",
    isActive: (pathname) => pathname.startsWith("/memos"),
  },
  {
    href: "/footprints",
    label: "足迹",
    isActive: (pathname) => pathname.startsWith("/footprints"),
  },
  {
    href: "/albums",
    label: "相册",
    isActive: (pathname) => pathname.startsWith("/albums"),
  },
  {
    href: "/shelf",
    label: "书影",
    isActive: (pathname) => pathname.startsWith("/shelf"),
  },
  {
    href: "/links",
    label: "友链",
    isActive: (pathname) => pathname.startsWith("/links"),
  },
  {
    href: "/about",
    label: "关于",
    sub: "about",
    isActive: (pathname) =>
      pathname.startsWith("/about") || pathname.startsWith("/guestbook"),
  },
];

function hoverFine(): boolean {
  if (typeof window === "undefined") return false;
  return window.matchMedia("(hover: hover) and (pointer: fine)").matches;
}

function ArrowIcon({ className }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M4 12 12 4M6 4h6v6" />
    </svg>
  );
}

export function FlavorHeader({
  site,
  categoryCount,
  tagCount,
}: {
  site: SiteConfigPublic;
  categoryCount: number;
  tagCount: number;
}) {
  const pathname = usePathname();
  const [openSub, setOpenSub] = useState<SubKey | null>(null);
  const [flyoutHeight, setFlyoutHeight] = useState(0);
  const [menuOpen, setMenuOpen] = useState(false);
  const [sheetSub, setSheetSub] = useState<SubKey | null>(null);
  const [searchOpen, setSearchOpen] = useState(false);

  const panelRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const openTimer = useRef<number | null>(null);
  const closeTimer = useRef<number | null>(null);

  const clearTimers = () => {
    if (openTimer.current) window.clearTimeout(openTimer.current);
    if (closeTimer.current) window.clearTimeout(closeTimer.current);
    openTimer.current = null;
    closeTimer.current = null;
  };

  useEffect(() => clearTimers, []);

  const [prevPathname, setPrevPathname] = useState(pathname);
  if (pathname !== prevPathname) {
    setPrevPathname(pathname);
    setMenuOpen(false);
    setSheetSub(null);
    setOpenSub(null);
    setSearchOpen(false);
  }

  useEffect(() => {
    if (!openSub) return;
    const measure = () => {
      const panel = panelRefs.current[openSub];
      if (panel) setFlyoutHeight(panel.offsetHeight);
    };
    const frame = window.requestAnimationFrame(measure);
    window.addEventListener("resize", measure);
    return () => {
      window.cancelAnimationFrame(frame);
      window.removeEventListener("resize", measure);
    };
  }, [openSub]);

  useEffect(() => {
    if (!menuOpen) return;
    const previous = document.documentElement.style.overflow;
    document.documentElement.style.overflow = "hidden";
    return () => {
      document.documentElement.style.overflow = previous;
    };
  }, [menuOpen]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpenSub(null);
        setMenuOpen(false);
        setSheetSub(null);
      } else if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setSearchOpen(true);
      }
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, []);

  const scheduleClose = (delay = 160) => {
    if (closeTimer.current) window.clearTimeout(closeTimer.current);
    closeTimer.current = window.setTimeout(() => setOpenSub(null), delay);
  };

  const cancelClose = () => {
    if (closeTimer.current) {
      window.clearTimeout(closeTimer.current);
      closeTimer.current = null;
    }
  };

  function onNavEnter(item: NavItem) {
    if (!hoverFine()) return;
    cancelClose();
    if (openTimer.current) window.clearTimeout(openTimer.current);
    if (!item.sub) {
      scheduleClose(80);
      return;
    }
    const sub = item.sub;
    openTimer.current = window.setTimeout(
      () => setOpenSub(sub),
      openSub === null ? 90 : 0
    );
  }

  function onNavClick(event: React.MouseEvent, item: NavItem) {
    if (!item.sub) {
      setOpenSub(null);
      return;
    }
    if (!hoverFine() && openSub !== item.sub) {
      event.preventDefault();
      setOpenSub(item.sub);
    } else {
      setOpenSub(null);
    }
  }

  const avatar = site.site.avatar_url;

  return (
    <>
      <header
        className="site-header"
        onMouseLeave={() => {
          if (!menuOpen) scheduleClose();
        }}
      >
        <div className="header-inner">
          <div className="top-bar">
            <div className="top-bar__left">
              <Link href="/" className="site-avatar-link" aria-label="返回首页">
                {avatar ? (
                  <img
                    className="site-avatar"
                    src={avatar}
                    alt={site.author.display_name}
                  />
                ) : (
                  <span
                    className="site-avatar"
                    style={{
                      display: "grid",
                      placeItems: "center",
                      background: "var(--surface-2)",
                      fontSize: 13,
                      color: "var(--text-1)",
                    }}
                  >
                    {site.site.title.slice(0, 1)}
                  </span>
                )}
              </Link>
              <Link href="/" className="site-name-link">
                {site.site.title}
              </Link>
            </div>

            <nav className="top-bar__nav" aria-label="主导航">
              {NAV_ITEMS.map((item) => {
                const active = item.isActive(pathname);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={`nav-item${active ? " nav-item--active" : ""}`}
                    aria-current={active ? "page" : undefined}
                    aria-haspopup={item.sub ? "true" : undefined}
                    aria-expanded={item.sub ? openSub === item.sub : undefined}
                    onMouseEnter={() => onNavEnter(item)}
                    onFocus={() => {
                      if (item.sub) setOpenSub(item.sub);
                    }}
                    onClick={(event) => onNavClick(event, item)}
                  >
                    {item.label}
                  </Link>
                );
              })}
            </nav>

            <div className="top-bar__right">
              <ThemeToggle defaultMode="dark" />
              <button
                type="button"
                className="btn-icon search-btn"
                aria-label="搜索"
                onClick={() => setSearchOpen(true)}
              >
                <svg
                  width="20"
                  height="20"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <circle cx="11" cy="11" r="8" />
                  <line x1="21" y1="21" x2="16.65" y2="16.65" />
                </svg>
              </button>
              <button
                type="button"
                className="btn-icon btn-nav-toggle mobile-only"
                aria-label="切换导航"
                aria-expanded={menuOpen}
                onClick={() => {
                  setMenuOpen((open) => !open);
                  setSheetSub(null);
                }}
              >
                <div className={`hamburger${menuOpen ? " is-active" : ""}`}>
                  <span className="hamburger__line hamburger__line--top" />
                  <span className="hamburger__line hamburger__line--bottom" />
                </div>
              </button>
            </div>
          </div>
        </div>
      </header>

      <div
        className={`flyout${openSub ? " is-open" : ""}`}
        style={{ height: openSub ? flyoutHeight : 0 }}
        onMouseEnter={cancelClose}
        onMouseLeave={() => scheduleClose()}
      >
        <div
          ref={(node) => {
            panelRefs.current.blog = node;
          }}
          className={`flyout__panel${openSub === "blog" ? " is-active" : ""}`}
        >
          <div className="flyout__inner">
            <p className="flyout__label">博客</p>
            <div className="flyout__grid">
              {[
                {
                  href: "/post",
                  name: "文章",
                  desc: "按时间倒序的全部文章",
                  internal: true,
                },
                {
                  href: "/archives",
                  name: "归档",
                  desc: "按年、按月翻阅写过的一切",
                  internal: true,
                },
                {
                  href: "/categories",
                  name: "分类",
                  desc: `${categoryCount} 个分类，每类附最近三篇`,
                  internal: true,
                },
                {
                  href: "/tags",
                  name: "标签",
                  desc: `${tagCount} 个标签，常写的排在前面`,
                  internal: true,
                },
              ].map((link, index) => (
                <Link
                  key={link.href}
                  href={link.href}
                  className="flyout__link"
                  style={{ "--i": index } as React.CSSProperties}
                  onClick={() => setOpenSub(null)}
                >
                  <span className="flyout__name">{link.name}</span>
                  <span className="flyout__desc">{link.desc}</span>
                  <ArrowIcon className="flyout__arrow" />
                </Link>
              ))}
            </div>
          </div>
        </div>

        <div
          ref={(node) => {
            panelRefs.current.about = node;
          }}
          className={`flyout__panel${openSub === "about" ? " is-active" : ""}`}
        >
          <div className="flyout__inner">
            <p className="flyout__label">关于</p>
            <div className="flyout__grid">
              {[
                {
                  href: "/about#关于我",
                  name: "关于我",
                  desc: "我是谁，在做什么",
                },
                {
                  href: "/about#关于博客",
                  name: "关于博客",
                  desc: "站点与它是怎么搭起来的",
                },
                {
                  href: "/about#正在做的事",
                  name: "正在做的事",
                  desc: "最近在忙的项目",
                },
                {
                  href: "/about#订阅本站",
                  name: "订阅本站",
                  desc: "RSS 订阅，新文章不错过",
                },
                {
                  href: "/guestbook",
                  name: "留言板",
                  desc: "留下你的问候与足迹",
                },
              ].map((link) => (
                <Link
                  key={link.href}
                  href={link.href}
                  className="flyout__link"
                  onClick={() => setOpenSub(null)}
                >
                  <span className="flyout__name">{link.name}</span>
                  <span className="flyout__desc">{link.desc}</span>
                  <ArrowIcon className="flyout__arrow" />
                </Link>
              ))}
              {site.social.github_url ? (
                <a
                  href={site.social.github_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flyout__link"
                  onClick={() => setOpenSub(null)}
                >
                  <span className="flyout__name">GitHub</span>
                  <span className="flyout__desc">代码与开源项目</span>
                  <ArrowIcon className="flyout__arrow" />
                </a>
              ) : null}
              {site.social.x_url ? (
                <a
                  href={site.social.x_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flyout__link"
                  onClick={() => setOpenSub(null)}
                >
                  <span className="flyout__name">X</span>
                  <span className="flyout__desc">短想法与动态</span>
                  <ArrowIcon className="flyout__arrow" />
                </a>
              ) : null}
              {site.social.bilibili_url ? (
                <a
                  href={site.social.bilibili_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flyout__link"
                  onClick={() => setOpenSub(null)}
                >
                  <span className="flyout__name">哔哩哔哩</span>
                  <span className="flyout__desc">视频与日常记录</span>
                  <ArrowIcon className="flyout__arrow" />
                </a>
              ) : null}
              <a
                href="/feed.xml"
                className="flyout__link"
                onClick={() => setOpenSub(null)}
              >
                <span className="flyout__name">RSS 订阅</span>
                <span className="flyout__desc">用阅读器订阅本站更新</span>
                <ArrowIcon className="flyout__arrow" />
              </a>
            </div>
          </div>
        </div>
      </div>
      <div
        className={`flyout-scrim${openSub ? " is-open" : ""}`}
        onClick={() => setOpenSub(null)}
      />

      <div
        className={`sheet${menuOpen ? " is-open" : ""}${sheetSub ? " has-sub" : ""}`}
      >
        <div className="sheet__view sheet__view--root">
          {NAV_ITEMS.map((item) =>
            item.sub ? (
              <button
                key={item.href}
                type="button"
                className="sheet__row sheet__row--sub"
                onClick={(event) => {
                  event.preventDefault();
                  setSheetSub(item.sub ?? null);
                }}
              >
                {item.label}
              </button>
            ) : (
              <Link
                key={item.href}
                href={item.href}
                className="sheet__row"
                onClick={() => setMenuOpen(false)}
              >
                {item.label}
              </Link>
            )
          )}
          <button
            type="button"
            className="sheet__row"
            onClick={() => {
              setMenuOpen(false);
              setSearchOpen(true);
            }}
          >
            搜索
          </button>
        </div>

        <div
          className={`sheet__view sheet__view--sub${sheetSub === "blog" ? " is-active" : ""}`}
        >
          <button
            type="button"
            className="sheet__back"
            onClick={() => setSheetSub(null)}
          >
            返回
          </button>
          <p className="sheet__label">博客</p>
          {[
            { href: "/post", label: "文章" },
            { href: "/archives", label: "归档" },
            { href: "/categories", label: "分类" },
            { href: "/tags", label: "标签" },
          ].map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className="sheet__row"
              onClick={() => setMenuOpen(false)}
            >
              {link.label}
            </Link>
          ))}
        </div>

        <div
          className={`sheet__view sheet__view--sub${sheetSub === "about" ? " is-active" : ""}`}
        >
          <button
            type="button"
            className="sheet__back"
            onClick={() => setSheetSub(null)}
          >
            返回
          </button>
          <p className="sheet__label">关于</p>
          <Link href="/about" className="sheet__row" onClick={() => setMenuOpen(false)}>
            关于我
          </Link>
          <Link
            href="/about#关于博客"
            className="sheet__row"
            onClick={() => setMenuOpen(false)}
          >
            关于博客
          </Link>
          <Link
            href="/about#正在做的事"
            className="sheet__row"
            onClick={() => setMenuOpen(false)}
          >
            正在做的事
          </Link>
          <Link
            href="/guestbook"
            className="sheet__row"
            onClick={() => setMenuOpen(false)}
          >
            留言板
          </Link>
          {site.social.github_url ? (
            <a
              href={site.social.github_url}
              target="_blank"
              rel="noopener noreferrer"
              className="sheet__row"
              onClick={() => setMenuOpen(false)}
            >
              GitHub
            </a>
          ) : null}
          {site.social.x_url ? (
            <a
              href={site.social.x_url}
              target="_blank"
              rel="noopener noreferrer"
              className="sheet__row"
              onClick={() => setMenuOpen(false)}
            >
              X
            </a>
          ) : null}
          {site.social.bilibili_url ? (
            <a
              href={site.social.bilibili_url}
              target="_blank"
              rel="noopener noreferrer"
              className="sheet__row"
              onClick={() => setMenuOpen(false)}
            >
              哔哩哔哩
            </a>
          ) : null}
          <a href="/feed.xml" className="sheet__row" onClick={() => setMenuOpen(false)}>
            RSS 订阅
          </a>
        </div>
      </div>

      {searchOpen ? (
        <SearchOverlay open onClose={() => setSearchOpen(false)} />
      ) : null}
    </>
  );
}
