"use client";

/* eslint-disable @next/next/no-img-element */

import { ImagePlusIcon, Trash2Icon } from "lucide-react";
import { useState } from "react";

import { MediaMultiPickerDialog } from "@/components/admin/media-picker-dialog";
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
  useCreateFootprint,
  useUpdateFootprint,
  type FootprintAdmin,
} from "@/hooks/use-footprints";
import type { MediaItem } from "@/hooks/use-media";
import { formatDate } from "@/lib/format";

type FormPhoto = { id: string; url: string };

export function PointFormDialog({
  open,
  onOpenChange,
  journeyId,
  point,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  journeyId?: string | null;
  point?: FootprintAdmin | null;
}) {
  const createFootprint = useCreateFootprint();
  const updateFootprint = useUpdateFootprint();
  const [title, setTitle] = useState(point?.title ?? "");
  const [lat, setLat] = useState(point ? String(point.lat) : "");
  const [lng, setLng] = useState(point ? String(point.lng) : "");
  const [visitedOn, setVisitedOn] = useState(
    point?.visited_on ?? formatDate(new Date())
  );
  const [note, setNote] = useState(point?.note ?? "");
  const [photos, setPhotos] = useState<FormPhoto[]>(
    point?.photos.map((photo) => ({ id: photo.media_id, url: photo.url })) ?? []
  );
  const [pickerOpen, setPickerOpen] = useState(false);

  const existingPhotoIds = new Set(photos.map((photo) => photo.id));

  function handleAddPhotos(items: MediaItem[]) {
    setPhotos((current) => {
      const next = [...current];
      const ids = new Set(next.map((photo) => photo.id));
      for (const item of items) {
        if (!ids.has(item.id)) {
          next.push({ id: item.id, url: item.url });
          ids.add(item.id);
        }
      }
      return next;
    });
    setPickerOpen(false);
  }

  function removePhoto(id: string) {
    setPhotos((current) => current.filter((photo) => photo.id !== id));
  }

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    const trimmedTitle = title.trim();
    if (!trimmedTitle) {
      toast.add({ title: "请填写点位名称", type: "error" });
      return;
    }
    const latNum = Number(lat);
    const lngNum = Number(lng);
    if (!Number.isFinite(latNum) || latNum < -90 || latNum > 90) {
      toast.add({ title: "纬度需要在 -90 到 90 之间", type: "error" });
      return;
    }
    if (!Number.isFinite(lngNum) || lngNum < -180 || lngNum > 180) {
      toast.add({ title: "经度需要在 -180 到 180 之间", type: "error" });
      return;
    }
    if (!visitedOn) {
      toast.add({ title: "请选择日期", type: "error" });
      return;
    }
    const mediaIds = photos.map((photo) => photo.id);
    const common = {
      title: trimmedTitle,
      lat: latNum,
      lng: lngNum,
      visited_on: visitedOn,
      note: note.trim() || null,
      media_ids: mediaIds,
    };
    try {
      if (point) {
        await updateFootprint.mutateAsync({ id: point.id, payload: common });
        toast.add({ title: "点位已更新", description: trimmedTitle, type: "success" });
      } else {
        await createFootprint.mutateAsync({
          ...common,
          journey_id: journeyId ?? null,
        });
        toast.add({ title: "点位已添加", description: trimmedTitle, type: "success" });
      }
      onOpenChange(false);
    } catch (error) {
      toast.add({ title: "保存失败", description: (error as Error).message, type: "error" });
    }
  }

  const saving = createFootprint.isPending || updateFootprint.isPending;
  const pointKey = point?.id ?? journeyId ?? "new";

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-xl">
          <DialogHeader>
            <DialogTitle>{point ? "编辑点位" : "添加点位"}</DialogTitle>
            <DialogDescription>
              填写经纬度、具体日期和说明，并可以给点位挂上多张图片。
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSubmit}>
            <FieldGroup>
              <Field>
                <FieldLabel htmlFor="point-title">名称</FieldLabel>
                <Input
                  id="point-title"
                  value={title}
                  onChange={(event) => setTitle(event.target.value)}
                  maxLength={100}
                  placeholder="例如：康定、西湖"
                  autoFocus
                />
              </Field>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field>
                  <FieldLabel htmlFor="point-lat">纬度（Latitude）</FieldLabel>
                  <Input
                    id="point-lat"
                    type="number"
                    step="any"
                    min={-90}
                    max={90}
                    value={lat}
                    onChange={(event) => setLat(event.target.value)}
                    placeholder="30.050000"
                    className="font-mono text-xs"
                    required
                  />
                </Field>
                <Field>
                  <FieldLabel htmlFor="point-lng">经度（Longitude）</FieldLabel>
                  <Input
                    id="point-lng"
                    type="number"
                    step="any"
                    min={-180}
                    max={180}
                    value={lng}
                    onChange={(event) => setLng(event.target.value)}
                    placeholder="101.960000"
                    className="font-mono text-xs"
                    required
                  />
                </Field>
              </div>
              <FieldDescription>
                统一使用 WGS84 经纬度；范围：纬度 -90 ~ 90，经度 -180 ~ 180。
              </FieldDescription>
              <Field>
                <FieldLabel htmlFor="point-date">日期</FieldLabel>
                <Input
                  id="point-date"
                  type="date"
                  value={visitedOn}
                  onChange={(event) => setVisitedOn(event.target.value)}
                  required
                />
              </Field>
              <Field>
                <FieldLabel htmlFor="point-note">说明（可选）</FieldLabel>
                <Textarea
                  id="point-note"
                  value={note}
                  onChange={(event) => setNote(event.target.value)}
                  rows={3}
                  maxLength={2000}
                  placeholder="记录这一刻…"
                />
              </Field>
              <Field>
                <FieldLabel>图片（可多张）</FieldLabel>
                {photos.length > 0 ? (
                  <div className="flex flex-wrap gap-2">
                    {photos.map((photo) => (
                      <div
                        key={photo.id}
                        className="relative size-24 overflow-hidden rounded-lg border bg-muted"
                      >
                        <img
                          src={photo.url}
                          alt="点位图片"
                          className="absolute inset-0 size-full object-cover"
                          loading="lazy"
                        />
                        <Button
                          type="button"
                          variant="secondary"
                          size="icon-xs"
                          className="absolute top-1 right-1 bg-background/90"
                          aria-label="移除图片"
                          title="移除图片"
                          onClick={() => removePhoto(photo.id)}
                        >
                          <Trash2Icon data-icon="inline-start" />
                        </Button>
                      </div>
                    ))}
                  </div>
                ) : null}
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="w-fit"
                  onClick={() => setPickerOpen(true)}
                >
                  <ImagePlusIcon data-icon="inline-start" />
                  {photos.length > 0 ? "继续添加图片" : "添加图片"}
                </Button>
              </Field>
            </FieldGroup>
            <DialogFooter className="mt-4">
              <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
                取消
              </Button>
              <Button type="submit" disabled={saving}>
                {saving ? <Spinner data-icon="inline-start" /> : null}
                {point ? "保存修改" : "添加点位"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <MediaMultiPickerDialog
        key={`point-photo-picker-${pickerOpen ? "open" : "closed"}-${pointKey}`}
        open={pickerOpen}
        onOpenChange={setPickerOpen}
        title="添加点位图片"
        description="从媒体库选择图片（可多选），或上传新图片；保存点位后生效。"
        existingIds={existingPhotoIds}
        existingBadge="已添加"
        existingHint="已在点位中"
        onConfirm={handleAddPhotos}
      />
    </>
  );
}
