"use client";

import {
  EyeIcon,
  FilesIcon,
  HistoryIcon,
  PencilIcon,
  PlusIcon,
  Trash2Icon,
  ZapIcon,
} from "lucide-react";
import { useState } from "react";

import { ConfirmDialog } from "@/components/admin/confirm-dialog";
import { AdminPager } from "@/components/admin/media-picker-dialog";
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
  const [seoTitle, setSeoTitle] = useState("");
  const [seoDescription, setSeoDescription] = useState("");
  const [canonicalUrl, setCanonicalUrl] = useState("");
  const [noindex, setNoindex] = useState(false);
  const [deleting, setDeleting] = useState<PageAdmin | null>(null);
  const [historyTarget, setHistoryTarget] = useState<PageAdmin | null>(null);

  const data = pagesQuery.data;

  function openCreate() {
    setEditing(null);
    setTitle("");
    setSlug("");
    setContent("");
    setIsPublished(true);
    setSeoTitle("");
    setSeoDescription("");
    setCanonicalUrl("");
    setNoindex(false);
    setDialogOpen(true);
  }

  function openEdit(item: PageAdmin) {
    setEditing(item);
    setTitle(item.title);
    setSlug(item.slug);
    setContent(item.content);
    setIsPublished(item.is_published);
    setSeoTitle(item.seo_title ?? "");
    setSeoDescription(item.seo_description ?? "");
    setCanonicalUrl(item.canonical_url ?? "");
    setNoindex(item.noindex ?? false);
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
      seo_title: seoTitle.trim() || null,
      seo_description: seoDescription.trim() || null,
      canonical_url: canonicalUrl.trim() || null,
      noindex,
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
      <AdminPageActions>
        <Button onClick={openCreate}>
          <PlusIcon data-icon="inline-start" />
          新建页面
        </Button>
      </AdminPageActions>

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
                  <TableHead className="w-28 text-right">操作</TableHead>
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
                          aria-label={`预览 ${item.title}`}
                          title="预览草稿"
                          render={
                            <a
                              href={`/preview/page/${item.id}?token=${item.preview_token ?? ""}`}
                              target="_blank"
                              rel="noreferrer"
                            />
                          }
                          nativeButton={false}
                        >
                          <EyeIcon data-icon="inline-start" />
                        </Button>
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
              <div className="grid gap-4 sm:grid-cols-2">
                <Field>
                  <FieldLabel htmlFor="page-seo-title">SEO 标题</FieldLabel>
                  <Input
                    id="page-seo-title"
                    value={seoTitle}
                    onChange={(event) => setSeoTitle(event.target.value)}
                    maxLength={200}
                    placeholder="留空使用页面标题"
                  />
                </Field>
                <Field>
                  <FieldLabel htmlFor="page-canonical">规范链接（canonical）</FieldLabel>
                  <Input
                    id="page-canonical"
                    value={canonicalUrl}
                    onChange={(event) => setCanonicalUrl(event.target.value)}
                    maxLength={500}
                    placeholder="留空使用页面地址"
                  />
                </Field>
              </div>
              <Field>
                <FieldLabel htmlFor="page-seo-description">SEO 描述</FieldLabel>
                <Textarea
                  id="page-seo-description"
                  value={seoDescription}
                  onChange={(event) => setSeoDescription(event.target.value)}
                  rows={2}
                  placeholder="用于搜索引擎与社交分享的描述"
                />
              </Field>
              <Field orientation="horizontal" className="items-center">
                <Switch
                  id="page-noindex"
                  checked={noindex}
                  onCheckedChange={(checked) => setNoindex(Boolean(checked))}
                />
                <FieldLabel htmlFor="page-noindex">禁止搜索引擎索引（noindex）</FieldLabel>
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

      <RevisionHistoryDialog
        open={Boolean(historyTarget)}
        onOpenChange={(open) => !open && setHistoryTarget(null)}
        entityType="page"
        entityId={historyTarget?.id ?? null}
        entityTitle={historyTarget?.title ?? ""}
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
  const [isPublished, setIsPublished] = useState(true);
  const [deleting, setDeleting] = useState<MemoAdmin | null>(null);
  const [historyTarget, setHistoryTarget] = useState<MemoAdmin | null>(null);

  const data = memosQuery.data;

  function openCreate() {
    setEditing(null);
    setContent("");
    setIsPublished(true);
    setDialogOpen(true);
  }

  function openEdit(memo: MemoAdmin) {
    setEditing(memo);
    setContent(memo.content);
    setIsPublished(memo.is_published);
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
        await updateMemo.mutateAsync({
          id: editing.id,
          payload: { content: content.trim(), is_published: isPublished },
        });
        toast.add({ title: "闪念已更新", type: "success" });
      } else {
        await createMemo.mutateAsync({
          content: content.trim(),
          is_published: isPublished,
        });
        toast.add({
          title: isPublished ? "闪念已发布" : "闪念草稿已保存",
          type: "success",
        });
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
      <AdminPageActions>
        <Button onClick={openCreate}>
          <PlusIcon data-icon="inline-start" />
          写一条闪念
        </Button>
      </AdminPageActions>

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
                  <div className="flex items-center gap-2">
                    <p className="text-sm leading-relaxed whitespace-pre-wrap">{memo.content}</p>
                    {!memo.is_published ? <Badge variant="secondary">草稿</Badge> : null}
                  </div>
                  <span className="text-xs text-muted-foreground">
                    {formatDateTime(memo.created_at)}
                  </span>
                </div>
                <div className="flex shrink-0 items-center gap-1">
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    aria-label="预览闪念"
                    title="预览草稿"
                    render={
                      <a
                        href={`/preview/memo/${memo.id}?token=${memo.preview_token ?? ""}`}
                        target="_blank"
                        rel="noreferrer"
                      />
                    }
                    nativeButton={false}
                  >
                    <EyeIcon data-icon="inline-start" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    aria-label="历史版本闪念"
                    title="历史版本"
                    onClick={() => setHistoryTarget(memo)}
                  >
                    <HistoryIcon data-icon="inline-start" />
                  </Button>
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
              <Field orientation="horizontal">
                <Switch
                  id="memo-published"
                  checked={isPublished}
                  onCheckedChange={(checked) => setIsPublished(Boolean(checked))}
                />
                <FieldLabel htmlFor="memo-published">发布（前台可见）</FieldLabel>
              </Field>
            </FieldGroup>
            <DialogFooter className="mt-4">
              <Button type="button" variant="outline" onClick={() => setDialogOpen(false)}>
                取消
              </Button>
              <Button type="submit" disabled={createMemo.isPending || updateMemo.isPending}>
                {editing ? "保存修改" : isPublished ? "发布闪念" : "保存草稿"}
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

      <RevisionHistoryDialog
        open={Boolean(historyTarget)}
        onOpenChange={(open) => !open && setHistoryTarget(null)}
        entityType="memo"
        entityId={historyTarget?.id ?? null}
        entityTitle={historyTarget?.content.slice(0, 20) ?? ""}
      />
    </>
  );
}
