"use client";

import { useEffect, useState } from "react";

/**
 * Displays the view count and reports a view once on mount. The backend
 * de-duplicates per visitor/post/day (and skips authors), so refreshing the
 * page or revisiting it the same day does not inflate the counter.
 */
export function PostViews({
  slug,
  initialViews,
  suffix = "阅读",
  track = true,
}: {
  slug: string;
  initialViews: number;
  suffix?: string;
  track?: boolean;
}) {
  const [views, setViews] = useState(initialViews);

  useEffect(() => {
    if (!track) return;
    let cancelled = false;
    fetch(`/api/v1/public/posts/${encodeURIComponent(slug)}/view`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ referrer: document.referrer || null }),
    })
      .then((response) => (response.ok ? response.json() : null))
      .then((data: { views?: number } | null) => {
        if (!cancelled && data && typeof data.views === "number") {
          setViews(data.views);
        }
      })
      .catch(() => {
        // Ignore transient network failures; the initial count remains visible.
      });
    return () => {
      cancelled = true;
    };
  }, [slug, track]);

  return (
    <span>
      {views} {suffix}
    </span>
  );
}
