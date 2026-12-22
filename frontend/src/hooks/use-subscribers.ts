"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { api } from "@/lib/api/client";
import { ensureOk } from "@/lib/api/errors";
import type { components } from "@/lib/api/schema";

export type SubscriberAdmin = components["schemas"]["SubscriberAdminRead"];

export interface SubscriberListParams {
  page?: number;
  status?: "pending" | "confirmed" | "unsubscribed" | "";
  q?: string;
}

export const subscriberKeys = {
  all: ["admin-subscribers"] as const,
  list: (params: SubscriberListParams) =>
    ["admin-subscribers", "list", params] as const,
};

export function useAdminSubscribers(params: SubscriberListParams) {
  return useQuery({
    queryKey: subscriberKeys.list(params),
    queryFn: async () => {
      const result = await api.GET("/api/v1/subscribers", {
        params: {
          query: {
            page: params.page ?? 1,
            page_size: 20,
            status: params.status || undefined,
            q: params.q || undefined,
          },
        },
      });
      return ensureOk(result.response, result.data, result.error, "订阅者加载失败");
    },
  });
}

export function useDeleteSubscriber() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const result = await api.DELETE("/api/v1/subscribers/{subscriber_id}", {
        params: { path: { subscriber_id: id } },
      });
      if (!result.response.ok) throw new Error("删除订阅者失败");
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: subscriberKeys.all });
    },
  });
}
