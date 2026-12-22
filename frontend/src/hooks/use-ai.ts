"use client";

import { useMutation } from "@tanstack/react-query";

import { api } from "@/lib/api/client";
import { ensureOk } from "@/lib/api/errors";
import type { components } from "@/lib/api/schema";
import type { AIProviderConfig } from "@/hooks/use-settings";

export type AIProviderTestResponse =
  components["schemas"]["AIProviderTestResponse"];
export type AIModelDiscoveryResponse =
  components["schemas"]["AIModelDiscoveryResponse"];
export type AIDiscoveredModel = components["schemas"]["AIDiscoveredModel"];

export function useTestAIProvider() {
  return useMutation({
    mutationFn: async ({
      provider,
      proxy_url,
    }: {
      provider: AIProviderConfig;
      proxy_url: string;
    }) => {
      const result = await api.POST("/api/v1/ai/providers/test", {
        body: { provider, proxy_url },
      });
      return ensureOk(result.response, result.data, result.error, "测试连接失败");
    },
  });
}

export function useDiscoverAIProviderModels() {
  return useMutation({
    mutationFn: async ({
      provider,
      proxy_url,
    }: {
      provider: AIProviderConfig;
      proxy_url: string;
    }) => {
      const result = await api.POST("/api/v1/ai/providers/models", {
        body: { provider, proxy_url },
      });
      return ensureOk(result.response, result.data, result.error, "获取模型列表失败");
    },
  });
}
