"use client";

/* eslint-disable @next/next/no-img-element */

import {
  ArchiveIcon,
  ChevronDownIcon,
  FootprintsIcon,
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
  label: string;
  icon: LucideIcon;
  isActive: (pathname: string) => boolean;
  sub?: SubKey;
}

interface CategoryNode extends CategoryWithCount {
  children: CategoryNode[];
}

const NAV_ITEMS: NavItem[] = [
  { href: "/", label: "首页", icon: HomeIcon, isActive: (p) => p === "/" },
  {
    href: "/footprints",
    label: "足迹",
    icon: FootprintsIcon,
    isActive: (p) => p === "/footprints" || p.startsWith("/footprints/"),
  },
  {
    href: "/albums",
    label: "相册",
    icon: ImagesIcon,
    isActive: (p) => p === "/albums" || p.startsWith("/albums/"),
  },
  {
    href: "/archives",
    label: "归档",
    icon: ArchiveIcon,
    isActive: (p) => p.startsWith("/archives"),
  },
  {
    href: "/about",
    label: "关于",
    icon: InfoIcon,
    isActive: (p) =>
      p.startsWith("/about") || p.startsWith("/memos") || p.startsWith("/guestbook"),
    sub: "about",
  },
  {
    href: "/categories",
    label: "分类",
    icon: Grid2x2Icon,
    isActive: (p) => p === "/categories" || p.startsWith("/category/"),
    sub: "categories",
  },
];

const ABOUT_LINKS = [
  { href: "/about", label: "关于我" },
  { href: "/memos", label: "闪念" },
  { href: "/guestbook", label: "留言板" },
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
              aria-label="打开导航"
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
            aria-label="搜索文章"
            onClick={() => setSearchOpen(true)}
          >
            <SearchIcon aria-hidden="true" />
            <span className="hm-topbar__search-label">搜索</span>
            <kbd className="hm-topbar__search-kbd">Ctrl K</kbd>
          </button>

          <div className="hm-topbar__actions">
            <ThemeToggle defaultMode="light" className="hm-icon-btn" />
            <Link
              href={authenticated ? "/admin" : "/login"}
              className="hm-icon-btn"
              aria-label={authenticated ? "进入后台" : "登录"}
              title={authenticated ? "进入后台" : "登录"}
            >
              <KeyRoundIcon aria-hidden="true" />
            </Link>
          </div>
        </div>
      </header>

      <aside
        className={`hm-sidenav${mobileOpen ? " is-open" : ""}`}
        aria-label="侧边导航"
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
            aria-label="关闭导航"
            onClick={closeMobile}
          >
            <XIcon />
          </button>
        </div>

        <nav className="hm-snav" aria-label="主导航">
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
                      <span className="hm-snav-link__label">{item.label}</span>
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
                            <span className="hm-snav-cat-empty">暂无分类</span>
                          )
                        ) : (
                          <>
                            {ABOUT_LINKS.map((entry) => (
                              <Link
                                key={entry.href}
                                href={entry.href}
                                onClick={closeMobile}
                              >
                                {entry.label}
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
                                哔哩哔哩
                              </a>
                            ) : null}
                            {site.social.email ? (
                              <a href={`mailto:${site.social.email}`} onClick={closeMobile}>
                                邮箱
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
                    <span className="hm-snav-link__label">{item.label}</span>
                  </Link>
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
          aria-label="关闭导航"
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
