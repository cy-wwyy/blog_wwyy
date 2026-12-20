/* eslint-disable @next/next/no-img-element */

import Link from "next/link";

import type { PostCardPublic } from "@/lib/public-api";
import { formatDate } from "@/lib/format";

export function FlavorPostCard({ post }: { post: PostCardPublic }) {
  return (
    <article className="post-card post-card--list">
      <div className="post-card__body">
        <Link href={`/post/${post.slug}`} className="post-card__title-link">
          <h3 className="post-card__title">{post.title}</h3>
        </Link>
        {post.summary ? (
          <Link href={`/post/${post.slug}`} className="post-card__excerpt">
            {post.summary}
          </Link>
        ) : null}
        <div className="post-card__meta meta-text">
          {post.is_pinned ? <span className="badge badge--top">置顶</span> : null}
          {post.series ? (
            <Link href={`/series/${post.series.slug}`} className="badge">
              系列 · {post.series.name}
            </Link>
          ) : null}
          <time dateTime={post.published_at ?? undefined}>
            {formatDate(post.published_at)}
          </time>
          <span className="post-card__views">{post.views} 阅读</span>
        </div>
      </div>
      {post.cover_url ? (
        <Link
          href={`/post/${post.slug}`}
          className="post-card__thumb-link"
          aria-label={post.title}
        >
          <img
            className="post-card__thumb"
            src={post.cover_url}
            alt={post.title}
            loading="lazy"
          />
        </Link>
      ) : null}
    </article>
  );
}

export function FlavorCompactCard({ post }: { post: PostCardPublic }) {
  return (
    <article className="post-card post-card--compact">
      <Link href={`/post/${post.slug}`} className="post-card__inner">
        <div className="post-card__body">
          <h3 className="post-card__title">{post.title}</h3>
          <div className="post-card__meta meta-text">
            <time dateTime={post.published_at ?? undefined}>
              {formatDate(post.published_at)}
            </time>
            <span className="post-card__views">{post.views} 阅读</span>
          </div>
        </div>
        {post.cover_url ? (
          <img
            className="post-card__thumb-square"
            src={post.cover_url}
            alt={post.title}
            loading="lazy"
          />
        ) : null}
      </Link>
    </article>
  );
}
