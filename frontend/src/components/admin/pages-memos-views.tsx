"use client";

import { FilesIcon, PencilIcon, PlusIcon, Trash2Icon, ZapIcon } from "lucide-react";
import { useState } from "react";

import { ConfirmDialog } from "@/components/admin/confirm-dialog";
import { AdminPager } from "@/components/admin/media-picker-dialog";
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
import { Field, FieldDescription, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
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
  useAdminMemos,
  useAdminPages,
  useCreateMemo,
  useCreatePage,
  useDeleteMemo,
  useDeletePage,
  useUpdateMemo,
  useUpdatePage,
  type MemoAdmin,
  type PageAdmin,
} from "@/hooks/use-content";
import { formatDateTime } from "@/lib/format";

export function AdminPagesView() {
  const [page, setPage] = useState(1);
  const pagesQuery = useAdminPages(page);
  const createPage = useCreatePage();
  const updatePage = useUpdatePage();
  const deletePage = useDeletePage();
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<PageAdmin | null>(null);
  const [title, setTitle] = useState("");
  const [slug, setSlug] = useState("");
  const [content, setContent] = useState("");
  const [isPublished, setIsPublished] = useState(true);
  const [deleting, setDeleting] = useState<PageAdmin | null>(null);

  const data = pagesQuery.data;

  function openCreate() {
    setEditing(null);
    setTitle("");
    setSlug("");
    setContent("");
    setIsPublished(true);
    setDialogOpen(true);
  }

  function openEdit(item: PageAdmin) {
    setEditing(item);
    setTitle(item.title);
    setSlug(item.slug);
    setContent(item.content);
    setIsPublished(item.is_published);
    setDialogOpen(true);
  }

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (!title.trim()) {
      toast.add({ title: "请填写页面标题", type: "error" });
      return;
    }
    const payload = {
      title: title.trim(),
      slug: slug.trim() || null,
      content,
      is_published: isPublished,
    };
    try {
      if (editing) {
        await updatePage.mutateAsync({ id: editing.id, payload });
        toast.add({ title: "页面已更新", description: title.trim(), type: "success" });
      } else {
        await createPage.mutateAsync(payload);
        toast.add({ title: "页面已创建", description: title.trim(), type: "success" });
      }
      setDialogOpen(false);
    } catch (error) {
      toast.add({ title: "保存失败", description: (error as Error).message, type: "error" });
    }
  }

  async function handleDelete() {
    if (!deleting) return;
    try {
      await deletePage.mutateAsync(deleting.id);
      toast.add({ title: "页面已删除", type: "success" });
      setDeleting(null);
    } catch (error) {
      toast.add({ title: "删除失败", description: (error as Error).message, type: "error" });
    }
  }

  return (
    <>
      <AdminPageHeader
        title="页面"
        description="管理独立页面（Markdown）。slug 为 about 的页面会作为前台「关于」页。"
      >
        <Button onClick={openCreate}>
          <PlusIcon data-icon="inline-start" />
          新建页面
        </Button>
      </AdminPageHeader>

      <section className="admin-glass-card overflow-hidden rounded-2xl">
        {pagesQuery.isPending ? (
          <div className="flex flex-col gap-2 p-4">
            {Array.from({ length: 3 }).map((_, index) => (
              <Skeleton key={index} className="h-11 rounded-lg" />
            ))}
          </div>
        ) : pagesQuery.isError ? (
          <Alert variant="destructive" className="m-4">
            <AlertTitle>页面加载失败</AlertTitle>
            <AlertDescription>{(pagesQuery.error as Error).message}</AlertDescription>
          </Alert>
        ) : !data || data.items.length === 0 ? (
          <Empty className="border-0 py-12">
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <FilesIcon />
              </EmptyMedia>
              <EmptyTitle>还没有独立页面</EmptyTitle>
              <EmptyDescription>创建关于页或其他独立页面。</EmptyDescription>
            </EmptyHeader>
          </Empty>
        ) : (
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>标题</TableHead>
                  <TableHead>Slug</TableHead>
                  <TableHead>状态</TableHead>
                  <TableHead>更新时间</TableHead>
                  <TableHead className="w-24 text-right">操作</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.items.map((item) => (
                  <TableRow key={item.id}>
                    <TableCell className="font-medium">{item.title}</TableCell>
                    <TableCell className="font-mono text-xs text-muted-foreground">
                      {item.slug === "about" ? "about → /about" : item.slug}
                    </TableCell>
                    <TableCell>
                      <Badge variant={item.is_published ? "default" : "secondary"}>
                        {item.is_published ? "已发布" : "隐藏"}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground">
                      {formatDateTime(item.updated_at)}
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
        <DialogContent className="sm:max-w-3xl">
          <DialogHeader>
            <DialogTitle>{editing ? "编辑页面" : "新建页面"}</DialogTitle>
            <DialogDescription>正文使用 Markdown，支持标题、列表、引用、表格与代码块。</DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSubmit}>
            <FieldGroup>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field>
                  <FieldLabel htmlFor="page-title">标题</FieldLabel>
                  <Input
                    id="page-title"
                    value={title}
                    onChange={(event) => setTitle(event.target.value)}
                    maxLength={200}
                    required
                  />
                </Field>
                <Field>
                  <FieldLabel htmlFor="page-slug">Slug</FieldLabel>
                  <Input
                    id="page-slug"
                    value={slug}
                    onChange={(event) => setSlug(event.target.value)}
                    placeholder="留空自动生成，例如 about"
                    maxLength={200}
                  />
                </Field>
              </div>
              <Field orientation="horizontal">
                <Switch
                  id="page-published"
                  checked={isPublished}
                  onCheckedChange={(checked) => setIsPublished(Boolean(checked))}
                />
                <FieldLabel htmlFor="page-published">发布（前台可见）</FieldLabel>
              </Field>
              <Field>
                <FieldLabel htmlFor="page-content">正文（Markdown）</FieldLabel>
                <Textarea
                  id="page-content"
                  value={content}
                  onChange={(event) => setContent(event.target.value)}
                  rows={14}
                  className="font-mono text-[13px] leading-relaxed"
                  placeholder="## 关于我&#10;&#10;写点什么…"
                />
                <FieldDescription>修改 slug 会使旧链接失效。</FieldDescription>
              </Field>
            </FieldGroup>
            <DialogFooter className="mt-4">
              <Button type="button" variant="outline" onClick={() => setDialogOpen(false)}>
                取消
              </Button>
              <Button type="submit" disabled={createPage.isPending || updatePage.isPending}>
                {editing ? "保存修改" : "创建页面"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={Boolean(deleting)}
        onOpenChange={(open) => !open && setDeleting(null)}
        title="删除页面"
        description={`确定删除页面「${deleting?.title ?? ""}」吗？删除后前台对应地址将不可访问。`}
        confirmLabel="删除页面"
        pending={deletePage.isPending}
        onConfirm={() => void handleDelete()}
      />
    </>
  );
}

export function AdminMemosView() {
  const [page, setPage] = useState(1);
  const memosQuery = useAdminMemos(page);
  const createMemo = useCreateMemo();
  const updateMemo = useUpdateMemo();
  const deleteMemo = useDeleteMemo();
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<MemoAdmin | null>(null);
  const [content, setContent] = useState("");
  const [deleting, setDeleting] = useState<MemoAdmin | null>(null);

  const data = memosQuery.data;

  function openCreate() {
    setEditing(null);
    setContent("");
    setDialogOpen(true);
  }

  function openEdit(memo: MemoAdmin) {
    setEditing(memo);
    setContent(memo.content);
    setDialogOpen(true);
  }

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (!content.trim()) {
      toast.add({ title: "请填写闪念内容", type: "error" });
      return;
    }
    try {
      if (editing) {
        await updateMemo.mutateAsync({ id: editing.id, payload: { content: content.trim() } });
        toast.add({ title: "闪念已更新", type: "success" });
      } else {
        await createMemo.mutateAsync({ content: content.trim() });
        toast.add({ title: "闪念已发布", type: "success" });
      }
      setDialogOpen(false);
    } catch (error) {
      toast.add({ title: "保存失败", description: (error as Error).message, type: "error" });
    }
  }

  async function handleDelete() {
    if (!deleting) return;
    try {
      await deleteMemo.mutateAsync(deleting.id);
      toast.add({ title: "闪念已删除", type: "success" });
      setDeleting(null);
    } catch (error) {
      toast.add({ title: "删除失败", description: (error as Error).message, type: "error" });
    }
  }

  return (
    <>
      <AdminPageHeader title="闪念" description="记录短的随想与片段，前台按日期时间线展示。">
        <Button onClick={openCreate}>
          <PlusIcon data-icon="inline-start" />
          写一条闪念
        </Button>
      </AdminPageHeader>

      {memosQuery.isPending ? (
        <div className="flex flex-col gap-3">
          {Array.from({ length: 4 }).map((_, index) => (
            <Skeleton key={index} className="h-20 rounded-2xl" />
          ))}
        </div>
      ) : memosQuery.isError ? (
        <Alert variant="destructive">
          <AlertTitle>闪念加载失败</AlertTitle>
          <AlertDescription>{(memosQuery.error as Error).message}</AlertDescription>
        </Alert>
      ) : !data || data.items.length === 0 ? (
        <section className="admin-glass-card rounded-2xl p-5 sm:p-6">
          <Empty className="border-0 py-12">
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <ZapIcon />
              </EmptyMedia>
              <EmptyTitle>还没有闪念</EmptyTitle>
              <EmptyDescription>写一条短句，记录此刻的想法。</EmptyDescription>
            </EmptyHeader>
          </Empty>
        </section>
      ) : (
        <>
          <div className="flex flex-col gap-3">
            {data.items.map((memo) => (
              <article
                key={memo.id}
                className="admin-glass-card flex items-start justify-between gap-4 rounded-2xl p-4 sm:p-5"
              >
                <div className="flex min-w-0 flex-col gap-2">
                  <p className="text-sm leading-relaxed whitespace-pre-wrap">{memo.content}</p>
                  <span className="text-xs text-muted-foreground">
                    {formatDateTime(memo.created_at)}
                  </span>
                </div>
                <div className="flex shrink-0 items-center gap-1">
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    aria-label="编辑闪念"
                    onClick={() => openEdit(memo)}
                  >
                    <PencilIcon data-icon="inline-start" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    className="text-destructive hover:text-destructive"
                    aria-label="删除闪念"
                    onClick={() => setDeleting(memo)}
                  >
                    <Trash2Icon data-icon="inline-start" />
                  </Button>
                </div>
              </article>
            ))}
          </div>
          <AdminPager page={page} pages={data.pages} total={data.total} onPage={setPage} />
        </>
      )}

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>{editing ? "编辑闪念" : "写一条闪念"}</DialogTitle>
            <DialogDescription>支持简单的 Markdown 格式，最多 5000 字。</DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSubmit}>
            <FieldGroup>
              <Field>
                <FieldLabel htmlFor="memo-content">内容</FieldLabel>
                <Textarea
                  id="memo-content"
                  value={content}
                  onChange={(event) => setContent(event.target.value)}
                  rows={5}
                  maxLength={5000}
                  placeholder="此刻在想什么？"
                  autoFocus
                />
              </Field>
            </FieldGroup>
            <DialogFooter className="mt-4">
              <Button type="button" variant="outline" onClick={() => setDialogOpen(false)}>
                取消
              </Button>
              <Button type="submit" disabled={createMemo.isPending || updateMemo.isPending}>
                {editing ? "保存修改" : "发布闪念"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={Boolean(deleting)}
        onOpenChange={(open) => !open && setDeleting(null)}
        title="删除闪念"
        description="确定删除这条闪念吗？删除后无法恢复。"
        confirmLabel="删除"
        pending={deleteMemo.isPending}
        onConfirm={() => void handleDelete()}
      />
    </>
  );
}
