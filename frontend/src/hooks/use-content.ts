"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { api } from "@/lib/api/client";
import { ensureOk } from "@/lib/api/errors";
import type { components } from "@/lib/api/schema";

export type PageAdmin = components["schemas"]["PageAdminRead"];
export type PageCreate = components["schemas"]["PageCreate"];
export type PageUpdate = components["schemas"]["PageUpdate"];
export type MemoAdmin = components["schemas"]["MemoAdminRead"];
export type MemoCreate = components["schemas"]["MemoCreate"];
export type MemoUpdate = components["schemas"]["MemoUpdate"];
export type ShelfAdmin = components["schemas"]["ShelfItemAdminRead"];
export type ShelfCreate = components["schemas"]["ShelfItemCreate"];
export type ShelfUpdate = components["schemas"]["ShelfItemUpdate"];
export type LinkAdmin = components["schemas"]["FriendLinkAdminRead"];
export type LinkCreate = components["schemas"]["FriendLinkCreate"];
export type LinkUpdate = components["schemas"]["FriendLinkUpdate"];

const keys = {
  pages: ["admin-pages"] as const,
  memos: ["admin-memos"] as const,
  shelf: ["admin-shelf"] as const,
  links: ["admin-links"] as const,
};

export function useAdminPages(page = 1) {
  return useQuery({
    queryKey: [...keys.pages, page],
    queryFn: async () => {
      const result = await api.GET("/api/v1/pages", {
        params: { query: { page, page_size: 20 } },
      });
      return ensureOk(result.response, result.data, result.error, "页面加载失败");
    },
  });
}

export function useCreatePage() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: PageCreate) => {
      const result = await api.POST("/api/v1/pages", { body: payload });
      return ensureOk(result.response, result.data, result.error, "创建页面失败");
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: keys.pages }),
  });
}

export function useUpdatePage() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, payload }: { id: string; payload: PageUpdate }) => {
      const result = await api.PATCH("/api/v1/pages/{page_id}", {
        params: { path: { page_id: id } },
        body: payload,
      });
      return ensureOk(result.response, result.data, result.error, "更新页面失败");
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: keys.pages }),
  });
}

export function useDeletePage() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const result = await api.DELETE("/api/v1/pages/{page_id}", {
        params: { path: { page_id: id } },
      });
      if (!result.response.ok) throw new Error("删除页面失败");
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: keys.pages }),
  });
}

export function useAdminMemos(page = 1) {
  return useQuery({
    queryKey: [...keys.memos, page],
    queryFn: async () => {
      const result = await api.GET("/api/v1/memos", {
        params: { query: { page, page_size: 20 } },
      });
      return ensureOk(result.response, result.data, result.error, "闪念加载失败");
    },
  });
}

export function useCreateMemo() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: MemoCreate) => {
      const result = await api.POST("/api/v1/memos", { body: payload });
      return ensureOk(result.response, result.data, result.error, "发布闪念失败");
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: keys.memos }),
  });
}

export function useUpdateMemo() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, payload }: { id: string; payload: MemoUpdate }) => {
      const result = await api.PATCH("/api/v1/memos/{memo_id}", {
        params: { path: { memo_id: id } },
        body: payload,
      });
      return ensureOk(result.response, result.data, result.error, "更新闪念失败");
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: keys.memos }),
  });
}

export function useDeleteMemo() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const result = await api.DELETE("/api/v1/memos/{memo_id}", {
        params: { path: { memo_id: id } },
      });
      if (!result.response.ok) throw new Error("删除闪念失败");
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: keys.memos }),
  });
}

export function useAdminShelf(page = 1) {
  return useQuery({
    queryKey: [...keys.shelf, page],
    queryFn: async () => {
      const result = await api.GET("/api/v1/shelf", {
        params: { query: { page, page_size: 20 } },
      });
      return ensureOk(result.response, result.data, result.error, "书影加载失败");
    },
  });
}

export function useCreateShelf() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: ShelfCreate) => {
      const result = await api.POST("/api/v1/shelf", { body: payload });
      return ensureOk(result.response, result.data, result.error, "添加条目失败");
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: keys.shelf }),
  });
}

export function useUpdateShelf() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, payload }: { id: string; payload: ShelfUpdate }) => {
      const result = await api.PATCH("/api/v1/shelf/{item_id}", {
        params: { path: { item_id: id } },
        body: payload,
      });
      return ensureOk(result.response, result.data, result.error, "更新条目失败");
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: keys.shelf }),
  });
}

export function useDeleteShelf() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const result = await api.DELETE("/api/v1/shelf/{item_id}", {
        params: { path: { item_id: id } },
      });
      if (!result.response.ok) throw new Error("删除条目失败");
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: keys.shelf }),
  });
}

export function useAdminLinks() {
  return useQuery({
    queryKey: keys.links,
    queryFn: async () => {
      const result = await api.GET("/api/v1/links");
      return ensureOk(result.response, result.data, result.error, "友链加载失败").items;
    },
  });
}

export function useCreateLink() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: LinkCreate) => {
      const result = await api.POST("/api/v1/links", { body: payload });
      return ensureOk(result.response, result.data, result.error, "添加友链失败");
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: keys.links }),
  });
}

export function useUpdateLink() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, payload }: { id: string; payload: LinkUpdate }) => {
      const result = await api.PATCH("/api/v1/links/{link_id}", {
        params: { path: { link_id: id } },
        body: payload,
      });
      return ensureOk(result.response, result.data, result.error, "更新友链失败");
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: keys.links }),
  });
}

export function useDeleteLink() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const result = await api.DELETE("/api/v1/links/{link_id}", {
        params: { path: { link_id: id } },
      });
      if (!result.response.ok) throw new Error("删除友链失败");
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: keys.links }),
  });
}
