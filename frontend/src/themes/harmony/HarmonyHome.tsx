import Link from "next/link";

import type { HomePageProps } from "@/themes/types";

import { HarmonyHero } from "./HarmonyHero";
import { HarmonyPostCard } from "./HarmonyPostCard";
import { HarmonySidebar } from "./HarmonySidebar";

export function HarmonyHome({ site, data }: HomePageProps) {
  const slides = [data.hero, ...data.popular]
    .filter((post): post is NonNullable<typeof post> => post !== null)
    .filter(
      (post, index, list) => list.findIndex((item) => item.id === post.id) === index
    )
    .slice(0, 4);

  return (
    <div className="hm-layout">
      <div className="hm-main">
        <HarmonyHero slides={slides} />
        {data.latest.length > 0 ? (
          <div className="hm-post-grid">
            {data.latest.map((post) => (
              <HarmonyPostCard key={post.id} post={post} />
            ))}
          </div>
        ) : (
          <div className="hm-panel empty-state">还没有发布文章。</div>
        )}
        {data.latest_total > data.latest.length ? (
          <div style={{ textAlign: "center", marginTop: 18 }}>
            <Link href="/post" className="btn btn--primary">
              查看更多文章 →
            </Link>
          </div>
        ) : null}
      </div>
      <HarmonySidebar site={site} home={data} />
    </div>
  );
}
