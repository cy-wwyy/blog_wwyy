"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { api } from "@/lib/api/client";
import { ensureOk, extractErrorMessage } from "@/lib/api/errors";
import type { components } from "@/lib/api/schema";

export type MediaItem = components["schemas"]["MediaPublic"];
export type MediaList = components["schemas"]["MediaListResponse"];

export const mediaKeys = {
  all: ["admin-media"] as const,
  list: (page: number) => ["admin-media", "list", page] as const,
};

export function useAdminMedia(page = 1, pageSize = 24) {
  return useQuery({
    queryKey: mediaKeys.list(page),
    queryFn: async () => {
      const result = await api.GET("/api/v1/media", {
        params: { query: { page, page_size: pageSize } },
      });
      return ensureOk(result.response, result.data, result.error, "媒体加载失败");
    },
  });
}

export function useUploadMedia() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (file: File) => {
      const formData = new FormData();
      formData.append("file", file);
      const response = await fetch("/api/v1/media", {
        method: "POST",
        body: formData,
      });
      const data = (await response.json()) as MediaItem & { detail?: unknown };
      if (!response.ok) {
        throw new Error(extractErrorMessage(data, "上传失败"));
      }
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: mediaKeys.all });
    },
  });
}

export function useDeleteMedia() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const result = await api.DELETE("/api/v1/media/{media_id}", {
        params: { path: { media_id: id } },
      });
      if (!result.response.ok) throw new Error("删除媒体失败");
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: mediaKeys.all });
    },
  });
}
