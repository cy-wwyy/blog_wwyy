"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { api } from "@/lib/api/client";
import { ensureOk } from "@/lib/api/errors";
import type { components } from "@/lib/api/schema";

import { mediaKeys } from "./use-media";

export type AlbumAdmin = components["schemas"]["AlbumAdminRead"];
export type AlbumAdminDetail = components["schemas"]["AlbumAdminDetail"];
export type AlbumPhotoAdmin = components["schemas"]["AlbumPhotoAdminRead"];
export type AlbumCreate = components["schemas"]["AlbumCreate"];
export type AlbumUpdate = components["schemas"]["AlbumUpdate"];

export const albumsKeys = {
  all: ["admin-albums"] as const,
  list: () => ["admin-albums", "list"] as const,
  detail: (id: string) => ["admin-albums", "detail", id] as const,
};

export function useAdminAlbums() {
  return useQuery({
    queryKey: albumsKeys.list(),
    queryFn: async () => {
      const result = await api.GET("/api/v1/albums");
      return ensureOk(result.response, result.data, result.error, "相册加载失败").items;
    },
  });
}

export function useAdminAlbum(id: string) {
  return useQuery({
    queryKey: albumsKeys.detail(id),
    enabled: Boolean(id),
    queryFn: async () => {
      const result = await api.GET("/api/v1/albums/{album_id}", {
        params: { path: { album_id: id } },
      });
      return ensureOk(result.response, result.data, result.error, "相册加载失败");
    },
  });
}

export function useCreateAlbum() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: AlbumCreate) => {
      const result = await api.POST("/api/v1/albums", { body: payload });
      return ensureOk(result.response, result.data, result.error, "创建相册失败");
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: albumsKeys.all });
      queryClient.invalidateQueries({ queryKey: mediaKeys.all });
    },
  });
}

export function useUpdateAlbum() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, payload }: { id: string; payload: AlbumUpdate }) => {
      const result = await api.PATCH("/api/v1/albums/{album_id}", {
        params: { path: { album_id: id } },
        body: payload,
      });
      return ensureOk(result.response, result.data, result.error, "更新相册失败");
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: albumsKeys.all });
      queryClient.invalidateQueries({ queryKey: mediaKeys.all });
    },
  });
}

export function useDeleteAlbum() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const result = await api.DELETE("/api/v1/albums/{album_id}", {
        params: { path: { album_id: id } },
      });
      if (!result.response.ok) throw new Error("删除相册失败");
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: albumsKeys.all });
      queryClient.invalidateQueries({ queryKey: mediaKeys.all });
    },
  });
}

export function useAddAlbumPhotos() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({
      albumId,
      mediaIds,
    }: {
      albumId: string;
      mediaIds: string[];
    }) => {
      const result = await api.POST("/api/v1/albums/{album_id}/photos", {
        params: { path: { album_id: albumId } },
        body: { media_ids: mediaIds },
      });
      return ensureOk(result.response, result.data, result.error, "添加照片失败");
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: albumsKeys.all });
      queryClient.invalidateQueries({ queryKey: mediaKeys.all });
    },
  });
}

export function useUpdateAlbumPhoto() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({
      albumId,
      photoId,
      caption,
    }: {
      albumId: string;
      photoId: string;
      caption: string | null;
    }) => {
      const result = await api.PATCH("/api/v1/albums/{album_id}/photos/{photo_id}", {
        params: { path: { album_id: albumId, photo_id: photoId } },
        body: { caption },
      });
      return ensureOk(result.response, result.data, result.error, "保存说明失败");
    },
    onSuccess: (data, variables) => {
      queryClient.setQueryData<AlbumAdminDetail>(
        albumsKeys.detail(variables.albumId),
        (current) => {
          if (!current) return current;
          return {
            ...current,
            photos: current.photos.map((photo) =>
              photo.id === variables.photoId
                ? { ...photo, caption: data.caption }
                : photo
            ),
          };
        }
      );
      queryClient.invalidateQueries({ queryKey: albumsKeys.all });
      queryClient.invalidateQueries({ queryKey: mediaKeys.all });
    },
  });
}

export function useDeleteAlbumPhoto() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({
      albumId,
      photoId,
    }: {
      albumId: string;
      photoId: string;
    }) => {
      const result = await api.DELETE(
        "/api/v1/albums/{album_id}/photos/{photo_id}",
        {
          params: { path: { album_id: albumId, photo_id: photoId } },
        }
      );
      if (!result.response.ok) throw new Error("移除照片失败");
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: albumsKeys.all });
      queryClient.invalidateQueries({ queryKey: mediaKeys.all });
    },
  });
}

export function useReorderAlbumPhotos() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({
      albumId,
      photoIds,
    }: {
      albumId: string;
      photoIds: string[];
    }) => {
      const result = await api.PUT("/api/v1/albums/{album_id}/photos/order", {
        params: { path: { album_id: albumId } },
        body: { photo_ids: photoIds },
      });
      return ensureOk(result.response, result.data, result.error, "调整顺序失败");
    },
    onSuccess: (data, variables) => {
      queryClient.setQueryData(albumsKeys.detail(variables.albumId), data);
      queryClient.invalidateQueries({ queryKey: albumsKeys.all });
    },
  });
}
