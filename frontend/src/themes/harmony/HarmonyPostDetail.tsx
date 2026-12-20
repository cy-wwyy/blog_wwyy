/* eslint-disable @next/next/no-img-element */

import Link from "next/link";

import { formatDate } from "@/lib/format";
import type { PostDetailPageProps } from "@/themes/types";
import { ArticleContentArea } from "@/themes/shared/ArticleContentArea";
import { PostLikeButton } from "@/themes/shared/PostLikeButton";
import { PublicComments } from "@/themes/shared/PublicComments";

import { HarmonySidebar } from "./HarmonySidebar";

export function HarmonyPostDetail({ site, post }: PostDetailPageProps) {
  return (
    <div className="hm-layout">
      <div className="hm-main">
        <article>
          <header className="hm-article-hero">
            {post.cover_url ? (
              <img className="hm-article-hero__bg" src={post.cover_url} alt="" />
            ) : null}
            <nav className="hm-article-hero__crumbs" aria-label="面包屑">
              <Link href="/">首页</Link>
              <span>/</span>
              {post.category ? (
                <>
                  <Link href={`/category/${post.category.slug}`}>
                    {post.category.name}
                  </Link>
                  <span>/</span>
                </>
              ) : null}
              <span>正文</span>
            </nav>
            <div className="hm-article-hero__content">
              <h1 className="hm-article-hero__title">{post.title}</h1>
              <div className="hm-article-hero__meta">
                <span>{site.author.display_name}</span>
                <span>{formatDate(post.published_at)}</span>
                <span>{post.views} 阅读</span>
                <span>{post.reading_minutes} 分钟阅读</span>
              </div>
            </div>
          </header>

          <div className="hm-panel">
            <ArticleContentArea post={post} />
            {!post.locked ? (
              <div className="endmark" aria-hidden="true">
                THE END
              </div>
            ) : null}
            <div className="hm-article-footer">
              <div className="hm-article-tags">
                {post.tags.map((tag) => (
                  <Link
                    key={tag.id}
                    href={`/tag/${tag.slug}`}
                    className="hm-tag-chip"
                  >
                    {tag.name}
                  </Link>
                ))}
              </div>
              <PostLikeButton
                slug={post.slug}
                initialLiked={post.liked}
                initialCount={post.like_count}
              />
            </div>
          </div>
        </article>

        {post.related.length > 0 ? (
          <section className="hm-panel hm-mt">
            <h2 className="hm-related-title">推荐阅读</h2>
            <div className="hm-related-grid">
              {post.related.map((item) => (
                <Link
                  key={item.id}
                  href={`/post/${item.slug}`}
                  className="hm-mini-card"
                >
                  {item.cover_url ? (
                    <div className="hm-mini-card__img">
                      <img src={item.cover_url} alt={item.title} loading="lazy" />
                    </div>
                  ) : null}
                  <div className="hm-mini-card__body">
                    <div className="hm-mini-card__title">{item.title}</div>
                    <div className="hm-mini-card__meta">
                      {formatDate(item.published_at)}
                    </div>
                  </div>
                </Link>
              ))}
            </div>
          </section>
        ) : null}

        {post.prev || post.next ? (
          <nav className="hm-post-nav hm-mt" aria-label="上一篇与下一篇">
            {post.prev ? (
              <Link
                href={`/post/${post.prev.slug}`}
                className="hm-post-nav-card"
              >
                <span className="hm-post-nav-label">← 上一篇</span>
                <span className="hm-post-nav-title">{post.prev.title}</span>
              </Link>
            ) : (
              <div className="hm-post-nav-card">
                <span className="hm-post-nav-label">← 上一篇</span>
                <span className="hm-post-nav-title">已经是最早的一篇</span>
              </div>
            )}
            {post.next ? (
              <Link
                href={`/post/${post.next.slug}`}
                className="hm-post-nav-card hm-post-nav-card--next"
              >
                <span className="hm-post-nav-label">下一篇 →</span>
                <span className="hm-post-nav-title">{post.next.title}</span>
              </Link>
            ) : (
              <div className="hm-post-nav-card hm-post-nav-card--next">
                <span className="hm-post-nav-label">下一篇 →</span>
                <span className="hm-post-nav-title">已经是最新的一篇</span>
              </div>
            )}
          </nav>
        ) : null}

        {!post.locked ? <PublicComments postSlug={post.slug} /> : null}
      </div>
      <HarmonySidebar site={site} showProfile />
    </div>
  );
}
