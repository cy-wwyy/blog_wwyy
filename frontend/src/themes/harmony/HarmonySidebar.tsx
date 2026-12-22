/* eslint-disable @next/next/no-img-element */

import Link from "next/link";

import { formatCount, relativeTime, runningDays } from "@/lib/format";
import {
  getHome,
  getRandomPost,
  type HomeResponse,
  type SiteConfigPublic,
} from "@/lib/public-api";

import { HarmonyQuoteWidget } from "./HarmonyQuoteWidget";

const AVATAR_COLORS = [
  "#e0504f",
  "#3b82f6",
  "#f59e0b",
  "#10b981",
  "#8b5cf6",
  "#ec4899",
  "#0891b2",
];

function avatarColor(name: string): string {
  let hash = 0;
  for (let i = 0; i < name.length; i += 1) {
    hash = (hash * 31 + name.charCodeAt(i)) >>> 0;
  }
  return AVATAR_COLORS[hash % AVATAR_COLORS.length];
}

export async function HarmonySidebar({
  site,
  showProfile = false,
  home,
}: {
  site: SiteConfigPublic;
  showProfile?: boolean;
  home?: HomeResponse;
}) {
  const [data, randomData] = await Promise.all([
    home ?? getHome(),
    getRandomPost().catch(() => ({ post: null })),
  ]);
  const days = runningDays(site.site.site_started_at);
  const seen = new Set<string>();
  const hot = [...data.popular, ...data.latest]
    .filter((post) => {
      if (seen.has(post.id)) return false;
      seen.add(post.id);
      return true;
    })
    .sort((left, right) => right.views - left.views)
    .slice(0, 6);
  const maxViews = Math.max(hot[0]?.views ?? 1, 1);
  const image = site.site.hero_image_url || data.hero?.cover_url || null;

  return (
    <aside className="hm-sidebar">
      {showProfile ? (
        <div className="hm-widget">
          <div className="hm-profile">
            {site.site.avatar_url ? (
              <img
                className="hm-profile__avatar"
                src={site.site.avatar_url}
                alt={site.author.display_name}
              />
            ) : null}
            <div className="hm-profile__name">{site.author.display_name}</div>
            <p className="hm-profile__bio">
              {site.author.bio || site.site.subtitle}
            </p>
            <div className="hm-profile__stats">
              <div className="hm-profile__stat">
                <b>{data.post_count}</b>
                <span>文章</span>
              </div>
              <div className="hm-profile__stat">
                <b>{data.category_count}</b>
                <span>分类</span>
              </div>
              <div className="hm-profile__stat">
                <b>{data.comment_count}</b>
                <span>评论</span>
              </div>
              <div className="hm-profile__stat">
                <b>{data.tag_count}</b>
                <span>标签</span>
              </div>
            </div>
          </div>
        </div>
      ) : (
        <div className="hm-widget">
          <HarmonyQuoteWidget image={image} />
        </div>
      )}

      {hot.length > 0 ? (
        <div className="hm-widget">
          <h3 className="hm-widget__title">热门文章</h3>
          <div className="hm-hot-list">
            {hot.map((post, index) => (
              <div key={post.id} className="hm-hot-item">
                <Link href={`/post/${post.slug}`} className="hm-hot-link">
                  <span className="hm-hot-num">{index + 1}</span>
                  <span className="hm-hot-title">{post.title}</span>
                  <span className="hm-hot-views">{formatCount(post.views)}</span>
                </Link>
                <span className="hm-hot-heat" aria-hidden="true">
                  <i
                    style={
                      {
                        "--heat": `${Math.max(10, Math.round((post.views / maxViews) * 100))}%`,
                      } as React.CSSProperties
                    }
                  />
                </span>
              </div>
            ))}
          </div>
        </div>
      ) : null}

      {data.tags.length > 0 ? (
        <div className="hm-widget">
          <h3 className="hm-widget__title">标签云</h3>
          <div className="hm-tags-cloud">
            {data.tags.slice(0, 18).map((tag, index) => (
              <Link
                key={tag.id}
                href={`/tag/${tag.slug}`}
                className={`hm-tag-chip${index < 6 ? " is-top" : ""}`}
              >
                {tag.name}
                <em>{tag.post_count}</em>
              </Link>
            ))}
          </div>
        </div>
      ) : null}
      {!showProfile && data.latest_comments.length > 0 ? (
        <div className="hm-widget">
          <h3 className="hm-widget__title">最新评论</h3>
          <div>
            {data.latest_comments.map((comment) => (
              <div key={comment.id} className="hm-reply-item">
                <span
                  className="hm-reply-avatar"
                  style={{ backgroundColor: avatarColor(comment.author_name) }}
                  aria-hidden="true"
                >
                  {comment.author_name.slice(0, 1)}
                </span>
                <div className="hm-reply-body">
                  <div className="hm-reply-head">
                    <span className="hm-reply-name">{comment.author_name}</span>
                    <span className="hm-reply-time">
                      {relativeTime(comment.created_at)}
                    </span>
                  </div>
                  <div className="hm-reply-text">{comment.content}</div>
                  <Link
                    className="hm-reply-post"
                    href={`/post/${comment.post_slug}#comments`}
                  >
                    《{comment.post_title}》
                  </Link>
                </div>
              </div>
            ))}
          </div>
        </div>
      ) : null}

      <div className="hm-widget">
        <h3 className="hm-widget__title">探索</h3>
        <div className="hm-quick-links">
          {randomData.post ? (
            <Link
              href={`/post/${randomData.post.slug}`}
              className="hm-mini-link"
              title={randomData.post.title}
            >
              随便看看
            </Link>
          ) : null}
          <Link href="/footprints" className="hm-mini-link">
            足迹
          </Link>
          <Link href="/albums" className="hm-mini-link">
            相册
          </Link>
          <Link href="/read-later" className="hm-mini-link">
            稍后读
          </Link>
          <Link href="/guestbook" className="hm-mini-link">
            留言板
          </Link>
          <Link href="/subscribe" className="hm-mini-link">
            邮件订阅
          </Link>
          <a href="/feed.xml" className="hm-mini-link">
            RSS
          </a>
        </div>
        {days ? <p className="hm-sidebar__days">本站已运行 {days} 天</p> : null}
      </div>
    </aside>
  );
}
