"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { api } from "@/lib/api/client";
import { ensureOk, extractErrorMessage } from "@/lib/api/errors";
import type { components } from "@/lib/api/schema";

export type MediaItem = components["schemas"]["MediaPublic"];
export type MediaList = components["schemas"]["MediaListResponse"];

export interface MediaListOptions {
  q?: string;
  sort?: "newest" | "oldest" | "name" | "size";
  unused?: boolean;
}

export const mediaKeys = {
  all: ["admin-media"] as const,
  list: (page: number, options?: MediaListOptions) =>
    ["admin-media", "list", page, options ?? {}] as const,
};

export function useAdminMedia(page = 1, pageSize = 24, options?: MediaListOptions) {
  return useQuery({
    queryKey: mediaKeys.list(page, options),
    queryFn: async () => {
      const result = await api.GET("/api/v1/media", {
        params: {
          query: {
            page,
            page_size: pageSize,
            q: options?.q || undefined,
            sort: options?.sort,
            unused: options?.unused || undefined,
          },
        },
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

function invalidateMediaRelated(queryClient: ReturnType<typeof useQueryClient>) {
  queryClient.invalidateQueries({ queryKey: mediaKeys.all });
  // Deleting a media row cascades album/footprint photo links and covers.
  // Use literal key prefixes to avoid a circular import with the feature hooks.
  queryClient.invalidateQueries({ queryKey: ["admin-albums"] });
  queryClient.invalidateQueries({ queryKey: ["admin-footprints"] });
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
    onSuccess: () => invalidateMediaRelated(queryClient),
  });
}

export function useBatchDeleteMedia() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (ids: string[]) => {
      const result = await api.POST("/api/v1/media/batch-delete", {
        body: { ids },
      });
      return ensureOk(result.response, result.data, result.error, "批量删除失败");
    },
    onSuccess: () => invalidateMediaRelated(queryClient),
  });
}

export function useCleanupUnusedMedia() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      const result = await api.POST("/api/v1/media/cleanup-unused");
      return ensureOk(result.response, result.data, result.error, "清理未引用图片失败");
    },
    onSuccess: () => invalidateMediaRelated(queryClient),
  });
}

export function useUpdateMediaMeta() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({
      id,
      payload,
    }: {
      id: string;
      payload: { alt_text?: string | null; caption?: string | null };
    }) => {
      const result = await api.PATCH("/api/v1/media/{media_id}", {
        params: { path: { media_id: id } },
        body: payload,
      });
      return ensureOk(result.response, result.data, result.error, "保存图片信息失败");
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: mediaKeys.all });
    },
  });
}
