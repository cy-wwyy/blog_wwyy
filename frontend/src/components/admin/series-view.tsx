"use client";

import { LayersIcon, PencilIcon, PlusIcon, Trash2Icon } from "lucide-react";
import { useState } from "react";

import { ConfirmDialog } from "@/components/admin/confirm-dialog";
import { AdminPageActions } from "@/components/admin/page-actions";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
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
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import { Field, FieldDescription, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Spinner } from "@/components/ui/spinner";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "@/components/ui/toast";
import {
  useAdminSeries,
  useCreateSeries,
  useDeleteSeries,
  useUpdateSeries,
  type SeriesAdmin,
} from "@/hooks/use-series";
import { formatDateTime } from "@/lib/format";

export function AdminSeriesView() {
  const seriesQuery = useAdminSeries();
  const createSeries = useCreateSeries();
  const updateSeries = useUpdateSeries();
  const deleteSeries = useDeleteSeries();

  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<SeriesAdmin | null>(null);
  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [description, setDescription] = useState("");
  const [deleting, setDeleting] = useState<SeriesAdmin | null>(null);

  function openCreate() {
    setEditing(null);
    setName("");
    setSlug("");
    setDescription("");
    setDialogOpen(true);
  }

  function openEdit(series: SeriesAdmin) {
    setEditing(series);
    setName(series.name);
    setSlug(series.slug);
    setDescription(series.description ?? "");
    setDialogOpen(true);
  }

  async function handleSave() {
    const trimmedName = name.trim();
    if (!trimmedName) {
      toast.add({ title: "请填写系列名称", type: "error" });
      return;
    }
    const payload = {
      name: trimmedName,
      slug: slug.trim() || undefined,
      description: description.trim() || null,
    };
    try {
      if (editing) {
        await updateSeries.mutateAsync({ id: editing.id, payload });
        toast.add({ title: "系列已更新", description: trimmedName, type: "success" });
      } else {
        await createSeries.mutateAsync(payload);
        toast.add({ title: "系列已创建", description: trimmedName, type: "success" });
      }
      setDialogOpen(false);
    } catch (error) {
      toast.add({ title: "保存失败", description: (error as Error).message, type: "error" });
    }
  }

  async function handleDelete() {
    if (!deleting) return;
    try {
      await deleteSeries.mutateAsync(deleting.id);
      toast.add({ title: "系列已删除", description: deleting.name, type: "success" });
      setDeleting(null);
    } catch (error) {
      toast.add({ title: "删除失败", description: (error as Error).message, type: "error" });
    }
  }

  const saving = createSeries.isPending || updateSeries.isPending;
  const data = seriesQuery.data ?? [];

  return (
    <>
      <AdminPageActions>
        <Button onClick={openCreate}>
          <PlusIcon data-icon="inline-start" />
          新建系列
        </Button>
      </AdminPageActions>

      {seriesQuery.isPending ? (
        <div className="flex flex-col gap-2">
          {Array.from({ length: 4 }).map((_, index) => (
            <Skeleton key={index} className="h-14 rounded-xl" />
          ))}
        </div>
      ) : seriesQuery.isError ? (
        <Alert variant="destructive">
          <AlertTitle>系列加载失败</AlertTitle>
          <AlertDescription>{(seriesQuery.error as Error).message}</AlertDescription>
        </Alert>
      ) : data.length === 0 ? (
        <section className="admin-glass-card rounded-2xl p-5 sm:p-6">
          <Empty className="border-0 py-12">
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <LayersIcon />
              </EmptyMedia>
              <EmptyTitle>还没有系列</EmptyTitle>
              <EmptyDescription>
                创建系列后，可在文章设置里把文章归入系列并调整顺序。
              </EmptyDescription>
            </EmptyHeader>
          </Empty>
        </section>
      ) : (
        <section className="admin-glass-card overflow-hidden rounded-2xl">
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>系列</TableHead>
                  <TableHead>简介</TableHead>
                  <TableHead className="text-right">文章</TableHead>
                  <TableHead>更新时间</TableHead>
                  <TableHead className="w-24 text-right">操作</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.map((series) => (
                  <TableRow key={series.id}>
                    <TableCell>
                      <div className="flex flex-col gap-0.5">
                        <span className="font-medium">{series.name}</span>
                        <span className="font-mono text-[11px] text-muted-foreground">
                          /series/{series.slug}
                        </span>
                      </div>
                    </TableCell>
                    <TableCell className="max-w-[360px] text-sm text-muted-foreground">
                      <span className="line-clamp-2">{series.description || "—"}</span>
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      {series.post_count}
                    </TableCell>
                    <TableCell className="text-xs whitespace-nowrap text-muted-foreground">
                      {formatDateTime(series.updated_at)}
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center justify-end gap-0.5">
                        <Button
                          variant="ghost"
                          size="icon-sm"
                          aria-label={`编辑 ${series.name}`}
                          title="编辑"
                          onClick={() => openEdit(series)}
                        >
                          <PencilIcon />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon-sm"
                          className="text-destructive hover:text-destructive"
                          aria-label={`删除 ${series.name}`}
                          title="删除"
                          onClick={() => setDeleting(series)}
                        >
                          <Trash2Icon />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </section>
      )}

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>{editing ? "编辑系列" : "新建系列"}</DialogTitle>
            <DialogDescription>
              系列用于把同一主题的文章按顺序串起来，在前台形成专栏阅读。
            </DialogDescription>
          </DialogHeader>
          <FieldGroup>
            <Field>
              <FieldLabel htmlFor="series-name">名称</FieldLabel>
              <Input
                id="series-name"
                value={name}
                onChange={(event) => setName(event.target.value)}
                maxLength={100}
                placeholder="例如：从零搭建个人博客"
                autoFocus
              />
            </Field>
            <Field>
              <FieldLabel htmlFor="series-slug">Slug（可选）</FieldLabel>
              <Input
                id="series-slug"
                value={slug}
                onChange={(event) => setSlug(event.target.value)}
                maxLength={100}
                placeholder="留空根据名称自动生成"
                className="font-mono text-xs"
              />
              <FieldDescription>系列页地址：/series/&lt;slug&gt;</FieldDescription>
            </Field>
            <Field>
              <FieldLabel htmlFor="series-description">简介</FieldLabel>
              <Textarea
                id="series-description"
                value={description}
                onChange={(event) => setDescription(event.target.value)}
                rows={3}
                placeholder="这个系列讲什么？"
              />
            </Field>
          </FieldGroup>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setDialogOpen(false)}>
              取消
            </Button>
            <Button type="button" disabled={saving} onClick={() => void handleSave()}>
              {saving ? <Spinner data-icon="inline-start" /> : null}
              {editing ? "保存修改" : "创建系列"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={Boolean(deleting)}
        onOpenChange={(open) => !open && setDeleting(null)}
        title="删除系列"
        description={`确定删除「${deleting?.name ?? ""}」吗？系列下的文章不会被删除，但会解除与系列的关联。`}
        confirmLabel="删除系列"
        pending={deleteSeries.isPending}
        onConfirm={() => void handleDelete()}
      />
    </>
  );
}
