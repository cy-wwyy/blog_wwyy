/* eslint-disable @next/next/no-img-element */

import Link from "next/link";

import { dateDay, dateParts, formatDate, formatDateTime } from "@/lib/format";
import type { CategoryWithCount, ShelfItemPublic } from "@/lib/public-api";
import { AlbumGallery } from "@/themes/shared/AlbumGallery";
import { ArticleEnhancer } from "@/themes/shared/ArticleEnhancer";
import {
  FootprintJourneyContent,
  FootprintOverviewContent,
  journeyDateRange,
} from "@/themes/shared/FootprintContent";
import { Highlight } from "@/themes/shared/Highlight";
import { Pagination } from "@/themes/shared/Pagination";
import { PublicGuestbook } from "@/themes/shared/PublicGuestbook";
import type {
  AboutPageProps,
  AlbumDetailPageProps,
  AlbumsPageProps,
  ArchivesPageProps,
  CategoriesPageProps,
  CategoryPageProps,
  FootprintJourneyPageProps,
  FootprintsPageProps,
  GuestbookPageProps,
  LinksPageProps,
  MemosPageProps,
  PageViewProps,
  PostListPageProps,
  SearchPageProps,
  ShelfPageProps,
  TagPageProps,
  TagsPageProps,
} from "@/themes/types";

import { HarmonyPostCard } from "./HarmonyPostCard";
import { HarmonySidebar } from "./HarmonySidebar";

function PageHeader({ title, desc }: { title: string; desc?: string }) {
  return (
    <div className="hm-page-header">
      <h1 className="hm-page-title">{title}</h1>
      {desc ? <p className="hm-page-desc">{desc}</p> : null}
    </div>
  );
}

export function HarmonyPostList({ site, data }: PostListPageProps) {
  return (
    <div className="hm-layout">
      <div className="hm-main">
        <PageHeader title="文章" desc={`按时间倒序的全部文章，共 ${data.total} 篇。`} />
        {data.items.length > 0 ? (
          <div className="hm-post-grid">
            {data.items.map((post) => (
              <HarmonyPostCard key={post.id} post={post} />
            ))}
          </div>
        ) : (
          <div className="hm-panel empty-state">还没有发布文章。</div>
        )}
        <Pagination
          page={data.page}
          pages={data.pages}
          hrefFor={(page) => (page <= 1 ? "/post" : `/post?page=${page}`)}
        />
      </div>
      <HarmonySidebar site={site} showProfile />
    </div>
  );
}

export function HarmonyArchives({ site, data }: ArchivesPageProps) {
  return (
    <div className="hm-layout">
      <div className="hm-main">
        <PageHeader title="归档" desc="按年、按月翻阅写过的一切。" />
        <div className="hm-panel">
          {data.length === 0 ? (
            <div className="empty-state">还没有文章。</div>
          ) : (
            data.map((year) => (
              <section key={year.year} aria-label={`${year.year} 年`}>
                <h2 className="hm-archive-year">
                  {year.year}
                  <small>{year.count} 篇</small>
                </h2>
                {year.months.map((month) => (
                  <div key={month.month} className="hm-archive-month">
                    <div className="hm-archive-month__label">
                      {String(month.month).padStart(2, "0")} 月
                    </div>
                    {month.posts.map((post) => {
                      const day = dateDay(post.published_at);
                      return (
                        <Link
                          key={post.id}
                          href={`/post/${post.slug}`}
                          className="hm-archive-item"
                        >
                          <span className="hm-archive-item__date">{day}</span>
                          <span className="hm-archive-item__title">{post.title}</span>
                          {post.is_pinned ? (
                            <span className="hm-pin-badge">置顶</span>
                          ) : null}
                        </Link>
                      );
                    })}
                  </div>
                ))}
              </section>
            ))
          )}
        </div>
      </div>
      <HarmonySidebar site={site} showProfile />
    </div>
  );
}

function sortCategories(data: CategoryWithCount[]): CategoryWithCount[] {
  const map = new Map<string, CategoryWithCount & { children: string[] }>();
  for (const item of data) map.set(item.id, { ...item, children: [] });
  const roots: string[] = [];
  for (const item of data) {
    if (item.parent_id && map.has(item.parent_id)) {
      map.get(item.parent_id)?.children.push(item.id);
    } else {
      roots.push(item.id);
    }
  }
  const cmp = (a: string, b: string) => {
    const left = map.get(a);
    const right = map.get(b);
    if (!left || !right) return 0;
    return left.sort_order - right.sort_order || left.name.localeCompare(right.name);
  };
  roots.sort(cmp);
  const ordered: CategoryWithCount[] = [];
  const visit = (id: string) => {
    const node = map.get(id);
    if (!node) return;
    ordered.push(node);
    node.children.sort(cmp).forEach(visit);
  };
  roots.forEach(visit);
  return ordered;
}

export function HarmonyCategories({ data }: CategoriesPageProps) {
  const ordered = sortCategories(data);
  return (
    <div>
      <PageHeader title="分类" desc={`${data.length} 个分类，每类附最近三篇。`} />
      <div className="hm-cat-grid">
        {ordered.map((category) => (
          <article key={category.id} className="hm-cat-card">
            <div className="hm-cat-card__head">
              <Link
                href={`/category/${category.slug}`}
                className="hm-cat-card__name"
              >
                {category.name}
              </Link>
              <span className="hm-cat-card__count">{category.post_count} 篇</span>
            </div>
            {category.description ? (
              <p className="hm-cat-card__desc">{category.description}</p>
            ) : null}
            {category.latest_posts.length > 0 ? (
              <div className="hm-cat-card__latest">
                {category.latest_posts.map((post) => (
                  <Link key={post.id} href={`/post/${post.slug}`}>
                    {post.title}
                  </Link>
                ))}
              </div>
            ) : null}
          </article>
        ))}
      </div>
    </div>
  );
}

export function HarmonyCategoryPage({ site, data }: CategoryPageProps) {
  const { category, posts } = data;
  return (
    <div className="hm-layout">
      <div className="hm-main">
        <PageHeader
          title={category.name}
          desc={
            [category.description, `共 ${posts.total} 篇文章`].filter(Boolean).join(" · ")
          }
        />
        {posts.items.length > 0 ? (
          <div className="hm-post-grid">
            {posts.items.map((post) => (
              <HarmonyPostCard key={post.id} post={post} />
            ))}
          </div>
        ) : (
          <div className="hm-panel empty-state">这个分类下还没有文章。</div>
        )}
        <Pagination
          page={posts.page}
          pages={posts.pages}
          hrefFor={(page) =>
            page <= 1
              ? `/category/${category.slug}`
              : `/category/${category.slug}?page=${page}`
          }
        />
      </div>
      <HarmonySidebar site={site} showProfile />
    </div>
  );
}

export function HarmonyTags({ data }: TagsPageProps) {
  return (
    <div>
      <PageHeader title="标签" desc={`${data.length} 个标签，常写的排在前面。`} />
      <div className="hm-panel">
        <div className="hm-tag-index">
          {data.map((tag) => (
            <Link key={tag.id} href={`/tag/${tag.slug}`}>
              <span>{tag.name}</span>
              <b>{tag.post_count}</b>
            </Link>
          ))}
        </div>
      </div>
    </div>
  );
}

export function HarmonyTagPage({ site, data }: TagPageProps) {
  const { tag, posts } = data;
  return (
    <div className="hm-layout">
      <div className="hm-main">
        <PageHeader title={`#${tag.name}`} desc={`共 ${posts.total} 篇文章`} />
        {posts.items.length > 0 ? (
          <div className="hm-post-grid">
            {posts.items.map((post) => (
              <HarmonyPostCard key={post.id} post={post} />
            ))}
          </div>
        ) : (
          <div className="hm-panel empty-state">这个标签下还没有文章。</div>
        )}
        <Pagination
          page={posts.page}
          pages={posts.pages}
          hrefFor={(page) =>
            page <= 1 ? `/tag/${tag.slug}` : `/tag/${tag.slug}?page=${page}`
          }
        />
      </div>
      <HarmonySidebar site={site} showProfile />
    </div>
  );
}

export function HarmonyAbout({ site, page }: AboutPageProps) {
  return (
    <div className="hm-layout">
      <div className="hm-main">
        <div className="hm-panel">
          <h1 className="hm-page-title" style={{ marginBottom: 18 }}>
            {page.title}
          </h1>
          <div
            className="article-content"
            dangerouslySetInnerHTML={{ __html: page.content_html }}
          />
          <ArticleEnhancer />
        </div>
      </div>
      <HarmonySidebar site={site} showProfile />
    </div>
  );
}

export function HarmonyPageView({ site, page }: PageViewProps) {
  return (
    <div className="hm-layout">
      <div className="hm-main">
        <div className="hm-panel">
          <h1 className="hm-page-title" style={{ marginBottom: 18 }}>
            {page.title}
          </h1>
          <div
            className="article-content"
            dangerouslySetInnerHTML={{ __html: page.content_html }}
          />
          <ArticleEnhancer />
        </div>
      </div>
      <HarmonySidebar site={site} showProfile />
    </div>
  );
}

export function HarmonyMemos({ site, data }: MemosPageProps) {
  return (
    <div className="hm-layout">
      <div className="hm-main">
        <PageHeader title="闪念" desc="一些随手的记录与想法。" />
        {data.items.length === 0 ? (
          <div className="hm-panel empty-state">还没有闪念。</div>
        ) : (
          <div className="hm-memo-list">
            {data.items.map((memo) => {
              const parts = dateParts(memo.created_at);
              return (
                <article key={memo.id} className="hm-memo">
                  <div className="hm-memo__date">
                    <span className="hm-memo__day">{parts.day}</span>
                    <span className="hm-memo__month">
                      {parts.year}.{parts.month}
                    </span>
                  </div>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div
                      className="hm-memo__content"
                      dangerouslySetInnerHTML={{ __html: memo.content_html }}
                    />
                    <div className="hm-memo__time">
                      {formatDateTime(memo.created_at)}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
        <Pagination
          page={data.page}
          pages={data.pages}
          hrefFor={(page) => (page <= 1 ? "/memos" : `/memos?page=${page}`)}
        />
      </div>
      <HarmonySidebar site={site} showProfile />
    </div>
  );
}

function shelfStatusLabel(item: ShelfItemPublic): string {
  if (item.status === "done") {
    if (item.kind === "book") return "读过";
    if (item.kind === "movie") return "看过";
    return "追完";
  }
  if (item.status === "doing") {
    return item.kind === "book" ? "在读" : "在看";
  }
  return item.kind === "book" ? "想读" : "想看";
}

export function HarmonyShelf({ data }: ShelfPageProps) {
  const groups: Array<{ kind: string; label: string; items: ShelfItemPublic[] }> = [
    { kind: "book", label: "书籍", items: [] },
    { kind: "movie", label: "电影", items: [] },
    { kind: "series", label: "剧集", items: [] },
  ];
  for (const item of data.items) {
    const group = groups.find((candidate) => candidate.kind === item.kind);
    if (group) group.items.push(item);
  }
  const total = data.items.length;

  return (
    <div>
      <PageHeader title="书影" desc="最近读过的书、看过的电影和剧集。" />
      <div className="hm-shelf-stats">
        {groups.map((group) => (
          <div key={group.kind} className="hm-shelf-stat">
            <b>{group.items.length}</b>
            <span>{group.label}</span>
          </div>
        ))}
      </div>
      {total === 0 ? <div className="hm-panel empty-state">这里还没有条目。</div> : null}
      {groups.map((group) =>
        group.items.length === 0 ? null : (
          <section key={group.kind} className="hm-shelf-section">
            <h2 className="hm-shelf-section__title">{group.label}</h2>
            <div className="hm-shelf-grid">
              {group.items.map((item) => (
                <article key={item.id} className="hm-shelf-card">
                  {item.cover_url ? (
                    <img
                      className="hm-shelf-cover"
                      src={item.cover_url}
                      alt={item.title}
                      loading="lazy"
                    />
                  ) : (
                    <span className="hm-shelf-cover" aria-hidden="true">
                      {item.title.slice(0, 1)}
                    </span>
                  )}
                  <div className="hm-shelf-body">
                    <h3 className="hm-shelf-title">{item.title}</h3>
                    <div className="hm-shelf-meta">
                      {[
                        item.creator,
                        shelfStatusLabel(item),
                        item.finished_at,
                      ]
                        .filter(Boolean)
                        .join(" · ")}
                    </div>
                    {item.rating ? (
                      <div className="hm-shelf-rating">
                        {"★".repeat(Math.round(item.rating / 2))}
                        <span style={{ color: "var(--text-4)" }}> {item.rating}/10</span>
                      </div>
                    ) : null}
                    {item.review ? (
                      <p className="hm-shelf-review">{item.review}</p>
                    ) : null}
                  </div>
                </article>
              ))}
            </div>
          </section>
        )
      )}
    </div>
  );
}

export function HarmonyLinks({ data }: LinksPageProps) {
  return (
    <div>
      <PageHeader title="友链" desc="一些值得常去看看的朋友。" />
      <div className="hm-links-grid">
        {data.items.map((link) => (
          <a
            key={link.id}
            href={link.url}
            target="_blank"
            rel="noopener noreferrer"
            className="hm-link-card"
          >
            {link.avatar_url ? (
              <img
                className="hm-link-avatar"
                src={link.avatar_url}
                alt={link.name}
                loading="lazy"
              />
            ) : (
              <span className="hm-link-avatar hm-link-avatar--text" aria-hidden="true">
                {link.name.slice(0, 1)}
              </span>
            )}
            <span className="hm-link-body">
              <span className="hm-link-name">{link.name}</span>
              {link.description ? (
                <span className="hm-link-desc">{link.description}</span>
              ) : null}
            </span>
            <span className="hm-link-arrow" aria-hidden="true">
              ↗
            </span>
          </a>
        ))}
      </div>
      {data.items.length === 0 ? (
        <div className="hm-panel empty-state">还没有友链。</div>
      ) : null}
    </div>
  );
}

export function HarmonySearch({ query, data, tags = [] }: SearchPageProps) {
  return (
    <div>
      <PageHeader title="搜索" desc="按标题、摘要与正文搜索文章。" />
      <div className="hm-panel">
        <form className="hm-search-form" action="/search" method="get">
          <input
            className="hm-search-input"
            type="search"
            name="q"
            defaultValue={query}
            placeholder="输入关键词…"
            autoComplete="off"
          />
          <button type="submit" className="btn btn--primary">
            搜索
          </button>
        </form>
        {query ? (
          <>
            <div className="hm-search-count">
              {data.total > 0
                ? `找到 ${data.total} 篇与「${query}」相关的文章`
                : `没有找到与「${query}」相关的文章`}
            </div>
            <div className="hm-search-results">
              {data.items.map((item) => (
                <Link
                  key={item.id}
                  href={`/post/${item.slug}`}
                  className="hm-search-item"
                >
                  <div className="hm-search-item__title">
                    <Highlight text={item.title} query={query} />
                  </div>
                  {item.summary ? (
                    <div className="hm-search-item__excerpt">
                      <Highlight text={item.summary} query={query} />
                    </div>
                  ) : null}
                  <div className="hm-search-item__meta">
                    {item.tags.slice(0, 3).map((tag) => (
                      <span key={tag.id} className="hm-search-item__tag">
                        {tag.name}
                      </span>
                    ))}
                    <span>{formatDate(item.published_at)}</span>
                  </div>
                </Link>
              ))}
            </div>
          </>
        ) : (
          <div className="hm-search-suggest">
            <p>输入关键词开始搜索，或者看看这些热门标签：</p>
            <div className="hm-tags-cloud">
              {tags.slice(0, 12).map((tag) => (
                <Link
                  key={tag.id}
                  href={`/search?q=${encodeURIComponent(tag.name)}`}
                  className="hm-tag-chip"
                >
                  {tag.name}
                  <em>{tag.post_count}</em>
                </Link>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export function HarmonyGuestbook({ site }: GuestbookPageProps) {
  return (
    <div className="hm-layout">
      <div className="hm-main">
        <PageHeader title="留言板" desc="路过的话，留个名字和想说的话吧。" />
        <PublicGuestbook commentsEnabled={site.site.comments_enabled} />
      </div>
      <HarmonySidebar site={site} showProfile />
    </div>
  );
}

export function HarmonyFootprints({ site, data }: FootprintsPageProps) {
  const journeyCount = data.journeys.length;
  const placeCount = data.places.length;
  const desc =
    journeyCount + placeCount > 0
      ? `拖动 3D 地球，看看走过的行程和去过的地方。共 ${journeyCount} 段行程、${placeCount} 个独立地点。`
      : "拖动 3D 地球，看看走过的行程和去过的地方。";
  return (
    <div className="hm-layout">
      <div className="hm-main">
        <PageHeader title="足迹" desc={desc} />
        <FootprintOverviewContent data={data} />
      </div>
      <HarmonySidebar site={site} showProfile />
    </div>
  );
}

export function HarmonyFootprintJourney({ site, data }: FootprintJourneyPageProps) {
  const desc = [
    data.description,
    `${journeyDateRange(data.started_on, data.ended_on)} · ${data.point_count} 个点位`,
  ]
    .filter(Boolean)
    .join(" · ");
  return (
    <div className="hm-layout">
      <div className="hm-main">
        <PageHeader title={data.title} desc={desc} />
        <FootprintJourneyContent data={data} />
      </div>
      <HarmonySidebar site={site} showProfile />
    </div>
  );
}

export function HarmonyAlbums({ site, data }: AlbumsPageProps) {
  return (
    <div className="hm-layout">
      <div className="hm-main">
        <PageHeader
          title="相册"
          desc={`收集日常生活的照片与瞬间，共 ${data.length} 个相册。`}
        />
        {data.length === 0 ? (
          <div className="hm-panel empty-state">还没有相册。</div>
        ) : (
          <div className="hm-album-grid">
            {data.map((album) => (
              <Link key={album.id} href={`/albums/${album.slug}`} className="hm-album-card">
                <span className="hm-album-card__cover">
                  {album.cover_url ? (
                    <img
                      src={album.cover_thumbnail_url ?? album.cover_url}
                      alt={album.title}
                      loading="lazy"
                    />
                  ) : (
                    <span className="hm-album-card__fallback">
                      {album.title.slice(0, 1)}
                    </span>
                  )}
                  {album.photo_count > 0 ? (
                    <span className="hm-album-card__count">{album.photo_count} 张</span>
                  ) : null}
                </span>
                <span className="hm-album-card__body">
                  <span className="hm-album-card__title">{album.title}</span>
                  {album.description ? (
                    <span className="hm-album-card__desc">{album.description}</span>
                  ) : null}
                  <span className="hm-album-card__date">{formatDate(album.created_at)}</span>
                </span>
              </Link>
            ))}
          </div>
        )}
      </div>
      <HarmonySidebar site={site} showProfile />
    </div>
  );
}

export function HarmonyAlbumDetail({ site, data }: AlbumDetailPageProps) {
  return (
    <div className="hm-layout">
      <div className="hm-main">
        <PageHeader
          title={data.title}
          desc={[
            data.description,
            `共 ${data.photo_count} 张照片 · ${formatDate(data.created_at)}`,
          ]
            .filter(Boolean)
            .join(" · ")}
        />
        {data.photo_count > 0 ? (
          <div className="hm-panel">
            <AlbumGallery
              key={data.slug}
              photos={data.photos}
              total={data.photo_count}
              slug={data.slug}
              title={data.title}
            />
          </div>
        ) : (
          <div className="hm-panel empty-state">这个相册里还没有照片。</div>
        )}
        <div className="hm-album-home">
          <Link href="/albums" className="hm-mini-link">
            ← 全部相册
          </Link>
        </div>
      </div>
      <HarmonySidebar site={site} showProfile />
    </div>
  );
}
