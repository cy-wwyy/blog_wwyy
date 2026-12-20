"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { api } from "@/lib/api/client";
import { ensureOk } from "@/lib/api/errors";
import type { components } from "@/lib/api/schema";

import { mediaKeys } from "./use-media";

export type JourneyAdmin = components["schemas"]["JourneyAdminRead"];
export type JourneyAdminDetail = components["schemas"]["JourneyAdminDetail"];
export type JourneyCreate = components["schemas"]["JourneyCreate"];
export type JourneyUpdate = components["schemas"]["JourneyUpdate"];
export type FootprintAdmin = components["schemas"]["FootprintAdminRead"];
export type FootprintPhotoAdmin = components["schemas"]["FootprintPhotoAdminRead"];
export type FootprintCreate = components["schemas"]["FootprintCreate"];
export type FootprintUpdate = components["schemas"]["FootprintUpdate"];

export const footprintsKeys = {
  all: ["admin-footprints"] as const,
  journeys: () => ["admin-footprints", "journeys"] as const,
  journey: (id: string) => ["admin-footprints", "journey", id] as const,
  places: () => ["admin-footprints", "places"] as const,
};

export function useAdminJourneys() {
  return useQuery({
    queryKey: footprintsKeys.journeys(),
    queryFn: async () => {
      const result = await api.GET("/api/v1/journeys");
      return ensureOk(result.response, result.data, result.error, "行程加载失败").items;
    },
  });
}

export function useAdminJourney(id: string) {
  return useQuery({
    queryKey: footprintsKeys.journey(id),
    enabled: Boolean(id),
    queryFn: async () => {
      const result = await api.GET("/api/v1/journeys/{journey_id}", {
        params: { path: { journey_id: id } },
      });
      return ensureOk(result.response, result.data, result.error, "行程加载失败");
    },
  });
}

export function useCreateJourney() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: JourneyCreate) => {
      const result = await api.POST("/api/v1/journeys", { body: payload });
      return ensureOk(result.response, result.data, result.error, "创建行程失败");
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: footprintsKeys.all });
      queryClient.invalidateQueries({ queryKey: mediaKeys.all });
    },
  });
}

export function useUpdateJourney() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, payload }: { id: string; payload: JourneyUpdate }) => {
      const result = await api.PATCH("/api/v1/journeys/{journey_id}", {
        params: { path: { journey_id: id } },
        body: payload,
      });
      return ensureOk(result.response, result.data, result.error, "更新行程失败");
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: footprintsKeys.all });
      queryClient.invalidateQueries({ queryKey: mediaKeys.all });
    },
  });
}

export function useDeleteJourney() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const result = await api.DELETE("/api/v1/journeys/{journey_id}", {
        params: { path: { journey_id: id } },
      });
      if (!result.response.ok) throw new Error("删除行程失败");
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: footprintsKeys.all });
      queryClient.invalidateQueries({ queryKey: mediaKeys.all });
    },
  });
}

export function useAdminStandaloneFootprints() {
  return useQuery({
    queryKey: footprintsKeys.places(),
    queryFn: async () => {
      const result = await api.GET("/api/v1/footprints");
      return ensureOk(result.response, result.data, result.error, "地点加载失败").items;
    },
  });
}

export function useCreateFootprint() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: FootprintCreate) => {
      const result = await api.POST("/api/v1/footprints", { body: payload });
      return ensureOk(result.response, result.data, result.error, "添加点位失败");
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: footprintsKeys.all });
      queryClient.invalidateQueries({ queryKey: mediaKeys.all });
    },
  });
}

export function useUpdateFootprint() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, payload }: { id: string; payload: FootprintUpdate }) => {
      const result = await api.PATCH("/api/v1/footprints/{footprint_id}", {
        params: { path: { footprint_id: id } },
        body: payload,
      });
      return ensureOk(result.response, result.data, result.error, "更新点位失败");
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: footprintsKeys.all });
      queryClient.invalidateQueries({ queryKey: mediaKeys.all });
    },
  });
}

export function useDeleteFootprint() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const result = await api.DELETE("/api/v1/footprints/{footprint_id}", {
        params: { path: { footprint_id: id } },
      });
      if (!result.response.ok) throw new Error("删除点位失败");
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: footprintsKeys.all });
      queryClient.invalidateQueries({ queryKey: mediaKeys.all });
    },
  });
}

export function useReorderJourneyFootprints() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({
      journeyId,
      footprintIds,
    }: {
      journeyId: string;
      footprintIds: string[];
    }) => {
      const result = await api.PUT("/api/v1/journeys/{journey_id}/footprints/order", {
        params: { path: { journey_id: journeyId } },
        body: { footprint_ids: footprintIds },
      });
      return ensureOk(result.response, result.data, result.error, "调整顺序失败");
    },
    onSuccess: (data, variables) => {
      queryClient.setQueryData(footprintsKeys.journey(variables.journeyId), data);
      queryClient.invalidateQueries({ queryKey: footprintsKeys.all });
    },
  });
}
