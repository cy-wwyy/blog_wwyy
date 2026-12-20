"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { api } from "@/lib/api/client";
import { ensureOk } from "@/lib/api/errors";
import type { components } from "@/lib/api/schema";

export type SeriesAdmin = components["schemas"]["SeriesAdminRead"];
export type SeriesCreate = components["schemas"]["SeriesCreate"];
export type SeriesUpdate = components["schemas"]["SeriesUpdate"];

export const seriesKeys = {
  all: ["admin-series"] as const,
};

export function useAdminSeries() {
  return useQuery({
    queryKey: seriesKeys.all,
    queryFn: async () => {
      const result = await api.GET("/api/v1/series");
      return ensureOk(result.response, result.data, result.error, "系列加载失败").items;
    },
  });
}

export function useCreateSeries() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: SeriesCreate) => {
      const result = await api.POST("/api/v1/series", { body: payload });
      return ensureOk(result.response, result.data, result.error, "创建系列失败");
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: seriesKeys.all });
    },
  });
}

export function useUpdateSeries() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, payload }: { id: string; payload: SeriesUpdate }) => {
      const result = await api.PATCH("/api/v1/series/{series_id}", {
        params: { path: { series_id: id } },
        body: payload,
      });
      return ensureOk(result.response, result.data, result.error, "更新系列失败");
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: seriesKeys.all });
    },
  });
}

export function useDeleteSeries() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const result = await api.DELETE("/api/v1/series/{series_id}", {
        params: { path: { series_id: id } },
      });
      if (!result.response.ok) throw new Error("删除系列失败");
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: seriesKeys.all });
    },
  });
}
