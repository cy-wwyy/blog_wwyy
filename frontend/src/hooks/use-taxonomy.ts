"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { api } from "@/lib/api/client";
import { ensureOk } from "@/lib/api/errors";
import type { components } from "@/lib/api/schema";

export type CategoryAdmin = components["schemas"]["CategoryAdminRead"];
export type TagAdmin = components["schemas"]["TagAdminRead"];
export type CategoryCreate = components["schemas"]["CategoryCreate"];
export type CategoryUpdate = components["schemas"]["CategoryUpdate"];
export type TagCreate = components["schemas"]["TagCreate"];
export type TagUpdate = components["schemas"]["TagUpdate"];

export const taxonomyKeys = {
  categories: ["admin-categories"] as const,
  tags: ["admin-tags"] as const,
};

export function useAdminCategories() {
  return useQuery({
    queryKey: taxonomyKeys.categories,
    queryFn: async () => {
      const result = await api.GET("/api/v1/categories");
      return ensureOk(result.response, result.data, result.error, "分类加载失败").items;
    },
  });
}

export function useCreateCategory() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: CategoryCreate) => {
      const result = await api.POST("/api/v1/categories", { body: payload });
      return ensureOk(result.response, result.data, result.error, "创建分类失败");
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: taxonomyKeys.categories });
    },
  });
}

export function useUpdateCategory() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, payload }: { id: string; payload: CategoryUpdate }) => {
      const result = await api.PATCH("/api/v1/categories/{category_id}", {
        params: { path: { category_id: id } },
        body: payload,
      });
      return ensureOk(result.response, result.data, result.error, "更新分类失败");
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: taxonomyKeys.categories });
    },
  });
}

export function useDeleteCategory() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const result = await api.DELETE("/api/v1/categories/{category_id}", {
        params: { path: { category_id: id } },
      });
      if (!result.response.ok) {
        throw new Error(
          typeof result.error === "object" && result.error && "detail" in result.error
            ? String((result.error as { detail?: unknown }).detail)
            : "删除分类失败"
        );
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: taxonomyKeys.categories });
    },
  });
}

export function useAdminTags() {
  return useQuery({
    queryKey: taxonomyKeys.tags,
    queryFn: async () => {
      const result = await api.GET("/api/v1/tags");
      return ensureOk(result.response, result.data, result.error, "标签加载失败").items;
    },
  });
}

export function useCreateTag() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: TagCreate) => {
      const result = await api.POST("/api/v1/tags", { body: payload });
      return ensureOk(result.response, result.data, result.error, "创建标签失败");
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: taxonomyKeys.tags });
    },
  });
}

export function useUpdateTag() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, payload }: { id: string; payload: TagUpdate }) => {
      const result = await api.PATCH("/api/v1/tags/{tag_id}", {
        params: { path: { tag_id: id } },
        body: payload,
      });
      return ensureOk(result.response, result.data, result.error, "更新标签失败");
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: taxonomyKeys.tags });
    },
  });
}

export function useDeleteTag() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const result = await api.DELETE("/api/v1/tags/{tag_id}", {
        params: { path: { tag_id: id } },
      });
      if (!result.response.ok) throw new Error("删除标签失败");
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: taxonomyKeys.tags });
    },
  });
}
