"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

import type { components } from "@/lib/api/schema";
import { formatDate } from "@/lib/format";
import {
  loadReadLater,
  storeReadLater,
  type ReadLaterItem,
} from "@/themes/shared/ReadLaterButton";

type PostCard = components["schemas"]["PostCardPublic"];

export function ReadLaterList() {
  const [items, setItems] = useState<ReadLaterItem[]>([]);
  const [posts, setPosts] = useState<PostCard[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    const frame = window.requestAnimationFrame(() => {
      const stored = loadReadLater();
      setItems(stored);
      if (stored.length === 0) {
        setLoading(false);
        return;
      }
      const slugs = stored.map((item) => item.slug).join(",");
      fetch(`/api/v1/public/posts-by-slugs?slugs=${encodeURIComponent(slugs)}`)
        .then(async (response) => {
          if (!response.ok) throw new Error("failed");
          return (await response.json()) as { items: PostCard[] };
        })
        .then((data) => {
          if (!cancelled) {
            setPosts(data.items);
            setLoading(false);
          }
        })
        .catch(() => {
          if (!cancelled) {
            setError("稍后读加载失败，请稍后重试。");
            setLoading(false);
          }
        });
    });
    const sync = () => {
      const stored = loadReadLater();
      setItems(stored);
      if (stored.length === 0) {
        setPosts([]);
        setLoading(false);
      }
    };
    window.addEventListener("read-later-change", sync);
    return () => {
      cancelled = true;
      window.cancelAnimationFrame(frame);
      window.removeEventListener("read-later-change", sync);
    };
  }, []);

  function remove(slug: string) {
    const next = loadReadLater().filter((item) => item.slug !== slug);
    storeReadLater(next);
    setItems(next);
    setPosts((current) => current.filter((post) => post.slug !== slug));
  }

  const postBySlug = new Map(posts.map((post) => [post.slug, post]));

  return (
    <div className="read-later-page">
      <div className="read-later-header">
        <h1 className="read-later-title">稍后读</h1>
        <p className="read-later-desc">
          保存在当前浏览器中的待读文章{items.length > 0 ? `，共 ${items.length} 篇` : ""}。
        </p>
      </div>
      {loading ? <div className="read-later-empty">加载中…</div> : null}
      {error ? (
        <div className="read-later-empty" role="alert">
          {error}
        </div>
      ) : null}
      {!loading && !error && items.length === 0 ? (
        <div className="read-later-empty">
          还没有稍后读文章。在文章页点击「稍后读」即可添加。
        </div>
      ) : null}
      <div className="read-later-list">
        {items.map((item) => {
          const post = postBySlug.get(item.slug);
          return (
            <article key={item.slug} className="read-later-item">
              <div className="read-later-item__main">
                {post ? (
                  <Link href={`/post/${post.slug}`} className="read-later-item__title">
                    {post.title}
                  </Link>
                ) : (
                  <span className="read-later-item__title">{item.title}</span>
                )}
                {post?.summary ? (
                  <p className="read-later-item__summary">{post.summary}</p>
                ) : null}
                {post?.published_at ? (
                  <span className="read-later-item__meta">
                    {formatDate(post.published_at)} · {post.reading_minutes} 分钟阅读
                  </span>
                ) : null}
              </div>
              <button
                type="button"
                className="read-later-item__remove"
                onClick={() => remove(item.slug)}
                aria-label={`从稍后读移除 ${item.title}`}
              >
                移除
              </button>
            </article>
          );
        })}
      </div>
    </div>
  );
}
