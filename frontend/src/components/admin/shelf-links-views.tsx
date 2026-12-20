"use client";

/* eslint-disable @next/next/no-img-element */

import { BookOpenIcon, ImagePlusIcon, LinkIcon, PencilIcon, PlusIcon, Trash2Icon } from "lucide-react";
import { useState } from "react";

import { ConfirmDialog } from "@/components/admin/confirm-dialog";
import { AdminPager, MediaPickerDialog } from "@/components/admin/media-picker-dialog";
import { AdminPageHeader } from "@/components/admin/page-header";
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
import { Switch } from "@/components/ui/switch";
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
  useAdminLinks,
  useAdminShelf,
  useCreateLink,
  useCreateShelf,
  useDeleteLink,
  useDeleteShelf,
  useUpdateLink,
  useUpdateShelf,
  type LinkAdmin,
  type ShelfAdmin,
} from "@/hooks/use-content";
import { formatDate } from "@/lib/format";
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
      <AdminPageHeader title="书影" description="记录读过的书、看过的电影与剧集，前台书影页展示。">
        <Button onClick={openCreate}>
          <PlusIcon data-icon="inline-start" />
          添加条目
        </Button>
      </AdminPageHeader>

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
    </>
  );
}

export function AdminLinksView() {
  const linksQuery = useAdminLinks();
  const createLink = useCreateLink();
  const updateLink = useUpdateLink();
  const deleteLink = useDeleteLink();
  const links = linksQuery.data ?? [];

  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<LinkAdmin | null>(null);
  const [name, setName] = useState("");
  const [url, setUrl] = useState("");
  const [description, setDescription] = useState("");
  const [avatarUrl, setAvatarUrl] = useState("");
  const [sortOrder, setSortOrder] = useState("0");
  const [isActive, setIsActive] = useState(true);
  const [avatarPickerOpen, setAvatarPickerOpen] = useState(false);
  const [deleting, setDeleting] = useState<LinkAdmin | null>(null);

  function openCreate() {
    setEditing(null);
    setName("");
    setUrl("");
    setDescription("");
    setAvatarUrl("");
    setSortOrder(String(links.length));
    setIsActive(true);
    setDialogOpen(true);
  }

  function openEdit(link: LinkAdmin) {
    setEditing(link);
    setName(link.name);
    setUrl(link.url);
    setDescription(link.description ?? "");
    setAvatarUrl(link.avatar_url ?? "");
    setSortOrder(String(link.sort_order));
    setIsActive(link.is_active);
    setDialogOpen(true);
  }

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (!name.trim() || !url.trim()) {
      toast.add({ title: "请填写名称和网址", type: "error" });
      return;
    }
    const payload = {
      name: name.trim(),
      url: url.trim(),
      description: description.trim() || null,
      avatar_url: avatarUrl.trim() || null,
      sort_order: Number.parseInt(sortOrder || "0", 10) || 0,
      is_active: isActive,
    };
    try {
      if (editing) {
        await updateLink.mutateAsync({ id: editing.id, payload });
        toast.add({ title: "友链已更新", type: "success" });
      } else {
        await createLink.mutateAsync(payload);
        toast.add({ title: "友链已添加", type: "success" });
      }
      setDialogOpen(false);
    } catch (error) {
      toast.add({ title: "保存失败", description: (error as Error).message, type: "error" });
    }
  }

  async function handleDelete() {
    if (!deleting) return;
    try {
      await deleteLink.mutateAsync(deleting.id);
      toast.add({ title: "友链已删除", type: "success" });
      setDeleting(null);
    } catch (error) {
      toast.add({ title: "删除失败", description: (error as Error).message, type: "error" });
    }
  }

  return (
    <>
      <AdminPageHeader title="友链" description="管理前台友链页展示的友情链接。">
        <Button onClick={openCreate}>
          <PlusIcon data-icon="inline-start" />
          添加友链
        </Button>
      </AdminPageHeader>

      <section className="admin-glass-card overflow-hidden rounded-2xl">
        {linksQuery.isPending ? (
          <div className="flex flex-col gap-2 p-4">
            {Array.from({ length: 4 }).map((_, index) => (
              <Skeleton key={index} className="h-12 rounded-lg" />
            ))}
          </div>
        ) : linksQuery.isError ? (
          <Alert variant="destructive" className="m-4">
            <AlertTitle>友链加载失败</AlertTitle>
            <AlertDescription>{(linksQuery.error as Error).message}</AlertDescription>
          </Alert>
        ) : links.length === 0 ? (
          <Empty className="border-0 py-12">
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <LinkIcon />
              </EmptyMedia>
              <EmptyTitle>还没有友链</EmptyTitle>
              <EmptyDescription>添加第一个朋友网站。</EmptyDescription>
            </EmptyHeader>
          </Empty>
        ) : (
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>名称</TableHead>
                  <TableHead>网址</TableHead>
                  <TableHead>描述</TableHead>
                  <TableHead className="text-right">排序</TableHead>
                  <TableHead>状态</TableHead>
                  <TableHead className="w-24 text-right">操作</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {links.map((link) => (
                  <TableRow key={link.id}>
                    <TableCell>
                      <div className="flex items-center gap-2">
                        {link.avatar_url ? (
                          <img
                            src={link.avatar_url}
                            alt={link.name}
                            className="size-8 rounded-full object-cover"
                          />
                        ) : (
                          <span className="grid size-8 place-items-center rounded-full bg-primary/12 text-xs font-semibold text-primary">
                            {link.name.slice(0, 1)}
                          </span>
                        )}
                        <span className="font-medium">{link.name}</span>
                      </div>
                    </TableCell>
                    <TableCell className="max-w-[220px] truncate font-mono text-xs text-muted-foreground">
                      {link.url}
                    </TableCell>
                    <TableCell className="max-w-[220px] truncate text-muted-foreground">
                      {link.description || "—"}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">{link.sort_order}</TableCell>
                    <TableCell>
                      <Badge variant={link.is_active ? "default" : "secondary"}>
                        {link.is_active ? "显示" : "隐藏"}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center justify-end gap-1">
                        <Button
                          variant="ghost"
                          size="icon-sm"
                          aria-label={`编辑 ${link.name}`}
                          onClick={() => openEdit(link)}
                        >
                          <PencilIcon data-icon="inline-start" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon-sm"
                          className="text-destructive hover:text-destructive"
                          aria-label={`删除 ${link.name}`}
                          onClick={() => setDeleting(link)}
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
      </section>

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>{editing ? "编辑友链" : "添加友链"}</DialogTitle>
            <DialogDescription>填写名称、网址与简介，可设置排序与是否显示。</DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSubmit}>
            <FieldGroup>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field>
                  <FieldLabel htmlFor="link-name">名称</FieldLabel>
                  <Input
                    id="link-name"
                    value={name}
                    onChange={(event) => setName(event.target.value)}
                    maxLength={100}
                    required
                  />
                </Field>
                <Field>
                  <FieldLabel htmlFor="link-sort">排序值</FieldLabel>
                  <Input
                    id="link-sort"
                    type="number"
                    value={sortOrder}
                    onChange={(event) => setSortOrder(event.target.value)}
                  />
                </Field>
              </div>
              <Field>
                <FieldLabel htmlFor="link-url">网址</FieldLabel>
                <Input
                  id="link-url"
                  value={url}
                  onChange={(event) => setUrl(event.target.value)}
                  placeholder="https://example.com"
                  maxLength={500}
                  required
                />
              </Field>
              <Field>
                <FieldLabel htmlFor="link-desc">描述</FieldLabel>
                <Input
                  id="link-desc"
                  value={description}
                  onChange={(event) => setDescription(event.target.value)}
                  placeholder="一句话介绍这个网站"
                  maxLength={500}
                />
              </Field>
              <Field>
                <FieldLabel htmlFor="link-avatar">头像地址</FieldLabel>
                <div className="flex gap-2">
                  <Input
                    id="link-avatar"
                    value={avatarUrl}
                    onChange={(event) => setAvatarUrl(event.target.value)}
                    placeholder="https://… 或从媒体库选择"
                    maxLength={500}
                  />
                  <Button
                    type="button"
                    variant="outline"
                    size="icon"
                    aria-label="从媒体库选择头像"
                    onClick={() => setAvatarPickerOpen(true)}
                  >
                    <ImagePlusIcon data-icon="inline-start" />
                  </Button>
                </div>
              </Field>
              <Field orientation="horizontal">
                <Switch
                  id="link-active"
                  checked={isActive}
                  onCheckedChange={(checked) => setIsActive(Boolean(checked))}
                />
                <FieldLabel htmlFor="link-active">在前台友链页显示</FieldLabel>
              </Field>
            </FieldGroup>
            <DialogFooter className="mt-4">
              <Button type="button" variant="outline" onClick={() => setDialogOpen(false)}>
                取消
              </Button>
              <Button type="submit" disabled={createLink.isPending || updateLink.isPending}>
                {editing ? "保存修改" : "添加友链"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <MediaPickerDialog
        open={avatarPickerOpen}
        onOpenChange={setAvatarPickerOpen}
        title="选择头像"
        onSelect={(media) => setAvatarUrl(media.url)}
      />

      <ConfirmDialog
        open={Boolean(deleting)}
        onOpenChange={(open) => !open && setDeleting(null)}
        title="删除友链"
        description={`确定删除友链「${deleting?.name ?? ""}」吗？`}
        confirmLabel="删除"
        pending={deleteLink.isPending}
        onConfirm={() => void handleDelete()}
      />
    </>
  );
}

export { formatDate };
