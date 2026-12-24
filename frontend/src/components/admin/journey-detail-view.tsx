"use client";

/* eslint-disable @next/next/no-img-element */

import {
  ArrowDownIcon,
  ArrowLeftIcon,
  ArrowUpIcon,
  FootprintsIcon,
  MapPinIcon,
  PencilIcon,
  PlusIcon,
  Trash2Icon,
} from "lucide-react";
import Link from "next/link";
import { useState } from "react";

import { ConfirmDialog } from "@/components/admin/confirm-dialog";
import {
  formatDateRange,
  PointThumbnails,
} from "@/components/admin/footprint-widgets";
import { JourneyFormDialog } from "@/components/admin/journey-form-dialog";
import { AdminPageActions } from "@/components/admin/page-actions";
import { PointFormDialog } from "@/components/admin/point-form-dialog";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import { Skeleton } from "@/components/ui/skeleton";
import { toast } from "@/components/ui/toast";
import {
  useAdminJourney,
  useDeleteFootprint,
  useReorderJourneyFootprints,
  type FootprintAdmin,
} from "@/hooks/use-footprints";
import { formatDateTime } from "@/lib/format";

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
