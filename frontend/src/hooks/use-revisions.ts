"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { api } from "@/lib/api/client";
import { ensureOk } from "@/lib/api/errors";

export type RevisionEntityType = "page" | "memo" | "album" | "shelf";

export function useEntityRevisions(
  entityType: RevisionEntityType,
  entityId: string | undefined,
  enabled = true
) {
  return useQuery({
    queryKey: ["content-revisions", entityType, entityId ?? ""] as const,
    enabled: Boolean(entityId) && enabled,
    queryFn: async () => {
      const result = await api.GET("/api/v1/revisions/{entity_type}/{entity_id}", {
        params: {
          path: { entity_type: entityType, entity_id: entityId as string },
        },
      });
      return ensureOk(result.response, result.data, result.error, "历史版本加载失败");
    },
  });
}

export function useRestoreEntityRevision(
  entityType: RevisionEntityType,
  entityId: string | undefined
) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (revisionId: string) => {
      const result = await api.POST(
        "/api/v1/revisions/{entity_type}/{entity_id}/{revision_id}/restore",
        {
          params: {
            path: {
              entity_type: entityType,
              entity_id: entityId as string,
              revision_id: revisionId,
            },
          },
        }
      );
      return ensureOk(result.response, result.data, result.error, "恢复历史版本失败");
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["content-revisions"] });
      queryClient.invalidateQueries({ queryKey: ["admin-pages"] });
      queryClient.invalidateQueries({ queryKey: ["admin-memos"] });
      queryClient.invalidateQueries({ queryKey: ["admin-shelf"] });
      queryClient.invalidateQueries({ queryKey: ["admin-albums"] });
      queryClient.invalidateQueries({ queryKey: ["overview"] });
    },
  });
}
