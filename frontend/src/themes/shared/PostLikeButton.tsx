"use client";

import { useState } from "react";

export function PostLikeButton({
  slug,
  initialLiked,
  initialCount,
}: {
  slug: string;
  initialLiked: boolean;
  initialCount: number;
}) {
  const [liked, setLiked] = useState(initialLiked);
  const [count, setCount] = useState(initialCount);
  const [pending, setPending] = useState(false);

  async function toggle() {
    if (pending) return;
    setPending(true);
    try {
      const response = await fetch(
        `/api/v1/public/posts/${encodeURIComponent(slug)}/like`,
        { method: "POST" }
      );
      if (!response.ok) return;
      const data = (await response.json()) as { liked: boolean; like_count: number };
      setLiked(data.liked);
      setCount(data.like_count);
    } catch {
      // ignore transient network failure
    } finally {
      setPending(false);
    }
  }

  return (
    <button
      type="button"
      className={`post-like-btn${liked ? " is-liked" : ""}`}
      onClick={toggle}
      aria-pressed={liked}
      aria-label={liked ? "取消点赞" : "点赞这篇文章"}
      disabled={pending}
    >
      <svg
        viewBox="0 0 24 24"
        width="16"
        height="16"
        fill={liked ? "currentColor" : "none"}
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z" />
      </svg>
      <span>{liked ? "已喜欢" : "喜欢"}</span>
      {count > 0 ? <span className="post-like-btn__count">{count}</span> : null}
    </button>
  );
}
