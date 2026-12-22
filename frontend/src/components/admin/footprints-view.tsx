"use client";

/* eslint-disable @next/next/no-img-element */

import {
  ArrowDownIcon,
  ArrowLeftIcon,
  ArrowUpIcon,
  CheckIcon,
  FootprintsIcon,
  ImagePlusIcon,
  ImagesIcon,
  MapPinIcon,
  PencilIcon,
  PlusIcon,
  Trash2Icon,
  UploadIcon,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";

import { ConfirmDialog } from "@/components/admin/confirm-dialog";
import { AdminPager, MediaPickerDialog } from "@/components/admin/media-picker-dialog";
import { AdminPageActions } from "@/components/admin/page-actions";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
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
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import {
  Field,
  FieldDescription,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Spinner } from "@/components/ui/spinner";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "@/components/ui/toast";
import {
  useAdminJourney,
  useAdminJourneys,
  useAdminStandaloneFootprints,
  useCreateFootprint,
  useCreateJourney,
  useDeleteFootprint,
  useDeleteJourney,
  useReorderJourneyFootprints,
  useUpdateFootprint,
  useUpdateJourney,
  type FootprintAdmin,
  type JourneyAdmin,
} from "@/hooks/use-footprints";
import { useAdminMedia, useUploadMedia, type MediaItem } from "@/hooks/use-media";
import { formatDate, formatDateTime } from "@/lib/format";
import { cn } from "@/lib/utils";

type FormPhoto = { id: string; url: string };

function formatDateRange(
  startedOn: string | null | undefined,
  endedOn: string | null | undefined
): string {
  if (startedOn && endedOn) return `${startedOn} — ${endedOn}`;
  if (startedOn) return `${startedOn} 出发`;
  if (endedOn) return `截至 ${endedOn}`;
  return "未填写日期";
}

function JourneyFormDialog({
  open,
  onOpenChange,
  journey,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  journey: JourneyAdmin | null;
}) {
  const router = useRouter();
  const createJourney = useCreateJourney();
  const updateJourney = useUpdateJourney();
  const [title, setTitle] = useState(journey?.title ?? "");
  const [slug, setSlug] = useState(journey?.slug ?? "");
  const [description, setDescription] = useState(journey?.description ?? "");
  const [startedOn, setStartedOn] = useState(journey?.started_on ?? "");
  const [endedOn, setEndedOn] = useState(journey?.ended_on ?? "");
  const [coverId, setCoverId] = useState<string | null>(
    journey?.cover_media_id ?? null
  );
  const [coverUrl, setCoverUrl] = useState<string | null>(
    journey?.cover_media_id ? (journey.cover_url ?? null) : null
  );
  const [coverPickerOpen, setCoverPickerOpen] = useState(false);
  const [isPublic, setIsPublic] = useState(journey?.is_public ?? true);

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    const trimmedTitle = title.trim();
    if (!trimmedTitle) {
      toast.add({ title: "请填写行程名称", type: "error" });
      return;
    }
    if (startedOn && endedOn && endedOn < startedOn) {
      toast.add({ title: "结束日期不能早于开始日期", type: "error" });
      return;
    }
    const payload = {
      title: trimmedTitle,
      slug: slug.trim(),
      description: description.trim() || null,
      started_on: startedOn || null,
      ended_on: endedOn || null,
      cover_media_id: coverId,
      is_public: isPublic,
    };
    try {
      if (journey) {
        await updateJourney.mutateAsync({ id: journey.id, payload });
        toast.add({ title: "行程已更新", description: trimmedTitle, type: "success" });
        onOpenChange(false);
      } else {
        const created = await createJourney.mutateAsync(payload);
        toast.add({ title: "行程已创建", description: trimmedTitle, type: "success" });
        onOpenChange(false);
        router.push(`/admin/footprints/${created.id}`);
      }
    } catch (error) {
      toast.add({ title: "保存失败", description: (error as Error).message, type: "error" });
    }
  }

  const saving = createJourney.isPending || updateJourney.isPending;

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>{journey ? "编辑行程" : "新建行程"}</DialogTitle>
            <DialogDescription>
              行程用来按顺序串联标记点；创建后可以逐个添加带定位的点位。
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSubmit}>
            <FieldGroup>
              <Field>
                <FieldLabel htmlFor="journey-title">名称</FieldLabel>
                <Input
                  id="journey-title"
                  value={title}
                  onChange={(event) => setTitle(event.target.value)}
                  maxLength={100}
                  placeholder="例如：川西小环线"
                  autoFocus
                />
              </Field>
              <Field>
                <FieldLabel htmlFor="journey-slug">Slug（可选）</FieldLabel>
                <Input
                  id="journey-slug"
                  value={slug}
                  onChange={(event) => setSlug(event.target.value)}
                  maxLength={100}
                  placeholder="留空根据名称自动生成"
                  className="font-mono text-xs"
                />
                <FieldDescription>行程页地址：/footprints/&lt;slug&gt;</FieldDescription>
              </Field>
              <Field>
                <FieldLabel htmlFor="journey-description">简介</FieldLabel>
                <Textarea
                  id="journey-description"
                  value={description}
                  onChange={(event) => setDescription(event.target.value)}
                  rows={3}
                  maxLength={2000}
                  placeholder="简单介绍这次行程…"
                />
              </Field>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field>
                  <FieldLabel htmlFor="journey-started">开始日期</FieldLabel>
                  <Input
                    id="journey-started"
                    type="date"
                    value={startedOn}
                    onChange={(event) => setStartedOn(event.target.value)}
                  />
                </Field>
                <Field>
                  <FieldLabel htmlFor="journey-ended">结束日期</FieldLabel>
                  <Input
                    id="journey-ended"
                    type="date"
                    value={endedOn}
                    onChange={(event) => setEndedOn(event.target.value)}
                  />
                </Field>
              </div>
              <Field>
                <FieldLabel>封面图（可选）</FieldLabel>
                {coverUrl ? (
                  <div className="flex items-center gap-3">
                    <img
                      src={coverUrl}
                      alt="封面"
                      className="h-20 w-28 rounded-lg object-cover"
                    />
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => setCoverPickerOpen(true)}
                    >
                      <ImagePlusIcon data-icon="inline-start" />
                      更换
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => {
                        setCoverId(null);
                        setCoverUrl(null);
                      }}
                    >
                      移除
                    </Button>
                  </div>
                ) : (
                  <Button
                    type="button"
                    variant="outline"
                    className="w-fit"
                    onClick={() => setCoverPickerOpen(true)}
                  >
                    <ImagePlusIcon data-icon="inline-start" />
                    选择封面
                  </Button>
                )}
              </Field>
              <Field orientation="horizontal">
                <Switch
                  id="journey-public"
                  checked={isPublic}
                  onCheckedChange={(checked) => setIsPublic(Boolean(checked))}
                />
                <FieldLabel htmlFor="journey-public">在前台公开显示</FieldLabel>
              </Field>
            </FieldGroup>
            <DialogFooter className="mt-4">
              <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
                取消
              </Button>
              <Button type="submit" disabled={saving}>
                {saving ? <Spinner data-icon="inline-start" /> : null}
                {journey ? "保存修改" : "创建行程"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <MediaPickerDialog
        open={coverPickerOpen}
        onOpenChange={setCoverPickerOpen}
        title="选择行程封面"
        onSelect={(media) => {
          setCoverId(media.id);
          setCoverUrl(media.url);
        }}
        selectedId={coverId}
      />
    </>
  );
}

function PointPhotoPickerDialog({
  open,
  onOpenChange,
  existingIds,
  onConfirm,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  existingIds: Set<string>;
  onConfirm: (items: MediaItem[]) => void;
}) {
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState<Map<string, MediaItem>>(new Map());
  const [uploading, setUploading] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const mediaQuery = useAdminMedia(page, 24);
  const uploadMedia = useUploadMedia();
  const items = mediaQuery.data?.items ?? [];

  function toggle(media: MediaItem) {
    if (existingIds.has(media.id)) return;
    setSelected((current) => {
      const next = new Map(current);
      if (next.has(media.id)) next.delete(media.id);
      else next.set(media.id, media);
      return next;
    });
  }

  async function handleUpload(files: FileList | null) {
    if (!files || files.length === 0) return;
    setUploading(true);
    let uploadedCount = 0;
    for (const file of Array.from(files)) {
      try {
        const media = await uploadMedia.mutateAsync(file);
        setSelected((current) => {
          const next = new Map(current);
          next.set(media.id, media);
          return next;
        });
        uploadedCount += 1;
      } catch (error) {
        toast.add({
          title: `上传失败：${file.name}`,
          description: (error as Error).message,
          type: "error",
        });
      }
    }
    setUploading(false);
    if (inputRef.current) inputRef.current.value = "";
    if (uploadedCount > 0) {
      toast.add({ title: `已上传 ${uploadedCount} 张图片`, type: "success" });
      setPage(1);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-3xl">
        <DialogHeader>
          <DialogTitle>添加点位图片</DialogTitle>
          <DialogDescription>
            从媒体库选择图片（可多选），或上传新图片；保存点位后生效。
          </DialogDescription>
        </DialogHeader>

        <div className="flex items-center justify-between gap-2">
          <input
            ref={inputRef}
            type="file"
            accept="image/png,image/jpeg,image/webp,image/gif"
            multiple
            className="hidden"
            onChange={(event) => void handleUpload(event.target.files)}
          />
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={uploading}
            onClick={() => inputRef.current?.click()}
          >
            {uploading ? (
              <Spinner data-icon="inline-start" />
            ) : (
              <UploadIcon data-icon="inline-start" />
            )}
            上传新图片
          </Button>
          {mediaQuery.data ? (
            <span className="text-xs text-muted-foreground">
              共 {mediaQuery.data.total} 张图片
            </span>
          ) : null}
        </div>

        {mediaQuery.isPending ? (
          <div className="grid max-h-[48vh] grid-cols-3 gap-3 overflow-y-auto sm:grid-cols-4">
            {Array.from({ length: 8 }).map((_, index) => (
              <Skeleton key={index} className="aspect-[4/3] rounded-xl" />
            ))}
          </div>
        ) : mediaQuery.isError ? (
          <p className="py-8 text-center text-sm text-destructive">
            {(mediaQuery.error as Error).message}
          </p>
        ) : items.length === 0 ? (
          <Empty className="border border-dashed border-border py-10">
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <ImagesIcon />
              </EmptyMedia>
              <EmptyTitle>媒体库还是空的</EmptyTitle>
              <EmptyDescription>点击上方按钮上传第一张图片。</EmptyDescription>
            </EmptyHeader>
          </Empty>
        ) : (
          <div className="grid max-h-[48vh] grid-cols-3 gap-3 overflow-y-auto pr-1 sm:grid-cols-4">
            {items.map((media) => {
              const already = existingIds.has(media.id);
              const picked = selected.has(media.id);
              return (
                <button
                  key={media.id}
                  type="button"
                  disabled={already}
                  className={cn(
                    "group relative aspect-[4/3] w-full overflow-hidden rounded-xl border bg-muted transition-colors",
                    already
                      ? "cursor-not-allowed opacity-45"
                      : picked
                        ? "border-primary ring-2 ring-primary/40"
                        : "hover:border-primary/50"
                  )}
                  onClick={() => toggle(media)}
                  title={already ? `${media.original_name}（已在点位中）` : media.original_name}
                >
                  <img
                    src={media.thumbnail_url ?? media.url}
                    alt={media.original_name}
                    className="absolute inset-0 size-full object-cover"
                    loading="lazy"
                  />
                  {picked ? (
                    <span className="absolute top-1.5 right-1.5 grid size-5 place-items-center rounded-full bg-primary text-primary-foreground">
                      <CheckIcon className="size-3" />
                    </span>
                  ) : null}
                  {already ? (
                    <Badge
                      variant="secondary"
                      className="absolute bottom-1.5 left-1.5 bg-background/90 text-[10px]"
                    >
                      已添加
                    </Badge>
                  ) : null}
                </button>
              );
            })}
          </div>
        )}

        {mediaQuery.data && mediaQuery.data.pages > 1 ? (
          <AdminPager
            page={page}
            pages={mediaQuery.data.pages}
            total={mediaQuery.data.total}
            onPage={setPage}
          />
        ) : null}

        <DialogFooter>
          <span className="mr-auto text-xs text-muted-foreground">
            已选 {selected.size} 张
          </span>
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
            取消
          </Button>
          <Button
            type="button"
            disabled={selected.size === 0}
            onClick={() => onConfirm([...selected.values()])}
          >
            确定{selected.size > 0 ? `（${selected.size} 张）` : ""}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function PointFormDialog({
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

      <PointPhotoPickerDialog
        key={`point-photo-picker-${pickerOpen ? "open" : "closed"}-${pointKey}`}
        open={pickerOpen}
        onOpenChange={setPickerOpen}
        existingIds={existingPhotoIds}
        onConfirm={handleAddPhotos}
      />
    </>
  );
}

function PointThumbnails({ photos }: { photos: FootprintAdmin["photos"] }) {
  if (photos.length === 0) return null;
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      {photos.slice(0, 4).map((photo) => (
        <span
          key={photo.id}
          className="relative size-12 shrink-0 overflow-hidden rounded-md border bg-muted"
        >
          <img
            src={photo.url}
            alt={photo.original_name}
            className="absolute inset-0 size-full object-cover"
            loading="lazy"
          />
        </span>
      ))}
      {photos.length > 4 ? (
        <span className="text-xs text-muted-foreground">+{photos.length - 4}</span>
      ) : null}
    </div>
  );
}

export function AdminFootprintsView() {
  const journeysQuery = useAdminJourneys();
  const placesQuery = useAdminStandaloneFootprints();
  const deleteJourney = useDeleteJourney();
  const deleteFootprint = useDeleteFootprint();

  const [journeyDialogOpen, setJourneyDialogOpen] = useState(false);
  const [editingJourney, setEditingJourney] = useState<JourneyAdmin | null>(null);
  const [deletingJourney, setDeletingJourney] = useState<JourneyAdmin | null>(null);
  const [placeDialogOpen, setPlaceDialogOpen] = useState(false);
  const [editingPlace, setEditingPlace] = useState<FootprintAdmin | null>(null);
  const [deletingPlace, setDeletingPlace] = useState<FootprintAdmin | null>(null);

  function openCreateJourney() {
    setEditingJourney(null);
    setJourneyDialogOpen(true);
  }

  function openEditJourney(journey: JourneyAdmin) {
    setEditingJourney(journey);
    setJourneyDialogOpen(true);
  }

  function openCreatePlace() {
    setEditingPlace(null);
    setPlaceDialogOpen(true);
  }

  function openEditPlace(place: FootprintAdmin) {
    setEditingPlace(place);
    setPlaceDialogOpen(true);
  }

  async function handleDeleteJourney() {
    if (!deletingJourney) return;
    try {
      await deleteJourney.mutateAsync(deletingJourney.id);
      toast.add({
        title: "行程已删除",
        description: deletingJourney.title,
        type: "success",
      });
      setDeletingJourney(null);
    } catch (error) {
      toast.add({ title: "删除失败", description: (error as Error).message, type: "error" });
    }
  }

  async function handleDeletePlace() {
    if (!deletingPlace) return;
    try {
      await deleteFootprint.mutateAsync(deletingPlace.id);
      toast.add({ title: "地点已删除", description: deletingPlace.title, type: "success" });
      setDeletingPlace(null);
    } catch (error) {
      toast.add({ title: "删除失败", description: (error as Error).message, type: "error" });
    }
  }

  const journeys = journeysQuery.data ?? [];
  const places = placesQuery.data ?? [];

  return (
    <>
      <AdminPageActions>
        <Button variant="outline" onClick={openCreatePlace}>
          <MapPinIcon data-icon="inline-start" />
          添加地点
        </Button>
        <Button onClick={openCreateJourney}>
          <PlusIcon data-icon="inline-start" />
          新建行程
        </Button>
      </AdminPageActions>

      <div className="flex flex-col gap-7">
        <section className="flex flex-col gap-3">
          <div className="flex flex-wrap items-center justify-between gap-2 px-1">
            <div className="flex items-center gap-2">
              <h2 className="text-[15px] font-semibold tracking-tight">行程</h2>
              <Badge variant="secondary">{journeys.length}</Badge>
            </div>
            <p className="text-xs text-muted-foreground">
              行程内的点位会按顺序连成路线
            </p>
          </div>

          {journeysQuery.isPending ? (
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {Array.from({ length: 3 }).map((_, index) => (
                <Skeleton key={index} className="h-64 rounded-2xl" />
              ))}
            </div>
          ) : journeysQuery.isError ? (
            <Alert variant="destructive">
              <AlertTitle>行程加载失败</AlertTitle>
              <AlertDescription>{(journeysQuery.error as Error).message}</AlertDescription>
            </Alert>
          ) : journeys.length === 0 ? (
            <section className="admin-glass-card rounded-2xl p-5 sm:p-6">
              <Empty className="border-0 py-10">
                <EmptyHeader>
                  <EmptyMedia variant="icon">
                    <FootprintsIcon />
                  </EmptyMedia>
                  <EmptyTitle>还没有行程</EmptyTitle>
                  <EmptyDescription>
                    创建一次行程，再逐个添加带经纬度、日期和图片的标记点。
                  </EmptyDescription>
                </EmptyHeader>
                <EmptyContent>
                  <Button onClick={openCreateJourney}>
                    <PlusIcon data-icon="inline-start" />
                    新建行程
                  </Button>
                </EmptyContent>
              </Empty>
            </section>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {journeys.map((journey) => (
                <article
                  key={journey.id}
                  className="admin-glass-card flex flex-col overflow-hidden rounded-2xl"
                >
                  <Link
                    href={`/admin/footprints/${journey.id}`}
                    className="relative block aspect-[16/10] w-full shrink-0 overflow-hidden bg-muted"
                    aria-label={`管理行程 ${journey.title}`}
                  >
                    {journey.cover_url ? (
                      <img
                        src={journey.cover_url}
                        alt={journey.title}
                        loading="lazy"
                        className="absolute inset-0 size-full object-cover"
                      />
                    ) : (
                      <span className="absolute inset-0 grid place-items-center text-muted-foreground">
                        <FootprintsIcon className="size-8" />
                      </span>
                    )}
                    <Badge
                      variant="secondary"
                      className="absolute right-2 bottom-2 bg-background/90"
                    >
                      {journey.point_count} 个点位
                    </Badge>
                    {!journey.is_public ? (
                      <Badge
                        variant="outline"
                        className="absolute top-2 left-2 bg-background/90"
                      >
                        不公开
                      </Badge>
                    ) : null}
                  </Link>
                  <div className="flex flex-1 flex-col gap-2 p-4">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex min-w-0 flex-col gap-0.5">
                        <Link
                          href={`/admin/footprints/${journey.id}`}
                          className="truncate text-[15px] font-semibold transition-colors hover:text-primary"
                        >
                          {journey.title}
                        </Link>
                        <span className="truncate font-mono text-[11px] text-muted-foreground">
                          /footprints/{journey.slug}
                        </span>
                      </div>
                      <div className="flex shrink-0 items-center gap-0.5">
                        <Button
                          variant="ghost"
                          size="icon-sm"
                          aria-label={`编辑 ${journey.title}`}
                          title="编辑"
                          onClick={() => openEditJourney(journey)}
                        >
                          <PencilIcon data-icon="inline-start" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon-sm"
                          className="text-destructive hover:text-destructive"
                          aria-label={`删除 ${journey.title}`}
                          title="删除"
                          onClick={() => setDeletingJourney(journey)}
                        >
                          <Trash2Icon data-icon="inline-start" />
                        </Button>
                      </div>
                    </div>
                    <p className="line-clamp-2 min-h-10 text-sm text-muted-foreground">
                      {journey.description || "还没有简介。"}
                    </p>
                    <div className="mt-auto flex items-center justify-between gap-2 pt-1">
                      <span className="truncate text-xs text-muted-foreground">
                        {formatDateRange(journey.started_on, journey.ended_on)}
                      </span>
                      <Button
                        variant="outline"
                        size="sm"
                        render={<Link href={`/admin/footprints/${journey.id}`} />}
                        nativeButton={false}
                      >
                        管理点位
                      </Button>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>

        <section className="flex flex-col gap-3">
          <div className="flex flex-wrap items-center justify-between gap-2 px-1">
            <div className="flex items-center gap-2">
              <h2 className="text-[15px] font-semibold tracking-tight">去过的地方</h2>
              <Badge variant="secondary">{places.length}</Badge>
            </div>
            <p className="text-xs text-muted-foreground">
              不属于行程的独立地点，只显示标记、不连线
            </p>
          </div>

          {placesQuery.isPending ? (
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {Array.from({ length: 3 }).map((_, index) => (
                <Skeleton key={index} className="h-44 rounded-2xl" />
              ))}
            </div>
          ) : placesQuery.isError ? (
            <Alert variant="destructive">
              <AlertTitle>地点加载失败</AlertTitle>
              <AlertDescription>{(placesQuery.error as Error).message}</AlertDescription>
            </Alert>
          ) : places.length === 0 ? (
            <section className="admin-glass-card rounded-2xl p-5 sm:p-6">
              <Empty className="border-0 py-8">
                <EmptyHeader>
                  <EmptyMedia variant="icon">
                    <MapPinIcon />
                  </EmptyMedia>
                  <EmptyTitle>还没有独立地点</EmptyTitle>
                  <EmptyDescription>
                    直接添加一个带经纬度、日期和图片的地点，前台会单独标记，不参与连线。
                  </EmptyDescription>
                </EmptyHeader>
                <EmptyContent>
                  <Button variant="outline" onClick={openCreatePlace}>
                    <MapPinIcon data-icon="inline-start" />
                    添加地点
                  </Button>
                </EmptyContent>
              </Empty>
            </section>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {places.map((place) => (
                <article
                  key={place.id}
                  className="admin-glass-card flex flex-col overflow-hidden rounded-2xl"
                >
                  <div className="relative aspect-[16/9] w-full shrink-0 overflow-hidden bg-muted">
                    {place.photos[0] ? (
                      <img
                        src={place.photos[0].url}
                        alt={place.title}
                        loading="lazy"
                        className="absolute inset-0 size-full object-cover"
                      />
                    ) : (
                      <span className="absolute inset-0 grid place-items-center text-muted-foreground">
                        <MapPinIcon className="size-8" />
                      </span>
                    )}
                    {place.photos.length > 0 ? (
                      <Badge
                        variant="secondary"
                        className="absolute right-2 bottom-2 bg-background/90"
                      >
                        {place.photos.length} 张图片
                      </Badge>
                    ) : null}
                  </div>
                  <div className="flex flex-1 flex-col gap-2 p-4">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex min-w-0 flex-col gap-0.5">
                        <h3 className="truncate text-[15px] font-semibold">{place.title}</h3>
                        <span className="text-xs text-muted-foreground">
                          {place.visited_on}
                        </span>
                      </div>
                      <div className="flex shrink-0 items-center gap-0.5">
                        <Button
                          variant="ghost"
                          size="icon-sm"
                          aria-label={`编辑 ${place.title}`}
                          title="编辑"
                          onClick={() => openEditPlace(place)}
                        >
                          <PencilIcon data-icon="inline-start" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon-sm"
                          className="text-destructive hover:text-destructive"
                          aria-label={`删除 ${place.title}`}
                          title="删除"
                          onClick={() => setDeletingPlace(place)}
                        >
                          <Trash2Icon data-icon="inline-start" />
                        </Button>
                      </div>
                    </div>
                    <p className="font-mono text-[11px] text-muted-foreground">
                      {place.lat.toFixed(5)}, {place.lng.toFixed(5)}
                    </p>
                    <p className="line-clamp-2 min-h-10 text-sm text-muted-foreground">
                      {place.note || "没有填写说明。"}
                    </p>
                    <PointThumbnails photos={place.photos} />
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
      </div>

      <JourneyFormDialog
        key={`journey-form-${journeyDialogOpen ? "open" : "closed"}-${editingJourney?.id ?? "new"}`}
        open={journeyDialogOpen}
        onOpenChange={setJourneyDialogOpen}
        journey={editingJourney}
      />

      <PointFormDialog
        key={`place-form-${placeDialogOpen ? "open" : "closed"}-${editingPlace?.id ?? "new"}`}
        open={placeDialogOpen}
        onOpenChange={setPlaceDialogOpen}
        point={editingPlace}
      />

      <ConfirmDialog
        open={Boolean(deletingJourney)}
        onOpenChange={(open) => !open && setDeletingJourney(null)}
        title="删除行程"
        description={`确定删除「${deletingJourney?.title ?? ""}」吗？行程内的点位和点位图片关联会一起删除，媒体库中的原图不会被删除。`}
        confirmLabel="删除"
        pending={deleteJourney.isPending}
        onConfirm={() => void handleDeleteJourney()}
      />

      <ConfirmDialog
        open={Boolean(deletingPlace)}
        onOpenChange={(open) => !open && setDeletingPlace(null)}
        title="删除地点"
        description={`确定删除「${deletingPlace?.title ?? ""}」吗？关联的图片不会被从媒体库删除。`}
        confirmLabel="删除"
        pending={deleteFootprint.isPending}
        onConfirm={() => void handleDeletePlace()}
      />
    </>
  );
}

export function AdminJourneyDetailView({ journeyId }: { journeyId: string }) {
  const journeyQuery = useAdminJourney(journeyId);
  const reorderPoints = useReorderJourneyFootprints();
  const deleteFootprint = useDeleteFootprint();

  const [editOpen, setEditOpen] = useState(false);
  const [pointDialogOpen, setPointDialogOpen] = useState(false);
  const [editingPoint, setEditingPoint] = useState<FootprintAdmin | null>(null);
  const [deletingPoint, setDeletingPoint] = useState<FootprintAdmin | null>(null);

  const journey = journeyQuery.data;
  const points = journey?.points ?? [];

  function openCreatePoint() {
    setEditingPoint(null);
    setPointDialogOpen(true);
  }

  function openEditPoint(point: FootprintAdmin) {
    setEditingPoint(point);
    setPointDialogOpen(true);
  }

  async function handleMove(index: number, delta: number) {
    if (!journey) return;
    const target = index + delta;
    if (target < 0 || target >= journey.points.length) return;
    const ids = journey.points.map((point) => point.id);
    [ids[index], ids[target]] = [ids[target], ids[index]];
    try {
      await reorderPoints.mutateAsync({ journeyId, footprintIds: ids });
    } catch (error) {
      toast.add({ title: "调整顺序失败", description: (error as Error).message, type: "error" });
    }
  }

  async function handleDeletePoint() {
    if (!deletingPoint) return;
    try {
      await deleteFootprint.mutateAsync(deletingPoint.id);
      toast.add({ title: "点位已删除", description: deletingPoint.title, type: "success" });
      setDeletingPoint(null);
    } catch (error) {
      toast.add({ title: "删除失败", description: (error as Error).message, type: "error" });
    }
  }

  return (
    <>
      <AdminPageActions>
        <Button
          variant="outline"
          render={<Link href="/admin/footprints" />}
          nativeButton={false}
        >
          <ArrowLeftIcon data-icon="inline-start" />
          返回足迹
        </Button>
        <Button variant="outline" disabled={!journey} onClick={() => setEditOpen(true)}>
          <PencilIcon data-icon="inline-start" />
          行程信息
        </Button>
        <Button disabled={!journey} onClick={openCreatePoint}>
          <PlusIcon data-icon="inline-start" />
          添加点位
        </Button>
      </AdminPageActions>

      {journeyQuery.isPending ? (
        <div className="flex flex-col gap-4">
          <Skeleton className="h-36 rounded-2xl" />
          <Skeleton className="h-64 rounded-2xl" />
        </div>
      ) : journeyQuery.isError ? (
        <Alert variant="destructive">
          <AlertTitle>行程加载失败</AlertTitle>
          <AlertDescription>{(journeyQuery.error as Error).message}</AlertDescription>
        </Alert>
      ) : journey ? (
        <div className="flex flex-col gap-5">
          <section className="admin-glass-card flex flex-col gap-4 rounded-2xl p-4 sm:flex-row sm:items-center sm:p-5">
            <div className="relative h-28 w-full shrink-0 overflow-hidden rounded-xl bg-muted sm:w-44">
              {journey.cover_url ? (
                <img
                  src={journey.cover_url}
                  alt={journey.title}
                  className="size-full object-cover"
                />
              ) : (
                <span className="grid size-full place-items-center text-muted-foreground">
                  <FootprintsIcon className="size-7" />
                </span>
              )}
            </div>
            <div className="flex min-w-0 flex-1 flex-col gap-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-lg font-semibold tracking-tight">{journey.title}</h2>
                <Badge variant="secondary">{journey.point_count} 个点位</Badge>
                <Badge variant={journey.is_public ? "default" : "outline"}>
                  {journey.is_public ? "公开" : "不公开"}
                </Badge>
              </div>
              <p className="text-sm text-muted-foreground">
                {journey.description || "还没有简介。"}
              </p>
              <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
                <span className="font-mono">/footprints/{journey.slug}</span>
                <span>{formatDateRange(journey.started_on, journey.ended_on)}</span>
                <span>更新于 {formatDateTime(journey.updated_at)}</span>
              </div>
            </div>
            {journey.is_public ? (
              <Button
                variant="outline"
                size="sm"
                className="w-fit"
                render={
                  <Link href={`/footprints/${journey.slug}`} target="_blank" rel="noreferrer" />
                }
                nativeButton={false}
              >
                查看前台
              </Button>
            ) : null}
          </section>

          {points.length === 0 ? (
            <section className="admin-glass-card rounded-2xl p-5 sm:p-6">
              <Empty className="border-0 py-12">
                <EmptyHeader>
                  <EmptyMedia variant="icon">
                    <MapPinIcon />
                  </EmptyMedia>
                  <EmptyTitle>行程里还没有点位</EmptyTitle>
                  <EmptyDescription>
                    添加带经纬度、日期和图片的标记点；前台的路线会按这里的顺序连线。
                  </EmptyDescription>
                </EmptyHeader>
                <EmptyContent>
                  <Button onClick={openCreatePoint}>
                    <PlusIcon data-icon="inline-start" />
                    添加点位
                  </Button>
                </EmptyContent>
              </Empty>
            </section>
          ) : (
            <section className="flex flex-col gap-3">
              <div className="flex flex-wrap items-center justify-between gap-2 px-1">
                <h3 className="text-[15px] font-semibold tracking-tight">点位与连线顺序</h3>
                <p className="text-xs text-muted-foreground">
                  从这里自上而下依次连接
                </p>
              </div>
              <ol className="flex flex-col gap-3">
                {points.map((point, index) => (
                  <li
                    key={point.id}
                    className="admin-glass-card flex flex-col gap-3 rounded-2xl p-4 sm:flex-row sm:items-start"
                  >
                    <span className="grid size-8 shrink-0 place-items-center rounded-full bg-primary/10 text-sm font-semibold text-primary">
                      {index + 1}
                    </span>
                    <div className="flex min-w-0 flex-1 flex-col gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <h4 className="text-[15px] font-semibold">{point.title}</h4>
                        <span className="text-xs text-muted-foreground">
                          {point.visited_on}
                        </span>
                      </div>
                      <p className="font-mono text-[11px] text-muted-foreground">
                        {point.lat.toFixed(5)}, {point.lng.toFixed(5)}
                      </p>
                      {point.note ? (
                        <p className="text-sm leading-relaxed text-muted-foreground">
                          {point.note}
                        </p>
                      ) : null}
                      <PointThumbnails photos={point.photos} />
                    </div>
                    <div className="flex shrink-0 items-center gap-0.5 self-end sm:self-start">
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        aria-label="上移"
                        title="上移"
                        disabled={index === 0 || reorderPoints.isPending}
                        onClick={() => void handleMove(index, -1)}
                      >
                        <ArrowUpIcon data-icon="inline-start" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        aria-label="下移"
                        title="下移"
                        disabled={index === points.length - 1 || reorderPoints.isPending}
                        onClick={() => void handleMove(index, 1)}
                      >
                        <ArrowDownIcon data-icon="inline-start" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        aria-label={`编辑 ${point.title}`}
                        title="编辑"
                        onClick={() => openEditPoint(point)}
                      >
                        <PencilIcon data-icon="inline-start" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        className="text-destructive hover:text-destructive"
                        aria-label={`删除 ${point.title}`}
                        title="删除"
                        onClick={() => setDeletingPoint(point)}
                      >
                        <Trash2Icon data-icon="inline-start" />
                      </Button>
                    </div>
                  </li>
                ))}
              </ol>
            </section>
          )}
        </div>
      ) : null}

      <JourneyFormDialog
        key={`journey-edit-form-${editOpen ? "open" : "closed"}-${journeyId}`}
        open={editOpen}
        onOpenChange={setEditOpen}
        journey={journey ?? null}
      />

      <PointFormDialog
        key={`journey-point-form-${pointDialogOpen ? "open" : "closed"}-${editingPoint?.id ?? journeyId}`}
        open={pointDialogOpen}
        onOpenChange={setPointDialogOpen}
        journeyId={journeyId}
        point={editingPoint}
      />

      <ConfirmDialog
        open={Boolean(deletingPoint)}
        onOpenChange={(open) => !open && setDeletingPoint(null)}
        title="删除点位"
        description={`确定删除「${deletingPoint?.title ?? ""}」吗？点位上的图片关联会一起移除，媒体库中的原图不会被删除。`}
        confirmLabel="删除"
        pending={deleteFootprint.isPending}
        onConfirm={() => void handleDeletePoint()}
      />
    </>
  );
}
