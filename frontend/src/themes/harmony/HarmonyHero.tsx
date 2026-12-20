"use client";

/* eslint-disable @next/next/no-img-element */

import Link from "next/link";
import { useEffect, useState } from "react";

import type { PostCardPublic } from "@/lib/public-api";

const AUTOPLAY_MS = 5000;

export function HarmonyHero({ slides }: { slides: PostCardPublic[] }) {
  const [active, setActive] = useState(0);

  useEffect(() => {
    if (slides.length < 2) return;
    const timer = window.setTimeout(() => {
      setActive((index) => (index + 1) % slides.length);
    }, AUTOPLAY_MS);
    return () => window.clearTimeout(timer);
  }, [active, slides.length]);

  if (slides.length === 0) return null;

  return (
    <div className="hm-hero">
      {slides.map((post, index) => {
        const isActive = index === active;
        return (
          <Link
            key={post.id}
            href={`/post/${post.slug}`}
            className={`hm-hero__slide${isActive ? " is-on" : ""}`}
            tabIndex={isActive ? 0 : -1}
            aria-hidden={isActive ? undefined : true}
          >
            {post.cover_url ? (
              <img src={post.cover_url} alt={post.title} loading={index === 0 ? "eager" : "lazy"} />
            ) : (
              <span className="hm-card__cover-fallback" style={{ height: "100%" }}>
                {post.title.slice(0, 1)}
              </span>
            )}
            <span className="hm-hero__overlay" />
            <span className="hm-hero__badge">{post.is_pinned ? "置顶" : "精选"}</span>
            <span className="hm-hero__caption">
              <span className="hm-hero__title">{post.title}</span>
              {post.summary ? (
                <span className="hm-hero__subtitle">{post.summary}</span>
              ) : null}
            </span>
          </Link>
        );
      })}
      {slides.length > 1 ? (
        <div className="hm-hero__dots">
          {slides.map((post, index) => (
            <button
              key={post.id}
              type="button"
              className={`hm-hero__dot${index === active ? " is-on" : ""}`}
              onClick={() => setActive(index)}
              aria-label={`查看第 ${index + 1} 张`}
            />
          ))}
        </div>
      ) : null}
    </div>
  );
}
