"use client";

/* eslint-disable @next/next/no-img-element */

import { useMemo, useState } from "react";

import type { ShelfItemPublic } from "@/lib/public-api";
import type { ShelfPageProps } from "@/themes/types";

const TABS = [
  { key: "all", label: "全部" },
  { key: "book", label: "书籍" },
  { key: "movie", label: "电影" },
  { key: "series", label: "剧集" },
] as const;

function statusLabel(item: ShelfItemPublic): string {
  if (item.status === "done") {
    if (item.kind === "book") return "读过";
    if (item.kind === "movie") return "看过";
    return "追完";
  }
  if (item.status === "doing") {
    if (item.kind === "book") return "在读";
    return "在看";
  }
  if (item.kind === "book") return "想读";
  return "想看";
}

const KIND_LABEL: Record<string, string> = {
  book: "书籍",
  movie: "电影",
  series: "剧集",
};

export function FlavorShelf({ data }: ShelfPageProps) {
  const [tab, setTab] = useState<(typeof TABS)[number]["key"]>("all");

  const stats = useMemo(() => {
    const counts = { book: 0, movie: 0, series: 0 };
    for (const item of data.items) {
      counts[item.kind] += 1;
    }
    return counts;
  }, [data.items]);

  const filtered =
    tab === "all" ? data.items : data.items.filter((item) => item.kind === tab);

  return (
    <div className="page-container">
      <div className="page-header">
        <h1 className="page-title">书影</h1>
        <p className="page-description">最近读过的书、看过的电影和剧集。</p>
      </div>

      <div className="shelf-stats">
        <div>
          <b>{stats.book}</b>
          <span>书籍</span>
        </div>
        <div>
          <b>{stats.movie}</b>
          <span>电影</span>
        </div>
        <div>
          <b>{stats.series}</b>
          <span>剧集</span>
        </div>
      </div>

      <div className="shelf-tabs" role="tablist" aria-label="书影分类">
        {TABS.map((item) => (
          <button
            key={item.key}
            type="button"
            role="tab"
            aria-selected={tab === item.key}
            onClick={() => setTab(item.key)}
          >
            {item.label}
          </button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <div className="empty-state">这里还没有条目。</div>
      ) : (
        <div className="shelf-list">
          {filtered.map((item) => (
            <article key={item.id} className="shelf-item">
              {item.cover_url ? (
                <img
                  className="shelf-item__cover"
                  src={item.cover_url}
                  alt={item.title}
                  loading="lazy"
                />
              ) : (
                <div
                  className="shelf-item__cover shelf-item__cover--fallback"
                  aria-hidden="true"
                >
                  {item.title.slice(0, 1)}
                </div>
              )}
              <div>
                <h2 className="shelf-item__title">{item.title}</h2>
                <div className="shelf-item__meta">
                  {[
                    KIND_LABEL[item.kind],
                    item.creator,
                    statusLabel(item),
                    item.finished_at,
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                </div>
                {item.review ? (
                  <p className="shelf-item__review">{item.review}</p>
                ) : null}
              </div>
              {item.rating ? (
                <div className="shelf-item__rating">
                  <b>{item.rating}</b> / 10
                </div>
              ) : null}
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
