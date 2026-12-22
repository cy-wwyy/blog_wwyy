"use client";

/* eslint-disable @next/next/no-img-element */

import dynamic from "next/dynamic";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";

import type { TranslationKey } from "@/lib/i18n/dictionaries";
import { useTranslations } from "@/lib/i18n/client";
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
  labelKey: TranslationKey;
  sub?: SubKey;
  isActive: (pathname: string) => boolean;
}

const NAV_ITEMS: NavItem[] = [
  {
    href: "/",
    labelKey: "nav.home",
    isActive: (pathname) => pathname === "/",
  },
  {
    href: "/post",
    labelKey: "nav.blog",
    sub: "blog",
    isActive: (pathname) =>
      ["/post", "/archives", "/categories", "/category", "/tags", "/tag"].some(
        (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)
      ),
  },
  {
    href: "/memos",
    labelKey: "nav.memos",
    isActive: (pathname) => pathname.startsWith("/memos"),
  },
  {
    href: "/footprints",
    labelKey: "nav.footprints",
    isActive: (pathname) => pathname.startsWith("/footprints"),
  },
  {
    href: "/albums",
    labelKey: "nav.albums",
    isActive: (pathname) => pathname.startsWith("/albums"),
  },
  {
    href: "/shelf",
    labelKey: "nav.shelf",
    isActive: (pathname) => pathname.startsWith("/shelf"),
  },
  {
    href: "/about",
    labelKey: "nav.about",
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
  const t = useTranslations();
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
              <Link href="/" className="site-avatar-link" aria-label={t("nav.backHome")}>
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

            <nav className="top-bar__nav" aria-label={t("nav.main")}>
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
                    {t(item.labelKey)}
                  </Link>
                );
              })}
              {(site.site.nav_links ?? []).map((link) =>
                link.new_tab || /^https?:\/\//.test(link.href) ? (
                  <a
                    key={`custom-${link.href}-${link.label}`}
                    href={link.href}
                    className="nav-item"
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    {link.label}
                  </a>
                ) : (
                  <Link
                    key={`custom-${link.href}-${link.label}`}
                    href={link.href}
                    className="nav-item"
                  >
                    {link.label}
                  </Link>
                )
              )}
            </nav>

            <div className="top-bar__right">
              <ThemeToggle defaultMode="dark" />
              <button
                type="button"
                className="btn-icon search-btn"
                aria-label={t("nav.searchArticles")}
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
                aria-label={t("nav.toggleNav")}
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
            <p className="flyout__label">{t("flyout.blog")}</p>
            <div className="flyout__grid">
              {[
                {
                  href: "/post",
                  name: t("flyout.articles"),
                  desc: t("flyout.articlesDesc"),
                  internal: true,
                },
                {
                  href: "/archives",
                  name: t("flyout.archives"),
                  desc: t("flyout.archivesDesc"),
                  internal: true,
                },
                {
                  href: "/categories",
                  name: t("flyout.categories"),
                  desc: t("flyout.categoriesDesc", { count: categoryCount }),
                  internal: true,
                },
                {
                  href: "/tags",
                  name: t("flyout.tags"),
                  desc: t("flyout.tagsDesc", { count: tagCount }),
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
            <p className="flyout__label">{t("flyout.about")}</p>
            <div className="flyout__grid">
              {[
                {
                  href: "/about#关于我",
                  name: t("flyout.aboutMe"),
                  desc: t("flyout.aboutMeDesc"),
                },
                {
                  href: "/about#关于博客",
                  name: t("flyout.aboutBlog"),
                  desc: t("flyout.aboutBlogDesc"),
                },
                {
                  href: "/about#正在做的事",
                  name: t("flyout.doing"),
                  desc: t("flyout.doingDesc"),
                },
                {
                  href: "/about#订阅本站",
                  name: t("flyout.subscribeSite"),
                  desc: t("flyout.subscribeSiteDesc"),
                },
                {
                  href: "/subscribe",
                  name: t("flyout.emailSubscribe"),
                  desc: t("flyout.emailSubscribeDesc"),
                },
                {
                  href: "/guestbook",
                  name: t("flyout.guestbook"),
                  desc: t("flyout.guestbookDesc"),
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
                  <span className="flyout__desc">{t("flyout.githubDesc")}</span>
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
                  <span className="flyout__desc">{t("flyout.xDesc")}</span>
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
                  <span className="flyout__name">{t("flyout.bilibili")}</span>
                  <span className="flyout__desc">{t("flyout.bilibiliDesc")}</span>
                  <ArrowIcon className="flyout__arrow" />
                </a>
              ) : null}
              <a
                href="/feed.xml"
                className="flyout__link"
                onClick={() => setOpenSub(null)}
              >
                <span className="flyout__name">{t("flyout.rss")}</span>
                <span className="flyout__desc">{t("flyout.rssDesc")}</span>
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
                {t(item.labelKey)}
              </button>
            ) : (
              <Link
                key={item.href}
                href={item.href}
                className="sheet__row"
                onClick={() => setMenuOpen(false)}
              >
                {t(item.labelKey)}
              </Link>
            )
          )}
          {(site.site.nav_links ?? []).map((link) =>
            link.new_tab || /^https?:\/\//.test(link.href) ? (
              <a
                key={`sheet-custom-${link.href}-${link.label}`}
                href={link.href}
                className="sheet__row"
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => setMenuOpen(false)}
              >
                {link.label}
              </a>
            ) : (
              <Link
                key={`sheet-custom-${link.href}-${link.label}`}
                href={link.href}
                className="sheet__row"
                onClick={() => setMenuOpen(false)}
              >
                {link.label}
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
            {t("nav.search")}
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
            {t("nav.back")}
          </button>
          <p className="sheet__label">{t("flyout.blog")}</p>
          {[
            { href: "/post", label: t("flyout.articles") },
            { href: "/archives", label: t("flyout.archives") },
            { href: "/categories", label: t("flyout.categories") },
            { href: "/tags", label: t("flyout.tags") },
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
            {t("nav.back")}
          </button>
          <p className="sheet__label">{t("flyout.about")}</p>
          <Link href="/about" className="sheet__row" onClick={() => setMenuOpen(false)}>
            {t("flyout.aboutMe")}
          </Link>
          <Link
            href="/about#关于博客"
            className="sheet__row"
            onClick={() => setMenuOpen(false)}
          >
            {t("flyout.aboutBlog")}
          </Link>
          <Link
            href="/about#正在做的事"
            className="sheet__row"
            onClick={() => setMenuOpen(false)}
          >
            {t("flyout.doing")}
          </Link>
          <Link
            href="/guestbook"
            className="sheet__row"
            onClick={() => setMenuOpen(false)}
          >
            {t("flyout.guestbook")}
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
              {t("flyout.bilibili")}
            </a>
          ) : null}
          <a href="/feed.xml" className="sheet__row" onClick={() => setMenuOpen(false)}>
            {t("flyout.rss")}
          </a>
        </div>
      </div>

      {searchOpen ? (
        <SearchOverlay open onClose={() => setSearchOpen(false)} />
      ) : null}
    </>
  );
}
