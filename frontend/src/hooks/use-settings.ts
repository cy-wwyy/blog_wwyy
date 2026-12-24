"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { toast } from "@/components/ui/toast";
import { api } from "@/lib/api/client";
import { ensureOk } from "@/lib/api/errors";
import type { components } from "@/lib/api/schema";

export type SiteConfigPublic = components["schemas"]["SiteConfigPublic"];
export type AdminSettingsPublic = components["schemas"]["AdminSettingsPublic"];
export type SiteConfig = components["schemas"]["SiteConfig"];
export type SocialLinks = components["schemas"]["SocialLinks"];
export type AppearanceSettings = components["schemas"]["AppearanceSettings"];
export type NotificationSettings = components["schemas"]["NotificationSettings"];
export type AISettings = components["schemas"]["AISettings"];
export type AIProviderConfig = components["schemas"]["AIProviderConfig"];
export type AIModelConfig = components["schemas"]["AIModelConfig"];
export type AISettingsFeatureConfig = components["schemas"]["AIFeatureConfig"];
export type AIAssistantFeatures = components["schemas"]["AIAssistantFeatures"];
export type AIKnowledgeBase = components["schemas"]["AIKnowledgeBase"];
export type AIQaApp = components["schemas"]["AIQaApp"];
export type UserPublic = components["schemas"]["UserPublic"];

export const settingsKeys = {
  all: ["admin-settings"] as const,
  overview: ["overview"] as const,
};

export function useAdminSettings() {
  return useQuery({
    queryKey: settingsKeys.all,
    queryFn: async () => {
      const result = await api.GET("/api/v1/settings");
      return ensureOk(result.response, result.data, result.error, "设置加载失败");
    },
  });
}

export function useUpdateSetting() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ key, value }: { key: string; value: Record<string, unknown> }) => {
      const result = await api.PUT("/api/v1/settings/{key}", {
        params: { path: { key } },
        body: { value },
      });
      return ensureOk(result.response, result.data, result.error, "保存设置失败");
    },
    onSuccess: (data) => {
      queryClient.setQueryData(settingsKeys.all, data);
    },
  });
}

/** Saves a single site-settings key with consistent toast feedback. */
export function useSettingSaver(key: string) {
  const updateSetting = useUpdateSetting();
  async function save(value: Record<string, unknown>, successTitle: string) {
    try {
      await updateSetting.mutateAsync({ key, value });
      toast.add({ title: successTitle, type: "success" });
      return true;
    } catch (error) {
      toast.add({ title: "保存失败", description: (error as Error).message, type: "error" });
      return false;
    }
  }
  return { save, pending: updateSetting.isPending };
}

export function useOverview() {
  return useQuery({
    queryKey: settingsKeys.overview,
    queryFn: async () => {
      const result = await api.GET("/api/v1/overview");
      return ensureOk(result.response, result.data, result.error, "概览加载失败");
    },
  });
}

export function useUpdateProfile() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: {
      display_name: string;
      bio: string | null;
      email: string | null;
    }) => {
      const result = await api.PATCH("/api/v1/auth/me", { body: payload });
      return ensureOk(result.response, result.data, result.error, "保存资料失败");
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: settingsKeys.all });
    },
  });
}

export function useChangePassword() {
  return useMutation({
    mutationFn: async (payload: { current_password: string; new_password: string }) => {
      const result = await api.POST("/api/v1/auth/change-password", { body: payload });
      if (!result.response.ok) {
        const error = result.error as { detail?: string } | undefined;
        throw new Error(error?.detail || "修改密码失败");
      }
    },
  });
}
