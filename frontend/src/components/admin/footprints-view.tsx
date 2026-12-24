"use client";

/* eslint-disable @next/next/no-img-element */

import {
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
  useAdminJourneys,
  useAdminStandaloneFootprints,
  useDeleteFootprint,
  useDeleteJourney,
  type FootprintAdmin,
  type JourneyAdmin,
} from "@/hooks/use-footprints";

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
