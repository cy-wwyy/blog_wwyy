"use client";

/* eslint-disable @next/next/no-img-element */

import Link from "next/link";
import { useEffect, useState } from "react";

import { formatDate } from "@/lib/format";
import type { PostCardPublic } from "@/lib/public-api";

const AUTOPLAY_MS = 6000;

export function FlavorPopular({ posts }: { posts: PostCardPublic[] }) {
  const [active, setActive] = useState(0);
  const [running, setRunning] = useState(true);

  useEffect(() => {
    if (!running || posts.length < 2) return;
    const timer = window.setTimeout(() => {
      setActive((index) => (index + 1) % posts.length);
    }, AUTOPLAY_MS);
    return () => window.clearTimeout(timer);
  }, [active, running, posts.length]);

  if (posts.length === 0) return null;

  return (
    <div
      className="spot"
      onMouseEnter={() => setRunning(false)}
      onMouseLeave={() => setRunning(true)}
    >
      <div className="spot__stage">
        {posts.map((post, index) => (
          <Link
            key={post.id}
            href={`/post/${post.slug}`}
            className={`spot__slide${index === active ? " is-on" : ""}`}
            tabIndex={index === active ? 0 : -1}
            aria-hidden={index === active ? undefined : true}
          >
            {post.cover_url ? <img src={post.cover_url} alt="" /> : null}
          </Link>
        ))}
        <span className="spot__count" aria-hidden="true">
          <b>{String(active + 1).padStart(2, "0")}</b> /{" "}
          {String(posts.length).padStart(2, "0")}
        </span>
      </div>
      <ol className="spot__list">
        {posts.map((post, index) => (
          <li key={post.id}>
            <Link
              href={`/post/${post.slug}`}
              className={`spot__item${index === active ? " is-on" : ""}${
                index === active && running ? " is-run" : ""
              }`}
              style={{ "--spot-dur": `${AUTOPLAY_MS}ms` } as React.CSSProperties}
              onMouseEnter={() => setActive(index)}
              onFocus={() => setActive(index)}
            >
              <i className="spot__bar" aria-hidden="true" />
              <span className="spot__num">{String(index + 1).padStart(2, "0")}</span>
              <span className="spot__body">
                <span className="spot__title">{post.title}</span>
                <span className="spot__meta meta-text">
                  <time dateTime={post.published_at ?? undefined}>
                    {formatDate(post.published_at)}
                  </time>
                  <span className="post-card__views">{post.views} 阅读</span>
                </span>
              </span>
            </Link>
          </li>
        ))}
      </ol>
    </div>
  );
}
