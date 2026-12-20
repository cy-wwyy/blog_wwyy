/* eslint-disable @next/next/no-img-element */

import Link from "next/link";

import { formatMonthDay } from "@/lib/format";
import type { PostCardPublic } from "@/lib/public-api";

export function HarmonyPostCard({ post }: { post: PostCardPublic }) {
  return (
    <article className="hm-card">
      <Link
        href={`/post/${post.slug}`}
        className="hm-card__cover"
        aria-label={post.title}
      >
        {post.cover_url ? (
          <img src={post.cover_url} alt={post.title} loading="lazy" />
        ) : (
          <span className="hm-card__cover-fallback" aria-hidden="true">
            {post.title.slice(0, 1)}
          </span>
        )}
        {post.is_pinned ? <span className="hm-card__pin">置顶</span> : null}
      </Link>
      <div className="hm-card__info">
        <Link href={`/post/${post.slug}`}>
          <h3 className="hm-card__title">{post.title}</h3>
        </Link>
        {post.summary ? <p className="hm-card__desc">{post.summary}</p> : null}
        <div className="hm-card__meta">
          {post.series ? (
            <Link href={`/series/${post.series.slug}`} className="hm-card__cat">
              {post.series.name}
            </Link>
          ) : (
            <span className="hm-card__cat">{post.category?.name ?? "随笔"}</span>
          )}
          <time className="hm-card__date" dateTime={post.published_at ?? undefined}>
            {formatMonthDay(post.published_at)}
          </time>
        </div>
      </div>
    </article>
  );
}
