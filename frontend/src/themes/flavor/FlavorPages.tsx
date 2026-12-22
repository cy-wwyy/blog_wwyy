/* eslint-disable @next/next/no-img-element */

import Link from "next/link";

import { dateDay, dateParts, formatDate, formatDateTime } from "@/lib/format";
import type { CategoryWithCount } from "@/lib/public-api";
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
  TagPageProps,
  TagsPageProps,
} from "@/themes/types";

import { FlavorPostCard } from "./FlavorPostCard";

export function FlavorPostList({ data }: PostListPageProps) {
  return (
    <div className="page-container">
      <div className="page-header">
        <h1 className="page-title">文章</h1>
        <p className="page-description">按时间倒序的全部文章，共 {data.total} 篇。</p>
      </div>
      <div className="post-list">
        {data.items.map((post) => (
          <FlavorPostCard key={post.id} post={post} />
        ))}
      </div>
      {data.items.length === 0 ? (
        <div className="empty-state">还没有发布文章。</div>
      ) : null}
      <Pagination
        page={data.page}
        pages={data.pages}
        hrefFor={(page) => (page <= 1 ? "/post" : `/post?page=${page}`)}
      />
    </div>
  );
}

export function FlavorArchives({ data }: ArchivesPageProps) {
  return (
    <div className="page-container">
      <div className="page-header">
        <h1 className="page-title">归档</h1>
        <p className="page-description">按年、按月翻阅写过的一切。</p>
      </div>
      {data.length === 0 ? <div className="empty-state">还没有文章。</div> : null}
      {data.map((year) => (
        <section key={year.year} aria-label={`${year.year} 年`}>
          <h2 className="archive-year">
            {year.year}
            <small>{year.count} 篇</small>
          </h2>
          {year.months.map((month) => (
            <div key={month.month} className="tl-month">
              <div className="tl-month__label">
                {String(month.month).padStart(2, "0")} 月
                <small>{month.posts.length} 篇</small>
              </div>
              <div className="tl-items">
                {month.posts.map((post) => {
                  const day = dateDay(post.published_at);
                  return (
                    <Link
                      key={post.id}
                      href={`/post/${post.slug}`}
                      className="archive-item"
                    >
                      <span className="archive-item__date">{day}</span>
                      <span className="archive-item__title">{post.title}</span>
                      {post.is_pinned ? (
                        <span className="badge archive-item__badge">置顶</span>
                      ) : null}
                    </Link>
                  );
                })}
              </div>
            </div>
          ))}
        </section>
      ))}
    </div>
  );
}

function sortCategories(data: CategoryWithCount[]): CategoryWithCount[] {
  const map = new Map<string, CategoryWithCount & { children: string[] }>();
  for (const item of data) {
    map.set(item.id, { ...item, children: [] });
  }
  const roots: string[] = [];
  for (const item of data) {
    if (item.parent_id && map.has(item.parent_id)) {
      map.get(item.parent_id)?.children.push(item.id);
    } else {
      roots.push(item.id);
    }
  }
  const sortFn = (a: string, b: string) => {
    const left = map.get(a);
    const right = map.get(b);
    if (!left || !right) return 0;
    return left.sort_order - right.sort_order || left.name.localeCompare(right.name);
  };
  roots.sort(sortFn);
  const ordered: CategoryWithCount[] = [];
  const visit = (id: string) => {
    const node = map.get(id);
    if (!node) return;
    ordered.push(node);
    node.children.sort(sortFn).forEach(visit);
  };
  roots.forEach(visit);
  return ordered;
}

export function FlavorCategories({ data }: CategoriesPageProps) {
  const ordered = sortCategories(data);
  return (
    <div className="page-container">
      <div className="page-header">
        <h1 className="page-title">分类</h1>
        <p className="page-description">{data.length} 个分类，每类附最近三篇。</p>
      </div>
      <div className="cat-index">
        {ordered.map((category, index) => (
          <article key={category.id} className="cat-row">
            <div className="cat-row__media" aria-hidden="true">
              <div className="cat-row__fallback">{category.name.slice(0, 1)}</div>
            </div>
            <div className="cat-row__body">
              <span className="cat-row__no">{String(index + 1).padStart(2, "0")}</span>
              <Link
                href={`/category/${category.slug}`}
                className="cat-row__name"
              >
                {category.name}
              </Link>
              {category.description ? (
                <p className="cat-row__desc">{category.description}</p>
              ) : null}
              {category.latest_posts.length > 0 ? (
                <ul className="cat-row__latest">
                  {category.latest_posts.map((post) => (
                    <li key={post.id}>
                      <Link href={`/post/${post.slug}`}>{post.title}</Link>
                    </li>
                  ))}
                </ul>
              ) : null}
            </div>
            <div className="cat-row__count">
              <b>{category.post_count}</b>
              <span>篇</span>
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}

export function FlavorCategoryPage({ data }: CategoryPageProps) {
  const { category, posts } = data;
  return (
    <div className="page-container">
      <div className="page-header">
        <h1 className="page-title">{category.name}</h1>
        {category.description ? (
          <p className="page-description">{category.description}</p>
        ) : null}
        <p className="page-subtitle">共 {posts.total} 篇文章</p>
      </div>
      <div className="post-list">
        {posts.items.map((post) => (
          <FlavorPostCard key={post.id} post={post} />
        ))}
      </div>
      {posts.items.length === 0 ? (
        <div className="empty-state">这个分类下还没有文章。</div>
      ) : null}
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
  );
}

export function FlavorTags({ data }: TagsPageProps) {
  const top = data.slice(0, 3);
  return (
    <div className="page-container">
      <div className="page-header">
        <h1 className="page-title">标签</h1>
        <p className="page-description">{data.length} 个标签，常写的排在前面。</p>
      </div>
      {top.length > 0 ? (
        <div className="tag-top">
          {top.map((tag) => (
            <Link key={tag.id} href={`/tag/${tag.slug}`}>
              <b>{tag.post_count}</b>
              <span>{tag.name}</span>
            </Link>
          ))}
        </div>
      ) : null}
      <div className="tag-index__label">全部标签</div>
      <div className="tag-index">
        {data.map((tag) => (
          <Link key={tag.id} href={`/tag/${tag.slug}`}>
            <span>{tag.name}</span>
            <i>{tag.post_count}</i>
          </Link>
        ))}
      </div>
    </div>
  );
}

export function FlavorTagPage({ data }: TagPageProps) {
  const { tag, posts } = data;
  return (
    <div className="page-container">
      <div className="page-header">
        <h1 className="page-title">
          <span className="page-title__hash">#</span>
          {tag.name}
        </h1>
        <p className="page-subtitle">共 {posts.total} 篇文章</p>
      </div>
      <div className="post-list">
        {posts.items.map((post) => (
          <FlavorPostCard key={post.id} post={post} />
        ))}
      </div>
      {posts.items.length === 0 ? (
        <div className="empty-state">这个标签下还没有文章。</div>
      ) : null}
      <Pagination
        page={posts.page}
        pages={posts.pages}
        hrefFor={(page) =>
          page <= 1 ? `/tag/${tag.slug}` : `/tag/${tag.slug}?page=${page}`
        }
      />
    </div>
  );
}

export function FlavorAbout({ page }: AboutPageProps) {
  return (
    <div className="page-container">
      <div className="page-header">
        <h1 className="page-title">{page.title}</h1>
      </div>
      <div
        className="article-content"
        dangerouslySetInnerHTML={{ __html: page.content_html }}
      />
      <ArticleEnhancer />
    </div>
  );
}

export function FlavorPageView({ page }: PageViewProps) {
  return (
    <div className="page-container">
      <div className="page-header">
        <h1 className="page-title">{page.title}</h1>
      </div>
      <div
        className="article-content"
        dangerouslySetInnerHTML={{ __html: page.content_html }}
      />
      <ArticleEnhancer />
    </div>
  );
}

export function FlavorMemos({ data }: MemosPageProps) {
  const groups = new Map<string, typeof data.items>();
  for (const memo of data.items) {
    const parts = dateParts(memo.created_at);
    const key = `${parts.year}-${parts.month}-${parts.day}`;
    const list = groups.get(key) ?? [];
    list.push(memo);
    groups.set(key, list);
  }
  return (
    <div className="page-container">
      <div className="page-header">
        <h1 className="page-title">闪念</h1>
        <p className="page-description">一些随手的记录与想法。</p>
      </div>
      {data.items.length === 0 ? <div className="empty-state">还没有闪念。</div> : null}
      {Array.from(groups.entries()).map(([key, memos]) => {
        const parts = dateParts(memos[0].created_at);
        return (
          <section key={key} className="memo-day">
            <div className="memo-day__date">
              <b>{parts.day}</b>
              <span>
                {parts.year}.{parts.month}
              </span>
            </div>
            <div className="memo-day__notes">
              {memos.map((memo) => (
                <article key={memo.id} className="memo-item">
                  <div
                    className="memo-item__content"
                    dangerouslySetInnerHTML={{ __html: memo.content_html }}
                  />
                  <div className="memo-item__time">{formatDateTime(memo.created_at)}</div>
                </article>
              ))}
            </div>
          </section>
        );
      })}
      <Pagination
        page={data.page}
        pages={data.pages}
        hrefFor={(page) => (page <= 1 ? "/memos" : `/memos?page=${page}`)}
      />
    </div>
  );
}

export function FlavorLinks({ data }: LinksPageProps) {
  return (
    <div className="page-container">
      <div className="page-header">
        <h1 className="page-title">友链</h1>
        <p className="page-description">一些值得常去看看的朋友。</p>
      </div>
      <div className="links-grid">
        {data.items.map((link) => (
          <a
            key={link.id}
            href={link.url}
            target="_blank"
            rel="noopener noreferrer"
            className="link-card"
          >
            <div className="link-card__top">
              {link.avatar_url ? (
                <span className="link-card__avatar-wrap">
                  <img src={link.avatar_url} alt={link.name} loading="lazy" />
                </span>
              ) : (
                <span className="link-card__avatar-text">
                  {link.name.slice(0, 1)}
                </span>
              )}
              <span className="link-card__name">{link.name}</span>
            </div>
            {link.description ? (
              <span className="link-card__desc">{link.description}</span>
            ) : null}
            <svg
              className="link-card__arrow"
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
          </a>
        ))}
      </div>
      {data.items.length === 0 ? <div className="empty-state">还没有友链。</div> : null}
    </div>
  );
}

export function FlavorSearch({ query, data, tags = [] }: SearchPageProps) {
  return (
    <div className="page-container">
      <div className="page-header">
        <h1 className="page-title">搜索</h1>
        <p className="page-description">按标题、摘要与正文搜索文章。</p>
      </div>
      <form className="search-page-form" action="/search" method="get">
        <input
          className="search-page-input"
          type="search"
          name="q"
          defaultValue={query}
          placeholder="输入关键词…"
          autoComplete="off"
        />
        <button type="submit" className="btn btn--secondary">
          搜索
        </button>
      </form>
      {query ? (
        <>
          <div className="search-page-count">
            {data.total > 0
              ? `找到 ${data.total} 篇与「${query}」相关的文章`
              : `没有找到与「${query}」相关的文章`}
          </div>
          <div className="search-result-list">
            {data.items.map((item) => (
              <Link
                key={item.id}
                href={`/post/${item.slug}`}
                className="search-result-item"
              >
                <div className="search-result-item__title">
                  <Highlight text={item.title} query={query} />
                </div>
                {item.summary ? (
                  <div className="search-result-item__excerpt">
                    <Highlight text={item.summary} query={query} />
                  </div>
                ) : null}
                <div className="search-result-item__meta">
                  <span className="search-result-item__tags">
                    {item.tags.slice(0, 3).map((tag) => (
                      <span key={tag.id} className="search-result-item__tag">
                        {tag.name}
                      </span>
                    ))}
                  </span>
                  <span className="search-result-item__date">
                    {formatDate(item.published_at)}
                  </span>
                </div>
                <span className="search-arrow" aria-hidden="true">
                  →
                </span>
              </Link>
            ))}
          </div>
        </>
      ) : (
        <div className="search-suggest">
          <p className="search-suggest__text">输入关键词开始搜索，或者看看这些热门标签：</p>
          <div className="search-suggest__tags">
            {tags.slice(0, 12).map((tag) => (
              <Link key={tag.id} href={`/search?q=${encodeURIComponent(tag.name)}`} className="tag-pill">
                #{tag.name}
              </Link>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

export function FlavorGuestbook({ site }: GuestbookPageProps) {
  return (
    <div className="page-container">
      <div className="page-header">
        <h1 className="page-title">留言板</h1>
        <p className="page-description">路过的话，留个名字和想说的话吧。</p>
      </div>
      <PublicGuestbook commentsEnabled={site.site.comments_enabled} />
    </div>
  );
}

export function FlavorFootprints({ data }: FootprintsPageProps) {
  const journeyCount = data.journeys.length;
  const placeCount = data.places.length;
  return (
    <div className="page-container">
      <div className="page-header">
        <h1 className="page-title">足迹</h1>
        <p className="page-description">
          拖动 3D 地球，看看走过的行程和去过的地方。
          {journeyCount + placeCount > 0
            ? ` 共 ${journeyCount} 段行程、${placeCount} 个独立地点。`
            : ""}
        </p>
      </div>
      <FootprintOverviewContent data={data} />
    </div>
  );
}

export function FlavorFootprintJourney({ data }: FootprintJourneyPageProps) {
  return (
    <div className="page-container">
      <div className="page-header">
        <h1 className="page-title">{data.title}</h1>
        {data.description ? (
          <p className="page-description">{data.description}</p>
        ) : null}
        <p className="page-subtitle">
          {journeyDateRange(data.started_on, data.ended_on)} · {data.point_count}{" "}
          个点位
        </p>
      </div>
      <FootprintJourneyContent data={data} />
    </div>
  );
}

export function FlavorAlbums({ data }: AlbumsPageProps) {
  return (
    <div className="page-container">
      <div className="page-header">
        <h1 className="page-title">相册</h1>
        <p className="page-description">
          收集日常生活的照片与瞬间，共 {data.length} 个相册。
        </p>
      </div>
      {data.length === 0 ? (
        <div className="empty-state">还没有相册。</div>
      ) : (
        <div className="album-grid">
          {data.map((album) => (
            <Link key={album.id} href={`/albums/${album.slug}`} className="album-card">
              <div className="album-card__cover">
                {album.cover_url ? (
                  <img
                    src={album.cover_thumbnail_url ?? album.cover_url}
                    alt={album.title}
                    loading="lazy"
                  />
                ) : (
                  <span className="album-card__fallback">{album.title.slice(0, 1)}</span>
                )}
                <span className="album-card__count">{album.photo_count} 张</span>
              </div>
              <div className="album-card__body">
                <h2 className="album-card__title">{album.title}</h2>
                {album.description ? (
                  <p className="album-card__desc">{album.description}</p>
                ) : null}
                <span className="album-card__date">{formatDate(album.created_at)}</span>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}

export function FlavorAlbumDetail({ data }: AlbumDetailPageProps) {
  return (
    <div className="page-container">
      <div className="page-header">
        <h1 className="page-title">{data.title}</h1>
        {data.description ? <p className="page-description">{data.description}</p> : null}
        <p className="page-subtitle">
          共 {data.photo_count} 张照片 · {formatDate(data.created_at)}
        </p>
      </div>
      {data.photo_count === 0 ? (
        <div className="empty-state">这个相册里还没有照片。</div>
      ) : (
        <AlbumGallery
          key={data.slug}
          photos={data.photos}
          total={data.photo_count}
          slug={data.slug}
          title={data.title}
        />
      )}
      <div className="album-page__home">
        <Link href="/albums">← 全部相册</Link>
      </div>
    </div>
  );
}
