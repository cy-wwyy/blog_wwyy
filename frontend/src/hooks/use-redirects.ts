"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { api } from "@/lib/api/client";
import { ensureOk } from "@/lib/api/errors";
import type { components } from "@/lib/api/schema";

export type RedirectAdmin = components["schemas"]["RedirectAdminRead"];
export type RedirectCreate = components["schemas"]["RedirectCreate"];
export type RedirectUpdate = components["schemas"]["RedirectUpdate"];

export interface RedirectListParams {
  page?: number;
  q?: string;
}

export const redirectKeys = {
  all: ["admin-redirects"] as const,
  list: (params: RedirectListParams) => ["admin-redirects", "list", params] as const,
};

export function useAdminRedirects(params: RedirectListParams) {
  return useQuery({
    queryKey: redirectKeys.list(params),
    queryFn: async () => {
      const result = await api.GET("/api/v1/redirects", {
        params: {
          query: { page: params.page ?? 1, page_size: 20, q: params.q || undefined },
        },
      });
      return ensureOk(result.response, result.data, result.error, "重定向规则加载失败");
    },
  });
}

export function useCreateRedirect() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: RedirectCreate) => {
      const result = await api.POST("/api/v1/redirects", { body: payload });
      return ensureOk(result.response, result.data, result.error, "创建重定向失败");
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: redirectKeys.all }),
  });
}

export function useUpdateRedirect() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, payload }: { id: string; payload: RedirectUpdate }) => {
      const result = await api.PATCH("/api/v1/redirects/{redirect_id}", {
        params: { path: { redirect_id: id } },
        body: payload,
      });
      return ensureOk(result.response, result.data, result.error, "更新重定向失败");
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: redirectKeys.all }),
  });
}

export function useDeleteRedirect() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const result = await api.DELETE("/api/v1/redirects/{redirect_id}", {
        params: { path: { redirect_id: id } },
      });
      if (!result.response.ok) throw new Error("删除重定向失败");
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: redirectKeys.all }),
  });
}
