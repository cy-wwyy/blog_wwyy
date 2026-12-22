"use client";

/* eslint-disable @next/next/no-img-element */

import {
  ArchiveIcon,
  ChevronDownIcon,
  FootprintsIcon,
  GlobeIcon,
  Grid2x2Icon,
  HomeIcon,
  ImagesIcon,
  InfoIcon,
  KeyRoundIcon,
  MenuIcon,
  SearchIcon,
  XIcon,
  type LucideIcon,
} from "lucide-react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";

import { useTranslations } from "@/lib/i18n/client";
import type { TranslationKey } from "@/lib/i18n/dictionaries";
import type { CategoryWithCount, SiteConfigPublic } from "@/lib/public-api";

import { ThemeToggle } from "../shared/ThemeToggle";

const SearchOverlay = dynamic(
  () =>
    import("../shared/SearchOverlay").then((module) => module.SearchOverlay),
  { ssr: false }
);

type SubKey = "about" | "categories";

interface NavItem {
  href: string;
  labelKey: TranslationKey;
  icon: LucideIcon;
  isActive: (pathname: string) => boolean;
  sub?: SubKey;
}

interface CategoryNode extends CategoryWithCount {
  children: CategoryNode[];
}

const NAV_ITEMS: NavItem[] = [
  { href: "/", labelKey: "nav.home", icon: HomeIcon, isActive: (p) => p === "/" },
  {
    href: "/footprints",
    labelKey: "nav.footprints",
    icon: FootprintsIcon,
    isActive: (p) => p === "/footprints" || p.startsWith("/footprints/"),
  },
  {
    href: "/albums",
    labelKey: "nav.albums",
    icon: ImagesIcon,
    isActive: (p) => p === "/albums" || p.startsWith("/albums/"),
  },
  {
    href: "/archives",
    labelKey: "nav.archives",
    icon: ArchiveIcon,
    isActive: (p) => p.startsWith("/archives"),
  },
  {
    href: "/about",
    labelKey: "nav.about",
    icon: InfoIcon,
    isActive: (p) =>
      p.startsWith("/about") || p.startsWith("/memos") || p.startsWith("/guestbook"),
    sub: "about",
  },
  {
    href: "/categories",
    labelKey: "nav.categories",
    icon: Grid2x2Icon,
    isActive: (p) => p === "/categories" || p.startsWith("/category/"),
    sub: "categories",
  },
];

const ABOUT_LINKS: Array<{ href: string; labelKey: TranslationKey }> = [
  { href: "/about", labelKey: "flyout.aboutMe" },
  { href: "/memos", labelKey: "nav.memos" },
  { href: "/guestbook", labelKey: "nav.guestbook" },
];

function buildCategoryTree(categories: CategoryWithCount[]): CategoryNode[] {
  const nodes = new Map<string, CategoryNode>();
  for (const category of categories) {
    nodes.set(category.id, { ...category, children: [] });
  }
  const roots: CategoryNode[] = [];
  for (const node of nodes.values()) {
    const parent = node.parent_id ? nodes.get(node.parent_id) : undefined;
    if (parent) parent.children.push(node);
    else roots.push(node);
  }
  const sortTree = (list: CategoryNode[]) => {
    list.sort(
      (a, b) => a.sort_order - b.sort_order || a.name.localeCompare(b.name, "zh-CN")
    );
    list.forEach((node) => sortTree(node.children));
  };
  sortTree(roots);
  return roots;
}

function activeCategorySlug(pathname: string): string | null {
  const match = pathname.match(/^\/category\/([^/]+)/);
  return match ? decodeURIComponent(match[1]) : null;
}

function isSubRoute(pathname: string, sub: SubKey) {
  if (sub === "about") {
    return (
      pathname.startsWith("/about") ||
      pathname.startsWith("/memos") ||
      pathname.startsWith("/guestbook")
    );
  }
  return pathname === "/categories" || pathname.startsWith("/category/");
}

export function HarmonyNav({
  site,
  categories,
  authenticated,
}: {
  site: SiteConfigPublic;
  categories: CategoryWithCount[];
  authenticated: boolean;
}) {
  const pathname = usePathname();
  const t = useTranslations();
  const categoryTree = buildCategoryTree(categories);
  const activeSlug = activeCategorySlug(pathname);

  const parentIdOfSlug = (slug: string | null): string | null => {
    if (!slug) return null;
    for (const root of categoryTree) {
      if (root.children.some((child) => child.slug === slug)) return root.id;
    }
    return null;
  };

  const [mobileOpen, setMobileOpen] = useState(false);
  const [openSub, setOpenSub] = useState<SubKey | null>(() => {
    for (const sub of ["about", "categories"] as const) {
      if (isSubRoute(pathname, sub)) return sub;
    }
    return null;
  });
  const [openCategoryId, setOpenCategoryId] = useState<string | null>(() =>
    parentIdOfSlug(activeCategorySlug(pathname))
  );
  const [searchOpen, setSearchOpen] = useState(false);

  const [prevPathname, setPrevPathname] = useState(pathname);
  if (pathname !== prevPathname) {
    setPrevPathname(pathname);
    setMobileOpen(false);
    setOpenSub(
      (["about", "categories"] as const).find((sub) => isSubRoute(pathname, sub)) ??
        null
    );
    setOpenCategoryId(parentIdOfSlug(activeCategorySlug(pathname)));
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

  const closeMobile = () => setMobileOpen(false);

  const renderCategoryNodes = (nodes: CategoryNode[]) =>
    nodes.map((node) => {
      const hasChildren = node.children.length > 0;
      if (hasChildren) {
        const childOpen = openCategoryId === node.id;
        return (
          <div key={node.id} className="hm-snav-cat-group">
            <button
              type="button"
              className={`hm-snav-cat-parent${childOpen ? " is-open" : ""}`}
              aria-expanded={childOpen}
              onClick={() =>
                setOpenCategoryId((current) => (current === node.id ? null : node.id))
              }
            >
              <span className="hm-snav-cat-name">{node.name}</span>
              <ChevronDownIcon
                className="hm-snav-cat-chevron"
                aria-hidden="true"
              />
            </button>
            {childOpen ? (
              <div className="hm-snav-cat-children">
                {renderCategoryNodes(node.children)}
              </div>
            ) : null}
          </div>
        );
      }
      return (
        <div key={node.id} className="hm-snav-cat-group">
          <Link
            href={`/category/${node.slug}`}
            className={activeSlug === node.slug ? "is-active" : undefined}
            aria-current={activeSlug === node.slug ? "page" : undefined}
            onClick={closeMobile}
          >
            <span className="hm-snav-cat-name">{node.name}</span>
            <span className="hm-snav-cat-count">{node.post_count}</span>
          </Link>
        </div>
      );
    });

  return (
    <>
      <header className="hm-navbar">
        <div className="hm-navbar__box">
          <div className="hm-topbar__left">
            <button
              type="button"
              className="hm-icon-btn hm-topbar__menu"
              aria-label={t("nav.openNav")}
              aria-expanded={mobileOpen}
              onClick={() => setMobileOpen(true)}
            >
              <MenuIcon />
            </button>
            <Link
              href="/"
              className="hm-topbar__brand"
              aria-label={site.site.title}
              onClick={closeMobile}
            >
              {site.site.avatar_url ? <img src={site.site.avatar_url} alt="" /> : null}
              <span>{site.site.title}</span>
            </Link>
          </div>

          <button
            type="button"
            className="hm-topbar__search"
            aria-label={t("nav.searchArticles")}
            onClick={() => setSearchOpen(true)}
          >
            <SearchIcon aria-hidden="true" />
            <span className="hm-topbar__search-label">{t("nav.search")}</span>
            <kbd className="hm-topbar__search-kbd">Ctrl K</kbd>
          </button>

          <div className="hm-topbar__actions">
            <ThemeToggle defaultMode="light" className="hm-icon-btn" />
            <Link
              href={authenticated ? "/admin" : "/login"}
              className="hm-icon-btn"
              aria-label={authenticated ? t("nav.admin") : t("nav.login")}
              title={authenticated ? t("nav.admin") : t("nav.login")}
            >
              <KeyRoundIcon aria-hidden="true" />
            </Link>
          </div>
        </div>
      </header>

      <aside
        className={`hm-sidenav${mobileOpen ? " is-open" : ""}`}
        aria-label={t("nav.side")}
      >
        <div className="hm-sidenav__head">
          <Link
            href="/"
            className="hm-snav-brand"
            aria-label={site.site.title}
            onClick={closeMobile}
          >
            {site.site.avatar_url ? (
              <img className="hm-snav-brand__avatar" src={site.site.avatar_url} alt="" />
            ) : null}
            <span className="hm-snav-brand__title">{site.site.title}</span>
          </Link>
          <button
            type="button"
            className="hm-icon-btn hm-sidenav__close"
            aria-label={t("nav.closeNav")}
            onClick={closeMobile}
          >
            <XIcon />
          </button>
        </div>

        <nav className="hm-snav" aria-label={t("nav.main")}>
          <ul className="hm-snav__list">
            {NAV_ITEMS.map((item) => {
              const active = item.isActive(pathname);
              const Icon = item.icon;

              if (item.sub) {
                const expanded = openSub === item.sub;
                return (
                  <li key={item.href} className="hm-snav__item">
                    <button
                      type="button"
                      className={`hm-snav-link${active ? " is-active" : ""}`}
                      aria-expanded={expanded}
                      onClick={() =>
                        setOpenSub((current) => (current === item.sub ? null : item.sub ?? null))
                      }
                    >
                      <Icon className="hm-snav-link__icon" aria-hidden="true" />
                      <span className="hm-snav-link__label">{t(item.labelKey)}</span>
                      <ChevronDownIcon
                        className={`hm-snav-link__chevron${expanded ? " is-open" : ""}`}
                        aria-hidden="true"
                      />
                    </button>
                    {expanded ? (
                      <div className="hm-snav-sub">
                        {item.sub === "categories" ? (
                          categoryTree.length > 0 ? (
                            renderCategoryNodes(categoryTree)
                          ) : (
                            <span className="hm-snav-cat-empty">{t("nav.categoriesEmpty")}</span>
                          )
                        ) : (
                          <>
                            {ABOUT_LINKS.map((entry) => (
                              <Link
                                key={entry.href}
                                href={entry.href}
                                onClick={closeMobile}
                              >
                                {t(entry.labelKey)}
                              </Link>
                            ))}
                            {site.social.github_url ? (
                              <a
                                href={site.social.github_url}
                                target="_blank"
                                rel="noopener noreferrer"
                                onClick={closeMobile}
                              >
                                GitHub
                              </a>
                            ) : null}
                            {site.social.x_url ? (
                              <a
                                href={site.social.x_url}
                                target="_blank"
                                rel="noopener noreferrer"
                                onClick={closeMobile}
                              >
                                X
                              </a>
                            ) : null}
                            {site.social.bilibili_url ? (
                              <a
                                href={site.social.bilibili_url}
                                target="_blank"
                                rel="noopener noreferrer"
                                onClick={closeMobile}
                              >
                                {t("flyout.bilibili")}
                              </a>
                            ) : null}
                            {site.social.email ? (
                              <a href={`mailto:${site.social.email}`} onClick={closeMobile}>
                                {t("nav.email")}
                              </a>
                            ) : null}
                          </>
                        )}
                      </div>
                    ) : null}
                  </li>
                );
              }

              return (
                <li key={item.href} className="hm-snav__item">
                  <Link
                    href={item.href}
                    className={`hm-snav-link${active ? " is-active" : ""}`}
                    aria-current={active ? "page" : undefined}
                    onClick={closeMobile}
                  >
                    <Icon className="hm-snav-link__icon" aria-hidden="true" />
                    <span className="hm-snav-link__label">{t(item.labelKey)}</span>
                  </Link>
                </li>
              );
            })}
            {(site.site.nav_links ?? []).map((link) => {
              const external = link.new_tab || /^https?:\/\//.test(link.href);
              return (
                <li
                  key={`custom-${link.href}-${link.label}`}
                  className="hm-snav__item"
                >
                  {external ? (
                    <a
                      href={link.href}
                      className="hm-snav-link"
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={closeMobile}
                    >
                      <GlobeIcon className="hm-snav-link__icon" aria-hidden="true" />
                      <span className="hm-snav-link__label">{link.label}</span>
                    </a>
                  ) : (
                    <Link
                      href={link.href}
                      className="hm-snav-link"
                      onClick={closeMobile}
                    >
                      <GlobeIcon className="hm-snav-link__icon" aria-hidden="true" />
                      <span className="hm-snav-link__label">{link.label}</span>
                    </Link>
                  )}
                </li>
              );
            })}
          </ul>
        </nav>
      </aside>

      {mobileOpen ? (
        <button
          type="button"
          className="hm-snav-backdrop"
          aria-label={t("nav.closeNav")}
          tabIndex={-1}
          onClick={closeMobile}
        />
      ) : null}

      {searchOpen ? (
        <SearchOverlay open onClose={() => setSearchOpen(false)} />
      ) : null}
    </>
  );
}
