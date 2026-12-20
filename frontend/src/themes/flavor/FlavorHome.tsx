/* eslint-disable @next/next/no-img-element */

import Link from "next/link";

import type { HomePageProps } from "@/themes/types";

import { FlavorCompactCard, FlavorPostCard } from "./FlavorPostCard";
import { FlavorPopular } from "./FlavorPopular";

export function FlavorHome({ site, data }: HomePageProps) {
  const hero = data.hero;
  const heroImage = site.site.hero_image_url || hero?.cover_url || null;
  const topTags = data.tags.slice(0, 12);

  return (
    <>
      {hero ? (
        <section className="hero-section">
          <div className="hero-media">
            {heroImage ? (
              <img
                className="hero-image"
                src={heroImage}
                alt={hero.title}
                fetchPriority="high"
              />
            ) : null}
          </div>
          <div className="hero-overlay" />
          <div className="hero-content">
            <h2 className="hero-title">{hero.title}</h2>
            {hero.summary ? <p className="hero-subtitle">{hero.summary}</p> : null}
            <Link href={`/post/${hero.slug}`} className="hero-cta">
              <span className="hero-cta__text meta-text">阅读全文</span>
              <span className="hero-cta__icon">
                <svg
                  viewBox="0 0 16 16"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <path d="M2.5 8h10M8.5 3.5 13 8l-4.5 4.5" />
                </svg>
              </span>
            </Link>
          </div>
        </section>
      ) : null}

      <div className="container">
        {data.popular.length > 0 ? (
          <section className="section-popular">
            <div className="section-header">
              <h2 className="section-title">热门文章</h2>
              <Link href="/post" className="section-more meta-text">
                查看全部 →
              </Link>
            </div>
            <FlavorPopular posts={data.popular} />
            <div className="hot-grid">
              {data.popular.map((post) => (
                <FlavorCompactCard key={post.id} post={post} />
              ))}
            </div>
          </section>
        ) : null}

        <div className="content-grid">
          <div className="main-content">
            <section className="section-latest">
              <div className="section-header">
                <h2 className="section-title">最新文章</h2>
              </div>
              <div className="post-list">
                {data.latest.map((post) => (
                  <FlavorPostCard key={post.id} post={post} />
                ))}
              </div>
              {data.latest.length > 0 ? (
                <div className="view-more">
                  <Link href="/post" className="btn btn--secondary">
                    查看更多文章 →
                  </Link>
                </div>
              ) : null}
            </section>
          </div>

          <aside className="sidebar">
            <div className="sidebar__section sidebar__about">
              {site.site.avatar_url ? (
                <img
                  className="sidebar__avatar"
                  src={site.site.avatar_url}
                  alt={site.author.display_name}
                />
              ) : null}
              <h3 className="sidebar__title">{site.author.display_name}</h3>
              <p className="sidebar__desc">
                {site.site.subtitle || site.author.bio || ""}
              </p>
            </div>
            <div className="sidebar__section">
              <div className="sidebar__section-title">标签</div>
              <div className="sidebar__tags">
                {topTags.map((tag) => (
                  <Link
                    key={tag.id}
                    href={`/tag/${tag.slug}`}
                    className="tag-pill"
                  >
                    {tag.name}
                  </Link>
                ))}
              </div>
              <Link href="/tags" className="sidebar__all">
                全部 {data.tags.length} 个标签 →
              </Link>
            </div>
          </aside>
        </div>
      </div>
    </>
  );
}
