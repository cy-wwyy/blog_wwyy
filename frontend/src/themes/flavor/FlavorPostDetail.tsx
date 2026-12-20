/* eslint-disable @next/next/no-img-element */

import Link from "next/link";

import { formatDate, formatLongDate } from "@/lib/format";
import type { PostDetailPageProps } from "@/themes/types";
import { ArticleContentArea } from "@/themes/shared/ArticleContentArea";
import { ArticleToc } from "@/themes/shared/ArticleToc";
import { PostLikeButton } from "@/themes/shared/PostLikeButton";
import { PostViews } from "@/themes/shared/PostViews";
import { PublicComments } from "@/themes/shared/PublicComments";
import { ReadingProgress } from "@/themes/shared/ReadingProgress";
import { SeriesNav } from "@/themes/shared/SeriesNav";
import { ShareBar } from "@/themes/shared/ShareBar";

export function FlavorPostDetail({
  site,
  post,
  preview = false,
}: PostDetailPageProps) {
  const updated = formatDate(post.updated_at);
  const showUpdated = Boolean(updated && updated !== formatDate(post.published_at));
  return (
    <>
      {!post.locked ? <ReadingProgress /> : null}
      <article className="article-container">
        <header className="article-header">
          <h1 className="article-title">{post.title}</h1>
          <div className="article-meta">
            {post.series ? (
              <>
                <Link href={`/series/${post.series.slug}`}>{post.series.name}</Link>
                <span>·</span>
              </>
            ) : post.category ? (
              <>
                <Link href={`/category/${post.category.slug}`}>
                  {post.category.name}
                </Link>
                <span>·</span>
              </>
            ) : null}
            <time dateTime={post.published_at ?? undefined}>
              {formatLongDate(post.published_at)}
            </time>
            <span>·</span>
            <span>{post.reading_minutes} 分钟阅读</span>
            <span>·</span>
            <PostViews
              slug={post.slug}
              initialViews={post.views}
              suffix="次阅读"
              track={!post.locked && !preview}
            />
            {showUpdated ? (
              <>
                <span>·</span>
                <span>更新于 {updated}</span>
              </>
            ) : null}
          </div>
        </header>

        {post.cover_url ? (
          <div className="article-feature">
            <img src={post.cover_url} alt={post.title} fetchPriority="high" />
          </div>
        ) : null}

        {!post.locked && post.series && post.series_posts.length > 0 ? (
          <SeriesNav
            series={post.series}
            posts={post.series_posts}
            currentSlug={post.slug}
          />
        ) : null}
        <ArticleToc items={post.toc} />

        <ArticleContentArea post={post} />

        {!post.locked ? (
          <div className="endmark" aria-hidden="true">
            THE END
          </div>
        ) : null}

        <div className="article-footer">
          <div className="article-header__tags">
            {post.tags.map((tag) => (
              <Link key={tag.id} href={`/tag/${tag.slug}`} className="tag-pill">
                {tag.name}
              </Link>
            ))}
          </div>
          {!preview ? (
            <PostLikeButton
              slug={post.slug}
              initialLiked={post.liked}
              initialCount={post.like_count}
            />
          ) : null}
        </div>
        {!post.locked && !preview ? <ShareBar title={post.title} /> : null}

      {post.related.length > 0 ? (
        <section className="related-posts" aria-labelledby="related-posts-title">
          <h2 id="related-posts-title" className="related-posts__title">
            推荐阅读
          </h2>
          <div className="related-posts__grid">
            {post.related.map((item) => (
              <Link
                key={item.id}
                href={`/post/${item.slug}`}
                className="related-card"
              >
                {item.cover_url ? (
                  <div className="related-card__img">
                    <img src={item.cover_url} alt={item.title} loading="lazy" />
                  </div>
                ) : null}
                <div className="related-card__body">
                  <span className="related-card__title">{item.title}</span>
                  {item.summary ? (
                    <span className="related-card__desc">{item.summary}</span>
                  ) : null}
                  <span className="related-card__meta meta-text">
                    {formatDate(item.published_at)}
                  </span>
                </div>
              </Link>
            ))}
          </div>
        </section>
      ) : null}

      {post.prev || post.next ? (
        <nav className="post-nav" aria-label="上一篇与下一篇">
          {post.prev ? (
            <Link
              href={`/post/${post.prev.slug}`}
              className="post-nav-card post-nav-card--prev"
            >
              <div className="post-nav-card__body">
                <span className="post-nav-card__label meta-text">上一篇</span>
                <span className="post-nav-card__title">{post.prev.title}</span>
              </div>
            </Link>
          ) : (
            <div className="post-nav-card post-nav-card--prev">
              <div className="post-nav-card__body">
                <span className="post-nav-card__label meta-text">上一篇</span>
                <span className="post-nav-card__empty-text">已经是最早的一篇</span>
              </div>
            </div>
          )}
          {post.next ? (
            <Link
              href={`/post/${post.next.slug}`}
              className="post-nav-card post-nav-card--next"
            >
              <div className="post-nav-card__body">
                <span className="post-nav-card__label meta-text">下一篇</span>
                <span className="post-nav-card__title">{post.next.title}</span>
              </div>
            </Link>
          ) : (
            <div className="post-nav-card post-nav-card--next">
              <div className="post-nav-card__body">
                <span className="post-nav-card__label meta-text">下一篇</span>
                <span className="post-nav-card__empty-text">已经是最新的一篇</span>
              </div>
            </div>
          )}
        </nav>
      ) : null}

        {!post.locked && !preview ? (
          <PublicComments
            postSlug={post.slug}
            commentsEnabled={site.site.comments_enabled}
          />
        ) : null}
      </article>
    </>
  );
}
