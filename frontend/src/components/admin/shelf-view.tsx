"use client";

/* eslint-disable @next/next/no-img-element */

import {
  BookOpenIcon,
  HistoryIcon,
  ImagePlusIcon,
  PencilIcon,
  PlusIcon,
  Trash2Icon,
} from "lucide-react";
import { useState } from "react";

import { ConfirmDialog } from "@/components/admin/confirm-dialog";
import { AdminPager, MediaPickerDialog } from "@/components/admin/media-picker-dialog";
import { AdminPageActions } from "@/components/admin/page-actions";
import { RevisionHistoryDialog } from "@/components/admin/revision-history-dialog";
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
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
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
  useAdminShelf,
  useCreateShelf,
  useDeleteShelf,
  useUpdateShelf,
  type ShelfAdmin,
} from "@/hooks/use-content";
import { SHELF_KIND_LABEL, SHELF_STATUS_LABEL } from "@/lib/labels";

export function AdminShelfView() {
  const [page, setPage] = useState(1);
  const shelfQuery = useAdminShelf(page);
  const createShelf = useCreateShelf();
  const updateShelf = useUpdateShelf();
  const deleteShelf = useDeleteShelf();

  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<ShelfAdmin | null>(null);
  const [kind, setKind] = useState<"book" | "movie" | "series">("book");
  const [title, setTitle] = useState("");
  const [creator, setCreator] = useState("");
  const [status, setStatus] = useState<"wishlist" | "doing" | "done">("done");
  const [rating, setRating] = useState("");
  const [finishedAt, setFinishedAt] = useState("");
  const [review, setReview] = useState("");
  const [coverId, setCoverId] = useState<string | null>(null);
  const [coverUrl, setCoverUrl] = useState<string | null>(null);
  const [coverPickerOpen, setCoverPickerOpen] = useState(false);
  const [deleting, setDeleting] = useState<ShelfAdmin | null>(null);
  const [historyTarget, setHistoryTarget] = useState<ShelfAdmin | null>(null);

  const data = shelfQuery.data;

  function openCreate() {
    setEditing(null);
    setKind("book");
    setTitle("");
    setCreator("");
    setStatus("done");
    setRating("");
    setFinishedAt("");
    setReview("");
    setCoverId(null);
    setCoverUrl(null);
    setDialogOpen(true);
  }

  function openEdit(item: ShelfAdmin) {
    setEditing(item);
    setKind(item.kind);
    setTitle(item.title);
    setCreator(item.creator ?? "");
    setStatus(item.status);
    setRating(item.rating ? String(item.rating) : "");
    setFinishedAt(item.finished_at ?? "");
    setReview(item.review ?? "");
    setCoverId(item.cover_media_id ?? null);
    setCoverUrl(item.cover_url ?? null);
    setDialogOpen(true);
  }

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (!title.trim()) {
      toast.add({ title: "请填写标题", type: "error" });
      return;
    }
    const parsedRating = rating.trim() ? Number.parseInt(rating, 10) : null;
    if (parsedRating !== null && (Number.isNaN(parsedRating) || parsedRating < 1 || parsedRating > 10)) {
      toast.add({ title: "评分需要在 1–10 之间", type: "error" });
      return;
    }
    const payload = {
      kind,
      title: title.trim(),
      creator: creator.trim() || null,
      cover_media_id: coverId,
      rating: parsedRating,
      status,
      review: review.trim() || null,
      finished_at: finishedAt || null,
    };
    try {
      if (editing) {
        await updateShelf.mutateAsync({ id: editing.id, payload });
        toast.add({ title: "条目已更新", type: "success" });
      } else {
        await createShelf.mutateAsync(payload);
        toast.add({ title: "条目已添加", type: "success" });
      }
      setDialogOpen(false);
    } catch (error) {
      toast.add({ title: "保存失败", description: (error as Error).message, type: "error" });
    }
  }

  async function handleDelete() {
    if (!deleting) return;
    try {
      await deleteShelf.mutateAsync(deleting.id);
      toast.add({ title: "条目已删除", type: "success" });
      setDeleting(null);
    } catch (error) {
      toast.add({ title: "删除失败", description: (error as Error).message, type: "error" });
    }
  }

  return (
    <>
      <AdminPageActions>
        <Button onClick={openCreate}>
          <PlusIcon data-icon="inline-start" />
          添加条目
        </Button>
      </AdminPageActions>

      <section className="admin-glass-card overflow-hidden rounded-2xl">
        {shelfQuery.isPending ? (
          <div className="flex flex-col gap-2 p-4">
            {Array.from({ length: 4 }).map((_, index) => (
              <Skeleton key={index} className="h-12 rounded-lg" />
            ))}
          </div>
        ) : shelfQuery.isError ? (
          <Alert variant="destructive" className="m-4">
            <AlertTitle>书影加载失败</AlertTitle>
            <AlertDescription>{(shelfQuery.error as Error).message}</AlertDescription>
          </Alert>
        ) : !data || data.items.length === 0 ? (
          <Empty className="border-0 py-12">
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <BookOpenIcon />
              </EmptyMedia>
              <EmptyTitle>还没有条目</EmptyTitle>
              <EmptyDescription>添加第一本书或第一部电影。</EmptyDescription>
            </EmptyHeader>
          </Empty>
        ) : (
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>封面</TableHead>
                  <TableHead>标题</TableHead>
                  <TableHead>类型</TableHead>
                  <TableHead>作者 / 导演</TableHead>
                  <TableHead className="text-right">评分</TableHead>
                  <TableHead>状态</TableHead>
                  <TableHead>完成日期</TableHead>
                  <TableHead className="w-24 text-right">操作</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.items.map((item) => (
                  <TableRow key={item.id}>
                    <TableCell>
                      {item.cover_url ? (
                        <img
                          src={item.cover_url}
                          alt={item.title}
                          className="h-12 w-9 rounded object-cover"
                        />
                      ) : (
                        <span className="grid h-12 w-9 place-items-center rounded bg-muted text-sm text-muted-foreground">
                          {item.title.slice(0, 1)}
                        </span>
                      )}
                    </TableCell>
                    <TableCell className="font-medium">{item.title}</TableCell>
                    <TableCell>
                      <Badge variant="secondary">{SHELF_KIND_LABEL[item.kind] ?? item.kind}</Badge>
                    </TableCell>
                    <TableCell className="text-muted-foreground">{item.creator || "—"}</TableCell>
                    <TableCell className="text-right tabular-nums">
                      {item.rating ? `${item.rating}/10` : "—"}
                    </TableCell>
                    <TableCell className="text-muted-foreground">
                      {SHELF_STATUS_LABEL[item.status] ?? item.status}
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground">
                      {item.finished_at || "—"}
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center justify-end gap-1">
                        <Button
                          variant="ghost"
                          size="icon-sm"
                          aria-label={`历史版本 ${item.title}`}
                          title="历史版本"
                          onClick={() => setHistoryTarget(item)}
                        >
                          <HistoryIcon data-icon="inline-start" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon-sm"
                          aria-label={`编辑 ${item.title}`}
                          onClick={() => openEdit(item)}
                        >
                          <PencilIcon data-icon="inline-start" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon-sm"
                          className="text-destructive hover:text-destructive"
                          aria-label={`删除 ${item.title}`}
                          onClick={() => setDeleting(item)}
                        >
                          <Trash2Icon data-icon="inline-start" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
        {data && data.pages > 1 ? (
          <div className="border-t border-border px-4 py-3">
            <AdminPager page={page} pages={data.pages} total={data.total} onPage={setPage} />
          </div>
        ) : null}
      </section>

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="sm:max-w-xl">
          <DialogHeader>
            <DialogTitle>{editing ? "编辑条目" : "添加条目"}</DialogTitle>
            <DialogDescription>填写书影信息与评价，评分范围为 1–10。</DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSubmit}>
            <FieldGroup>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field>
                  <FieldLabel>类型</FieldLabel>
                  <Select
                    value={kind}
                    onValueChange={(value) => {
                      if (value === "book" || value === "movie" || value === "series") {
                        setKind(value);
                      }
                    }}
                  >
                    <SelectTrigger className="w-full">
                      <SelectValue>{SHELF_KIND_LABEL[kind]}</SelectValue>
                    </SelectTrigger>
                    <SelectContent>
                      <SelectGroup>
                        <SelectItem value="book">书籍</SelectItem>
                        <SelectItem value="movie">电影</SelectItem>
                        <SelectItem value="series">剧集</SelectItem>
                      </SelectGroup>
                    </SelectContent>
                  </Select>
                </Field>
                <Field>
                  <FieldLabel>状态</FieldLabel>
                  <Select
                    value={status}
                    onValueChange={(value) => {
                      if (value === "wishlist" || value === "doing" || value === "done") {
                        setStatus(value);
                      }
                    }}
                  >
                    <SelectTrigger className="w-full">
                      <SelectValue>{SHELF_STATUS_LABEL[status]}</SelectValue>
                    </SelectTrigger>
                    <SelectContent>
                      <SelectGroup>
                        <SelectItem value="done">看过 / 读过</SelectItem>
                        <SelectItem value="doing">在看 / 在读</SelectItem>
                        <SelectItem value="wishlist">想看 / 想读</SelectItem>
                      </SelectGroup>
                    </SelectContent>
                  </Select>
                </Field>
              </div>
              <Field>
                <FieldLabel htmlFor="shelf-title">标题</FieldLabel>
                <Input
                  id="shelf-title"
                  value={title}
                  onChange={(event) => setTitle(event.target.value)}
                  maxLength={200}
                  required
                />
              </Field>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field>
                  <FieldLabel htmlFor="shelf-creator">作者 / 导演</FieldLabel>
                  <Input
                    id="shelf-creator"
                    value={creator}
                    onChange={(event) => setCreator(event.target.value)}
                    maxLength={200}
                  />
                </Field>
                <div className="grid grid-cols-2 gap-4">
                  <Field>
                    <FieldLabel htmlFor="shelf-rating">评分 (1–10)</FieldLabel>
                    <Input
                      id="shelf-rating"
                      type="number"
                      min={1}
                      max={10}
                      value={rating}
                      onChange={(event) => setRating(event.target.value)}
                    />
                  </Field>
                  <Field>
                    <FieldLabel htmlFor="shelf-date">完成日期</FieldLabel>
                    <Input
                      id="shelf-date"
                      type="date"
                      value={finishedAt}
                      onChange={(event) => setFinishedAt(event.target.value)}
                    />
                  </Field>
                </div>
              </div>
              <Field>
                <FieldLabel>封面图</FieldLabel>
                {coverUrl ? (
                  <div className="flex items-center gap-3">
                    <img src={coverUrl} alt="封面" className="h-20 w-14 rounded object-cover" />
                    <Button type="button" variant="outline" size="sm" onClick={() => setCoverPickerOpen(true)}>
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
              <Field>
                <FieldLabel htmlFor="shelf-review">短评</FieldLabel>
                <Textarea
                  id="shelf-review"
                  value={review}
                  onChange={(event) => setReview(event.target.value)}
                  rows={3}
                  placeholder="写一句评价…"
                />
              </Field>
            </FieldGroup>
            <DialogFooter className="mt-4">
              <Button type="button" variant="outline" onClick={() => setDialogOpen(false)}>
                取消
              </Button>
              <Button type="submit" disabled={createShelf.isPending || updateShelf.isPending}>
                {editing ? "保存修改" : "添加条目"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <MediaPickerDialog
        open={coverPickerOpen}
        onOpenChange={setCoverPickerOpen}
        title="选择封面"
        onSelect={(media) => {
          setCoverId(media.id);
          setCoverUrl(media.url);
        }}
        selectedId={coverId}
      />

      <ConfirmDialog
        open={Boolean(deleting)}
        onOpenChange={(open) => !open && setDeleting(null)}
        title="删除条目"
        description={`确定删除「${deleting?.title ?? ""}」吗？`}
        confirmLabel="删除"
        pending={deleteShelf.isPending}
        onConfirm={() => void handleDelete()}
      />

      <RevisionHistoryDialog
        open={Boolean(historyTarget)}
        onOpenChange={(open) => !open && setHistoryTarget(null)}
        entityType="shelf"
        entityId={historyTarget?.id ?? null}
        entityTitle={historyTarget?.title ?? ""}
      />
    </>
  );
}
