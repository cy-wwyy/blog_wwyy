"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { api } from "@/lib/api/client";
import { ensureOk } from "@/lib/api/errors";
import type { components } from "@/lib/api/schema";

export type PostAdminListItem = components["schemas"]["PostAdminListItem"];
export type PostAdminDetail = components["schemas"]["PostAdminDetail"];
export type PostAdminListResponse = components["schemas"]["PostAdminListResponse"];
export type PostCreate = components["schemas"]["PostCreate"];
export type PostUpdate = components["schemas"]["PostUpdate"];
export type PostRevision = components["schemas"]["PostRevisionPublic"];

export interface PostListParams {
  page?: number;
  pageSize?: number;
  status?: "draft" | "published" | "";
  visibility?: "public" | "unlisted" | "private" | "";
  categoryId?: string;
  tagId?: string;
  q?: string;
  pinned?: boolean;
  deleted?: boolean;
  scheduled?: boolean;
  sort?: "updated" | "published" | "created" | "views";
}

export const postKeys = {
  all: ["admin-posts"] as const,
  list: (params: PostListParams) => ["admin-posts", "list", params] as const,
  detail: (id: string) => ["admin-posts", "detail", id] as const,
};

export function useAdminPosts(params: PostListParams) {
  return useQuery({
    queryKey: postKeys.list(params),
    queryFn: async () => {
      const result = await api.GET("/api/v1/posts", {
        params: {
          query: {
            page: params.page ?? 1,
            page_size: params.pageSize ?? 10,
            status: params.status || undefined,
            visibility: params.visibility || undefined,
            category_id: params.categoryId || undefined,
            tag_id: params.tagId || undefined,
            q: params.q || undefined,
            pinned: params.pinned,
            deleted: params.deleted || undefined,
            scheduled: params.scheduled,
            sort: params.sort,
          },
        },
      });
      return ensureOk(result.response, result.data, result.error, "文章列表加载失败");
    },
  });
}

export function useAdminPost(id: string | undefined) {
  return useQuery({
    queryKey: postKeys.detail(id ?? ""),
    enabled: Boolean(id),
    queryFn: async () => {
      const result = await api.GET("/api/v1/posts/{post_id}", {
        params: { path: { post_id: id as string } },
      });
      return ensureOk(result.response, result.data, result.error, "文章加载失败");
    },
  });
}

export function useCreatePost() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: PostCreate) => {
      const result = await api.POST("/api/v1/posts", { body: payload });
      return ensureOk(result.response, result.data, result.error, "创建文章失败");
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: postKeys.all });
      queryClient.invalidateQueries({ queryKey: ["overview"] });
    },
  });
}

export function useUpdatePost(id: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: PostUpdate) => {
      const result = await api.PATCH("/api/v1/posts/{post_id}", {
        params: { path: { post_id: id } },
        body: payload,
      });
      return ensureOk(result.response, result.data, result.error, "保存文章失败");
    },
    onSuccess: (data) => {
      queryClient.setQueryData(postKeys.detail(id), data);
      queryClient.invalidateQueries({ queryKey: postKeys.all });
      queryClient.invalidateQueries({ queryKey: ["overview"] });
    },
  });
}

export function useDeletePost() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const result = await api.DELETE("/api/v1/posts/{post_id}", {
        params: { path: { post_id: id } },
      });
      if (!result.response.ok) throw new Error("删除文章失败");
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: postKeys.all });
      queryClient.invalidateQueries({ queryKey: ["overview"] });
    },
  });
}

export function useDeletePostPermanently() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const result = await api.DELETE("/api/v1/posts/{post_id}", {
        params: { path: { post_id: id }, query: { permanent: true } },
      });
      if (!result.response.ok) throw new Error("彻底删除文章失败");
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: postKeys.all });
      queryClient.invalidateQueries({ queryKey: ["overview"] });
    },
  });
}

export function useRestorePost() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const result = await api.POST("/api/v1/posts/{post_id}/restore", {
        params: { path: { post_id: id } },
      });
      return ensureOk(result.response, result.data, result.error, "恢复文章失败");
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: postKeys.all });
      queryClient.invalidateQueries({ queryKey: ["overview"] });
    },
  });
}

export function useEmptyTrash() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      const result = await api.POST("/api/v1/posts/trash/empty");
      return ensureOk(result.response, result.data, result.error, "清空回收站失败");
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: postKeys.all });
      queryClient.invalidateQueries({ queryKey: ["overview"] });
    },
  });
}

export function usePublishPostNow() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const result = await api.POST("/api/v1/posts/{post_id}/publish-now", {
        params: { path: { post_id: id } },
      });
      return ensureOk(result.response, result.data, result.error, "立即发布失败");
    },
    onSuccess: (data) => {
      queryClient.setQueryData(postKeys.detail(data.id), data);
      queryClient.invalidateQueries({ queryKey: postKeys.all });
      queryClient.invalidateQueries({ queryKey: ["overview"] });
    },
  });
}

export function useCancelPostSchedule() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const result = await api.POST("/api/v1/posts/{post_id}/cancel-schedule", {
        params: { path: { post_id: id } },
      });
      return ensureOk(result.response, result.data, result.error, "取消定时失败");
    },
    onSuccess: (data) => {
      queryClient.setQueryData(postKeys.detail(data.id), data);
      queryClient.invalidateQueries({ queryKey: postKeys.all });
      queryClient.invalidateQueries({ queryKey: ["overview"] });
    },
  });
}

export function useSetPostStatus() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({
      id,
      status,
    }: {
      id: string;
      status: "draft" | "published";
    }) => {
      const result = await api.PATCH("/api/v1/posts/{post_id}", {
        params: { path: { post_id: id } },
        body: { status },
      });
      return ensureOk(result.response, result.data, result.error, "更新文章状态失败");
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: postKeys.all });
      queryClient.invalidateQueries({ queryKey: ["overview"] });
    },
  });
}

export function useBatchPosts() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({
      ids,
      action,
    }: {
      ids: string[];
      action: "publish" | "draft" | "delete" | "restore" | "permanent_delete";
    }) => {
      const result = await api.POST("/api/v1/posts/batch", {
        body: { ids, action },
      });
      return ensureOk(result.response, result.data, result.error, "批量操作失败");
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: postKeys.all });
      queryClient.invalidateQueries({ queryKey: ["overview"] });
    },
  });
}

export function usePostRevisions(postId: string | undefined, enabled = true) {
  return useQuery({
    queryKey: [...postKeys.detail(postId ?? ""), "revisions"] as const,
    enabled: Boolean(postId) && enabled,
    queryFn: async () => {
      const result = await api.GET("/api/v1/posts/{post_id}/revisions", {
        params: { path: { post_id: postId as string } },
      });
      return ensureOk(result.response, result.data, result.error, "历史版本加载失败");
    },
  });
}

export function useRestoreRevision(postId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (revisionId: string) => {
      const result = await api.POST(
        "/api/v1/posts/{post_id}/revisions/{revision_id}/restore",
        {
          params: { path: { post_id: postId, revision_id: revisionId } },
        }
      );
      return ensureOk(result.response, result.data, result.error, "恢复历史版本失败");
    },
    onSuccess: (data) => {
      queryClient.setQueryData(postKeys.detail(postId), data);
      queryClient.invalidateQueries({ queryKey: postKeys.all });
      queryClient.invalidateQueries({ queryKey: ["overview"] });
    },
  });
}
