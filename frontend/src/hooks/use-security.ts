"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { api } from "@/lib/api/client";
import { ensureOk } from "@/lib/api/errors";
import type { components } from "@/lib/api/schema";

export type SessionItem = components["schemas"]["SessionPublic"];
export type AuditItem = components["schemas"]["AuditLogPublic"];

export const securityKeys = {
  sessions: ["auth-sessions"] as const,
  audit: (params: { page?: number; q?: string; method?: string }) =>
    ["admin-audit", params] as const,
};

export function useSessions() {
  return useQuery({
    queryKey: securityKeys.sessions,
    queryFn: async () => {
      const result = await api.GET("/api/v1/auth/sessions");
      return ensureOk(result.response, result.data, result.error, "登录设备加载失败");
    },
  });
}

export function useRevokeSession() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const result = await api.DELETE("/api/v1/auth/sessions/{session_id}", {
        params: { path: { session_id: id } },
      });
      if (!result.response.ok) throw new Error("退出设备失败");
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: securityKeys.sessions });
    },
  });
}

export function useRevokeOtherSessions() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      const result = await api.POST("/api/v1/auth/sessions/revoke-others");
      return ensureOk(result.response, result.data, result.error, "退出其他设备失败");
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: securityKeys.sessions });
    },
  });
}

export function useAuditLogs(params: {
  page?: number;
  q?: string;
  method?: string;
}) {
  return useQuery({
    queryKey: securityKeys.audit(params),
    queryFn: async () => {
      const result = await api.GET("/api/v1/audit", {
        params: {
          query: {
            page: params.page ?? 1,
            page_size: 20,
            q: params.q || undefined,
            method: params.method || undefined,
          },
        },
      });
      return ensureOk(result.response, result.data, result.error, "审计日志加载失败");
    },
  });
}
