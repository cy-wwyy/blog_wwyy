"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { api } from "@/lib/api/client";
import type { components } from "@/lib/api/schema";

export type NotificationItem = components["schemas"]["NotificationPublic"];
export type NotificationList = components["schemas"]["NotificationListResponse"];

export type NotificationQueryParams = {
  limit?: number;
  offset?: number;
  unreadOnly?: boolean;
};

export const notificationQueryKeys = {
  all: ["notifications"] as const,
  list: (params: NotificationQueryParams) =>
    ["notifications", "list", params] as const,
};

async function fetchNotifications(
  params: NotificationQueryParams
): Promise<NotificationList> {
  const { data } = await api.GET("/api/v1/notifications", {
    params: {
      query: {
        limit: params.limit ?? 20,
        offset: params.offset ?? 0,
        unread_only: params.unreadOnly ?? false,
      },
    },
  });
  if (!data) {
    throw new Error("通知加载失败，请稍后重试。");
  }
  return data;
}

export function useNotificationsQuery(params: NotificationQueryParams = {}) {
  return useQuery({
    queryKey: notificationQueryKeys.list(params),
    queryFn: () => fetchNotifications(params),
    refetchInterval: 30 * 1000,
    refetchOnWindowFocus: true,
  });
}

function useInvalidateNotifications() {
  const queryClient = useQueryClient();
  return () =>
    queryClient.invalidateQueries({ queryKey: notificationQueryKeys.all });
}

export function useMarkNotificationRead() {
  const invalidate = useInvalidateNotifications();
  return useMutation({
    mutationFn: async (notificationId: string) => {
      const { response } = await api.POST(
        "/api/v1/notifications/{notification_id}/read",
        { params: { path: { notification_id: notificationId } } }
      );
      if (!response.ok) {
        throw new Error("标记已读失败，请重试。");
      }
    },
    onSettled: invalidate,
  });
}

export function useMarkAllNotificationsRead() {
  const invalidate = useInvalidateNotifications();
  return useMutation({
    mutationFn: async () => {
      const { response } = await api.POST("/api/v1/notifications/read-all");
      if (!response.ok) {
        throw new Error("全部标为已读失败，请重试。");
      }
    },
    onSettled: invalidate,
  });
}

export function useDeleteNotification() {
  const invalidate = useInvalidateNotifications();
  return useMutation({
    mutationFn: async (notificationId: string) => {
      const { response } = await api.DELETE(
        "/api/v1/notifications/{notification_id}",
        { params: { path: { notification_id: notificationId } } }
      );
      if (!response.ok) {
        throw new Error("删除通知失败，请重试。");
      }
    },
    onSettled: invalidate,
  });
}
