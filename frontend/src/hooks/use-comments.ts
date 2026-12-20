"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { api } from "@/lib/api/client";
import { ensureOk } from "@/lib/api/errors";
import type { components } from "@/lib/api/schema";

export type CommentAdmin = components["schemas"]["CommentAdminRead"];
export type CommentAdminList = components["schemas"]["CommentAdminListResponse"];
export type CommentStatus = components["schemas"]["CommentStatus"];
export type GuestbookAdmin = components["schemas"]["GuestbookAdminRead"];
export type GuestbookAdminList = components["schemas"]["GuestbookAdminListResponse"];

export const commentKeys = {
  all: ["admin-comments"] as const,
  list: (params: { status?: string; postId?: string; q?: string; page?: number }) =>
    ["admin-comments", "list", params] as const,
};

export function useAdminComments(params: {
  status?: CommentStatus | "";
  postId?: string;
  q?: string;
  page?: number;
  pageSize?: number;
}) {
  return useQuery({
    queryKey: commentKeys.list(params),
    queryFn: async () => {
      const result = await api.GET("/api/v1/comments", {
        params: {
          query: {
            status: params.status || undefined,
            post_id: params.postId || undefined,
            q: params.q || undefined,
            page: params.page ?? 1,
            page_size: params.pageSize ?? 20,
          },
        },
      });
      return ensureOk(result.response, result.data, result.error, "评论加载失败");
    },
  });
}

export function useModerateComment() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, status }: { id: string; status: CommentStatus }) => {
      const result = await api.PATCH("/api/v1/comments/{comment_id}", {
        params: { path: { comment_id: id } },
        body: { status },
      });
      return ensureOk(result.response, result.data, result.error, "操作失败");
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: commentKeys.all });
      queryClient.invalidateQueries({ queryKey: ["overview"] });
    },
  });
}

export function useReplyComment() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, content }: { id: string; content: string }) => {
      const result = await api.POST("/api/v1/comments/{comment_id}/reply", {
        params: { path: { comment_id: id } },
        body: { content },
      });
      return ensureOk(result.response, result.data, result.error, "回复失败");
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: commentKeys.all });
    },
  });
}

export function useDeleteComment() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const result = await api.DELETE("/api/v1/comments/{comment_id}", {
        params: { path: { comment_id: id } },
      });
      if (!result.response.ok) throw new Error("删除评论失败");
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: commentKeys.all });
      queryClient.invalidateQueries({ queryKey: ["overview"] });
    },
  });
}

export function useBatchComments() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({
      ids,
      action,
    }: {
      ids: string[];
      action: "approve" | "reject" | "delete";
    }) => {
      const result = await api.POST("/api/v1/comments/batch", {
        body: { ids, action },
      });
      return ensureOk(result.response, result.data, result.error, "批量操作失败");
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: commentKeys.all });
      queryClient.invalidateQueries({ queryKey: ["overview"] });
    },
  });
}

export const guestbookKeys = {
  all: ["admin-guestbook"] as const,
  list: (params: { status?: string; q?: string; page?: number }) =>
    ["admin-guestbook", "list", params] as const,
};

export function useAdminGuestbook(params: {
  status?: CommentStatus | "";
  q?: string;
  page?: number;
  pageSize?: number;
}) {
  return useQuery({
    queryKey: guestbookKeys.list(params),
    queryFn: async () => {
      const result = await api.GET("/api/v1/guestbook", {
        params: {
          query: {
            status: params.status || undefined,
            q: params.q || undefined,
            page: params.page ?? 1,
            page_size: params.pageSize ?? 20,
          },
        },
      });
      return ensureOk(result.response, result.data, result.error, "留言加载失败");
    },
  });
}

export function useModerateGuestbook() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, status }: { id: string; status: CommentStatus }) => {
      const result = await api.PATCH("/api/v1/guestbook/{message_id}", {
        params: { path: { message_id: id } },
        body: { status },
      });
      return ensureOk(result.response, result.data, result.error, "操作失败");
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: guestbookKeys.all });
    },
  });
}

export function useReplyGuestbook() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, content }: { id: string; content: string }) => {
      const result = await api.POST("/api/v1/guestbook/{message_id}/reply", {
        params: { path: { message_id: id } },
        body: { content },
      });
      return ensureOk(result.response, result.data, result.error, "回复失败");
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: guestbookKeys.all });
    },
  });
}

export function useDeleteGuestbook() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const result = await api.DELETE("/api/v1/guestbook/{message_id}", {
        params: { path: { message_id: id } },
      });
      if (!result.response.ok) throw new Error("删除留言失败");
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: guestbookKeys.all });
    },
  });
}

export function useBatchGuestbook() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({
      ids,
      action,
    }: {
      ids: string[];
      action: "approve" | "reject" | "delete";
    }) => {
      const result = await api.POST("/api/v1/guestbook/batch", {
        body: { ids, action },
      });
      return ensureOk(result.response, result.data, result.error, "批量操作失败");
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: guestbookKeys.all });
    },
  });
}
