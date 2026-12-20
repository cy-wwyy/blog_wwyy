import Link from "next/link";

import type { PostBrief, SeriesPublic } from "@/lib/public-api";

export function SeriesNav({
  series,
  posts,
  currentSlug,
}: {
  series: SeriesPublic;
  posts: PostBrief[];
  currentSlug: string;
}) {
  if (posts.length === 0) return null;
  const index = posts.findIndex((item) => item.slug === currentSlug);
  return (
    <nav className="series-nav" aria-label={`系列：${series.name}`}>
      <div className="series-nav__head">
        <Link href={`/series/${series.slug}`} className="series-nav__title">
          系列 · {series.name}
        </Link>
        <span className="series-nav__progress">
          第 {index >= 0 ? index + 1 : "?"} / {posts.length} 篇
        </span>
      </div>
      <ol className="series-nav__list">
        {posts.map((item, itemIndex) => (
          <li
            key={item.id}
            className={item.slug === currentSlug ? "is-current" : undefined}
          >
            {item.slug === currentSlug ? (
              <span aria-current="page">
                {itemIndex + 1}. {item.title}
              </span>
            ) : (
              <Link href={`/post/${item.slug}`}>
                {itemIndex + 1}. {item.title}
              </Link>
            )}
          </li>
        ))}
      </ol>
    </nav>
  );
}
