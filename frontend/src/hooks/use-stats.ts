"use client";

import { useQuery } from "@tanstack/react-query";

import { api } from "@/lib/api/client";
import { ensureOk } from "@/lib/api/errors";

export function usePostStats(postId: string | undefined, days: number, enabled = true) {
  return useQuery({
    queryKey: ["admin-post-stats", postId ?? "", days] as const,
    enabled: Boolean(postId) && enabled,
    queryFn: async () => {
      const result = await api.GET("/api/v1/stats/post/{post_id}", {
        params: {
          path: { post_id: postId as string },
          query: { days },
        },
      });
      return ensureOk(result.response, result.data, result.error, "文章统计加载失败");
    },
  });
}

export function usePopularPosts(period: "7" | "30" | "all") {
  return useQuery({
    queryKey: ["admin-popular-posts", period] as const,
    queryFn: async () => {
      const result = await api.GET("/api/v1/stats/popular", {
        params: { query: { period, limit: 5 } },
      });
      return ensureOk(result.response, result.data, result.error, "热门排行加载失败");
    },
  });
}

export function useReferrers(days: number) {
  return useQuery({
    queryKey: ["admin-referrers", days] as const,
    queryFn: async () => {
      const result = await api.GET("/api/v1/stats/referrers", {
        params: { query: { days, limit: 8 } },
      });
      return ensureOk(result.response, result.data, result.error, "来源统计加载失败");
    },
  });
}
