"use client";

import { useState } from "react";

import { CoverImagePicker } from "@/components/admin/cover-image-picker";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Field,
  FieldDescription,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "@/components/ui/toast";
import {
  useCreateAlbum,
  useUpdateAlbum,
  type AlbumAdmin,
} from "@/hooks/use-albums";

export function AlbumFormDialog({
  open,
  onOpenChange,
  album,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  album: AlbumAdmin | null;
}) {
  const createAlbum = useCreateAlbum();
  const updateAlbum = useUpdateAlbum();
  const [title, setTitle] = useState(album?.title ?? "");
  const [slug, setSlug] = useState(album?.slug ?? "");
  const [description, setDescription] = useState(album?.description ?? "");
  const [cover, setCover] = useState<{ id: string | null; url: string | null }>({
    id: album?.cover_media_id ?? null,
    url: album?.cover_media_id
      ? (album.cover_thumbnail_url ?? album.cover_url ?? null)
      : null,
  });

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    const trimmedTitle = title.trim();
    if (!trimmedTitle) {
      toast.add({ title: "请填写相册名称", type: "error" });
      return;
    }
    const payload = {
      title: trimmedTitle,
      slug: slug.trim(),
      description: description.trim() || null,
      cover_media_id: cover.id,
    };
    try {
      if (album) {
        await updateAlbum.mutateAsync({ id: album.id, payload });
        toast.add({ title: "相册已更新", description: trimmedTitle, type: "success" });
      } else {
        await createAlbum.mutateAsync(payload);
        toast.add({ title: "相册已创建", description: trimmedTitle, type: "success" });
      }
      onOpenChange(false);
    } catch (error) {
      toast.add({ title: "保存失败", description: (error as Error).message, type: "error" });
    }
  }

  const saving = createAlbum.isPending || updateAlbum.isPending;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{album ? "编辑相册" : "新建相册"}</DialogTitle>
          <DialogDescription>
            相册用来整理媒体库里的照片，可在相册中添加说明并调整展示顺序。
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit}>
          <FieldGroup>
            <Field>
              <FieldLabel htmlFor="album-title">名称</FieldLabel>
              <Input
                id="album-title"
                value={title}
                onChange={(event) => setTitle(event.target.value)}
                maxLength={100}
                placeholder="例如：秋日散步"
                autoFocus
              />
            </Field>
            <Field>
              <FieldLabel htmlFor="album-slug">Slug（可选）</FieldLabel>
              <Input
                id="album-slug"
                value={slug}
                onChange={(event) => setSlug(event.target.value)}
                maxLength={100}
                placeholder="留空根据名称自动生成"
                className="font-mono text-xs"
              />
              <FieldDescription>相册页地址：/albums/&lt;slug&gt;</FieldDescription>
            </Field>
            <Field>
              <FieldLabel htmlFor="album-description">简介</FieldLabel>
              <Textarea
                id="album-description"
                value={description}
                onChange={(event) => setDescription(event.target.value)}
                rows={3}
                placeholder="记录这组照片的时间、地点或心情…"
              />
            </Field>
            <CoverImagePicker
              value={cover}
              onChange={setCover}
              description="留空时使用相册第一张照片作为封面。"
              resolveUrl={(media) => media.thumbnail_url ?? media.url}
            />
          </FieldGroup>
          <DialogFooter className="mt-4">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              取消
            </Button>
            <Button type="submit" disabled={saving}>
              {saving ? <Spinner data-icon="inline-start" /> : null}
              {album ? "保存修改" : "创建相册"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
