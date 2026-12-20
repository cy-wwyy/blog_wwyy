"use client";

import { FolderTreeIcon, PencilIcon, PlusIcon, SearchIcon, TagsIcon, Trash2Icon } from "lucide-react";
import { useMemo, useState } from "react";

import { ConfirmDialog } from "@/components/admin/confirm-dialog";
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
  useAdminCategories,
  useAdminTags,
  useCreateCategory,
  useCreateTag,
  useDeleteCategory,
  useDeleteTag,
  useUpdateCategory,
  useUpdateTag,
  type CategoryAdmin,
  type TagAdmin,
} from "@/hooks/use-taxonomy";
import { formatDate } from "@/lib/format";

interface FlatCategory {
  category: CategoryAdmin;
  depth: number;
}

function flattenCategories(categories: CategoryAdmin[]): FlatCategory[] {
  const sorted = [...categories].sort(
    (a, b) => a.sort_order - b.sort_order || a.name.localeCompare(b.name)
  );
  const map = new Map(sorted.map((item) => [item.id, item]));
  const children = new Map<string, CategoryAdmin[]>();
  const roots: CategoryAdmin[] = [];
  for (const item of sorted) {
    if (item.parent_id && map.has(item.parent_id)) {
      const list = children.get(item.parent_id) ?? [];
      list.push(item);
      children.set(item.parent_id, list);
    } else {
      roots.push(item);
    }
  }
  const result: FlatCategory[] = [];
  const visit = (item: CategoryAdmin, depth: number) => {
    result.push({ category: item, depth });
    for (const child of children.get(item.id) ?? []) {
      visit(child, depth + 1);
    }
  };
  for (const root of roots) visit(root, 0);
  return result;
}

export function AdminCategoriesView() {
  const categoriesQuery = useAdminCategories();
  const createCategory = useCreateCategory();
  const updateCategory = useUpdateCategory();
  const deleteCategory = useDeleteCategory();
  const categories = useMemo(() => categoriesQuery.data ?? [], [categoriesQuery.data]);

  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<CategoryAdmin | null>(null);
  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [description, setDescription] = useState("");
  const [parentId, setParentId] = useState("none");
  const [sortOrder, setSortOrder] = useState("0");
  const [deleting, setDeleting] = useState<CategoryAdmin | null>(null);

  const flat = useMemo(() => flattenCategories(categories), [categories]);

  const parentOptions = useMemo(() => {
    if (!editing) return categories;
    const descendants = new Set<string>();
    let changed = true;
    while (changed) {
      changed = false;
      for (const item of categories) {
        if (item.parent_id && (item.parent_id === editing.id || descendants.has(item.parent_id))) {
          if (!descendants.has(item.id)) {
            descendants.add(item.id);
            changed = true;
          }
        }
      }
    }
    return categories.filter((item) => item.id !== editing.id && !descendants.has(item.id));
  }, [categories, editing]);

  function openCreate() {
    setEditing(null);
    setName("");
    setSlug("");
    setDescription("");
    setParentId("none");
    setSortOrder(String(categories.length));
    setDialogOpen(true);
  }

  function openEdit(category: CategoryAdmin) {
    setEditing(category);
    setName(category.name);
    setSlug(category.slug);
    setDescription(category.description ?? "");
    setParentId(category.parent_id ?? "none");
    setSortOrder(String(category.sort_order));
    setDialogOpen(true);
  }

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (!name.trim()) {
      toast.add({ title: "请填写分类名称", type: "error" });
      return;
    }
    const payload = {
      name: name.trim(),
      slug: slug.trim() || null,
      description: description.trim() || null,
      parent_id: parentId === "none" ? null : parentId,
      sort_order: Number.parseInt(sortOrder || "0", 10) || 0,
    };
    try {
      if (editing) {
        await updateCategory.mutateAsync({ id: editing.id, payload });
        toast.add({ title: "分类已更新", type: "success" });
      } else {
        await createCategory.mutateAsync(payload);
        toast.add({ title: "分类已创建", type: "success" });
      }
      setDialogOpen(false);
    } catch (error) {
      toast.add({ title: "保存失败", description: (error as Error).message, type: "error" });
    }
  }

  async function handleDelete() {
    if (!deleting) return;
    try {
      await deleteCategory.mutateAsync(deleting.id);
      toast.add({ title: "分类已删除", type: "success" });
      setDeleting(null);
    } catch (error) {
      toast.add({ title: "删除失败", description: (error as Error).message, type: "error" });
    }
  }

  return (
    <>
      <AdminPageHeader title="分类" description="维护分类树、排序与分类描述。">
        <Button onClick={openCreate}>
          <PlusIcon data-icon="inline-start" />
          新建分类
        </Button>
      </AdminPageHeader>

      <section className="admin-glass-card overflow-hidden rounded-2xl">
        {categoriesQuery.isPending ? (
          <div className="flex flex-col gap-2 p-4">
            {Array.from({ length: 5 }).map((_, index) => (
              <Skeleton key={index} className="h-11 rounded-lg" />
            ))}
          </div>
        ) : categoriesQuery.isError ? (
          <div className="p-4">
            <Alert variant="destructive">
              <AlertTitle>分类加载失败</AlertTitle>
              <AlertDescription>{(categoriesQuery.error as Error).message}</AlertDescription>
            </Alert>
          </div>
        ) : categories.length === 0 ? (
          <Empty className="border-0 py-12">
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <FolderTreeIcon />
              </EmptyMedia>
              <EmptyTitle>还没有分类</EmptyTitle>
              <EmptyDescription>新建第一个分类，开始整理文章。</EmptyDescription>
            </EmptyHeader>
          </Empty>
        ) : (
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>名称</TableHead>
                  <TableHead>Slug</TableHead>
                  <TableHead>描述</TableHead>
                  <TableHead className="text-right">文章</TableHead>
                  <TableHead className="text-right">排序</TableHead>
                  <TableHead className="w-24 text-right">操作</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {flat.map(({ category, depth }) => (
                  <TableRow key={category.id}>
                    <TableCell>
                      <div
                        className="flex items-center gap-2"
                        style={{ paddingLeft: depth * 18 }}
                      >
                        {depth > 0 ? (
                          <span className="text-muted-foreground">└</span>
                        ) : null}
                        <FolderTreeIcon className="size-4 text-primary" />
                        <span className="font-medium">{category.name}</span>
                      </div>
                    </TableCell>
                    <TableCell className="font-mono text-xs text-muted-foreground">
                      {category.slug}
                    </TableCell>
                    <TableCell className="max-w-[260px] truncate text-muted-foreground">
                      {category.description || "—"}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      {category.post_count}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      {category.sort_order}
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center justify-end gap-1">
                        <Button
                          variant="ghost"
                          size="icon-sm"
                          aria-label={`编辑 ${category.name}`}
                          onClick={() => openEdit(category)}
                        >
                          <PencilIcon data-icon="inline-start" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon-sm"
                          className="text-destructive hover:text-destructive"
                          aria-label={`删除 ${category.name}`}
                          onClick={() => setDeleting(category)}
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
            <DialogTitle>{editing ? "编辑分类" : "新建分类"}</DialogTitle>
            <DialogDescription>
              Slug 留空会根据名称自动生成，也可以手动指定。
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSubmit}>
            <FieldGroup>
              <Field>
                <FieldLabel htmlFor="category-name">名称</FieldLabel>
                <Input
                  id="category-name"
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  maxLength={50}
                  required
                />
              </Field>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field>
                  <FieldLabel htmlFor="category-slug">Slug</FieldLabel>
                  <Input
                    id="category-slug"
                    value={slug}
                    onChange={(event) => setSlug(event.target.value)}
                    placeholder="例如 tech-notes"
                    maxLength={50}
                  />
                </Field>
                <Field>
                  <FieldLabel htmlFor="category-sort">排序值</FieldLabel>
                  <Input
                    id="category-sort"
                    type="number"
                    value={sortOrder}
                    onChange={(event) => setSortOrder(event.target.value)}
                  />
                </Field>
              </div>
              <Field>
                <FieldLabel>父分类</FieldLabel>
                <Select value={parentId} onValueChange={(value) => setParentId(String(value ?? "none"))}>
                  <SelectTrigger className="w-full">
                    <SelectValue>
                      {parentId === "none"
                        ? "无（顶级分类）"
                        : (parentOptions.find((item) => item.id === parentId)?.name ??
                          "无（顶级分类）")}
                    </SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    <SelectGroup>
                      <SelectItem value="none">无（顶级分类）</SelectItem>
                      {parentOptions.map((item) => (
                        <SelectItem key={item.id} value={item.id}>
                          {item.name}
                        </SelectItem>
                      ))}
                    </SelectGroup>
                  </SelectContent>
                </Select>
              </Field>
              <Field>
                <FieldLabel htmlFor="category-desc">描述</FieldLabel>
                <Textarea
                  id="category-desc"
                  value={description}
                  onChange={(event) => setDescription(event.target.value)}
                  rows={3}
                  placeholder="简短描述这个分类的内容"
                />
              </Field>
            </FieldGroup>
            <DialogFooter className="mt-4">
              <Button type="button" variant="outline" onClick={() => setDialogOpen(false)}>
                取消
              </Button>
              <Button
                type="submit"
                disabled={createCategory.isPending || updateCategory.isPending}
              >
                {editing ? "保存修改" : "创建分类"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={Boolean(deleting)}
        onOpenChange={(open) => {
          if (!open) setDeleting(null);
        }}
        title="删除分类"
        description={`确定删除分类「${deleting?.name ?? ""}」吗？包含子分类或文章时无法删除。`}
        confirmLabel="删除"
        pending={deleteCategory.isPending}
        onConfirm={() => void handleDelete()}
      />
    </>
  );
}

export function AdminTagsView() {
  const tagsQuery = useAdminTags();
  const createTag = useCreateTag();
  const updateTag = useUpdateTag();
  const deleteTag = useDeleteTag();
  const tags = useMemo(() => tagsQuery.data ?? [], [tagsQuery.data]);

  const [keyword, setKeyword] = useState("");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<TagAdmin | null>(null);
  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [deleting, setDeleting] = useState<TagAdmin | null>(null);

  const filtered = useMemo(() => {
    const term = keyword.trim().toLowerCase();
    if (!term) return tags;
    return tags.filter(
      (tag) => tag.name.toLowerCase().includes(term) || tag.slug.toLowerCase().includes(term)
    );
  }, [tags, keyword]);

  function openCreate() {
    setEditing(null);
    setName("");
    setSlug("");
    setDialogOpen(true);
  }

  function openEdit(tag: TagAdmin) {
    setEditing(tag);
    setName(tag.name);
    setSlug(tag.slug);
    setDialogOpen(true);
  }

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (!name.trim()) {
      toast.add({ title: "请填写标签名称", type: "error" });
      return;
    }
    const payload = { name: name.trim(), slug: slug.trim() || null };
    try {
      if (editing) {
        await updateTag.mutateAsync({ id: editing.id, payload });
        toast.add({ title: "标签已更新", type: "success" });
      } else {
        await createTag.mutateAsync(payload);
        toast.add({ title: "标签已创建", type: "success" });
      }
      setDialogOpen(false);
    } catch (error) {
      toast.add({ title: "保存失败", description: (error as Error).message, type: "error" });
    }
  }

  async function handleDelete() {
    if (!deleting) return;
    try {
      await deleteTag.mutateAsync(deleting.id);
      toast.add({ title: "标签已删除", type: "success" });
      setDeleting(null);
    } catch (error) {
      toast.add({ title: "删除失败", description: (error as Error).message, type: "error" });
    }
  }

  return (
    <>
      <AdminPageHeader title="标签" description="整理文章标签，标签会在前台标签云与筛选里展示。">
        <Button onClick={openCreate}>
          <PlusIcon data-icon="inline-start" />
          新建标签
        </Button>
      </AdminPageHeader>

      <section className="admin-glass-card overflow-hidden rounded-2xl">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-4 py-3">
          <div className="relative w-full max-w-xs">
            <SearchIcon className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              className="pl-8"
              placeholder="搜索标签名称或 slug"
              value={keyword}
              onChange={(event) => setKeyword(event.target.value)}
            />
          </div>
          <Badge variant="secondary">共 {tags.length} 个标签</Badge>
        </div>
        {tagsQuery.isPending ? (
          <div className="flex flex-col gap-2 p-4">
            {Array.from({ length: 6 }).map((_, index) => (
              <Skeleton key={index} className="h-10 rounded-lg" />
            ))}
          </div>
        ) : tagsQuery.isError ? (
          <div className="p-4">
            <Alert variant="destructive">
              <AlertTitle>标签加载失败</AlertTitle>
              <AlertDescription>{(tagsQuery.error as Error).message}</AlertDescription>
            </Alert>
          </div>
        ) : filtered.length === 0 ? (
          <Empty className="border-0 py-12">
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <TagsIcon />
              </EmptyMedia>
              <EmptyTitle>{tags.length === 0 ? "还没有标签" : "没有匹配的标签"}</EmptyTitle>
              <EmptyDescription>
                {tags.length === 0 ? "新建第一个标签吧。" : "换个关键词试试。"}
              </EmptyDescription>
            </EmptyHeader>
          </Empty>
        ) : (
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>名称</TableHead>
                  <TableHead>Slug</TableHead>
                  <TableHead className="text-right">文章数</TableHead>
                  <TableHead>创建时间</TableHead>
                  <TableHead className="w-24 text-right">操作</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filtered.map((tag) => (
                  <TableRow key={tag.id}>
                    <TableCell className="font-medium">#{tag.name}</TableCell>
                    <TableCell className="font-mono text-xs text-muted-foreground">
                      {tag.slug}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">{tag.post_count}</TableCell>
                    <TableCell className="text-xs text-muted-foreground">
                      {formatDate(tag.created_at)}
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center justify-end gap-1">
                        <Button
                          variant="ghost"
                          size="icon-sm"
                          aria-label={`编辑 ${tag.name}`}
                          onClick={() => openEdit(tag)}
                        >
                          <PencilIcon data-icon="inline-start" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon-sm"
                          className="text-destructive hover:text-destructive"
                          aria-label={`删除 ${tag.name}`}
                          onClick={() => setDeleting(tag)}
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
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{editing ? "编辑标签" : "新建标签"}</DialogTitle>
            <DialogDescription>Slug 留空会根据名称自动生成。</DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSubmit}>
            <FieldGroup>
              <Field>
                <FieldLabel htmlFor="tag-name">名称</FieldLabel>
                <Input
                  id="tag-name"
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  maxLength={50}
                  required
                />
              </Field>
              <Field>
                <FieldLabel htmlFor="tag-slug">Slug</FieldLabel>
                <Input
                  id="tag-slug"
                  value={slug}
                  onChange={(event) => setSlug(event.target.value)}
                  placeholder="例如 indie-blog"
                  maxLength={50}
                />
              </Field>
            </FieldGroup>
            <DialogFooter className="mt-4">
              <Button type="button" variant="outline" onClick={() => setDialogOpen(false)}>
                取消
              </Button>
              <Button type="submit" disabled={createTag.isPending || updateTag.isPending}>
                {editing ? "保存修改" : "创建标签"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={Boolean(deleting)}
        onOpenChange={(open) => {
          if (!open) setDeleting(null);
        }}
        title="删除标签"
        description={`确定删除标签「${deleting?.name ?? ""}」吗？文章与它的关联会一起移除。`}
        confirmLabel="删除"
        pending={deleteTag.isPending}
        onConfirm={() => void handleDelete()}
      />
    </>
  );
}
