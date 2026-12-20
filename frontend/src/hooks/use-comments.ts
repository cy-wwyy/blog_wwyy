"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { api } from "@/lib/api/client";
import { ensureOk } from "@/lib/api/errors";
import type { components } from "@/lib/api/schema";

export type CommentAdmin = components["schemas"]["CommentAdminRead"];
export type CommentAdminList = components["schemas"]["CommentAdminListResponse"];
export type CommentStatus = components["schemas"]["CommentStatus"];

export const commentKeys = {
  all: ["admin-comments"] as const,
  list: (params: { status?: string; postId?: string; page?: number }) =>
    ["admin-comments", "list", params] as const,
};

export function useAdminComments(params: {
  status?: CommentStatus | "";
  postId?: string;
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
