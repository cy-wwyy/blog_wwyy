"use client";

/* eslint-disable @next/next/no-img-element */

import {
  ArrowLeftIcon,
  CheckIcon,
  Columns2Icon,
  EyeIcon,
  ImageIcon,
  ImagePlusIcon,
  PencilIcon,
  PlusIcon,
  SaveIcon,
  SendIcon,
  XIcon,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import {
  LexicalEditor,
  type LexicalEditorHandle,
} from "@/components/admin/lexical-editor";
import { MediaPickerDialog } from "@/components/admin/media-picker-dialog";
import { AdminPageHeader } from "@/components/admin/page-header";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import { Field, FieldDescription, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
import { Skeleton } from "@/components/ui/skeleton";
import { Spinner } from "@/components/ui/spinner";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "@/components/ui/toast";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import {
  previewMarkdown,
  useAdminPost,
  useCreatePost,
  useUpdatePost,
  type PostCreate,
  type PostUpdate,
} from "@/hooks/use-posts";
import {
  useAdminCategories,
  useAdminTags,
  useCreateTag,
  type CategoryAdmin,
} from "@/hooks/use-taxonomy";
import { cn } from "@/lib/utils";

type ViewMode = "edit" | "split" | "preview";
type PostStatus = "draft" | "published";
type PostVisibility = "public" | "unlisted" | "private";

const NEW_DRAFT_STORAGE_KEY = "blog-wwyy:new-post-draft";
const AUTOSAVE_DELAY = 2000;
const DRAFT_BACKUP_DELAY = 800;
const PREVIEW_DELAY = 250;

interface FormSnapshotFields {
  title: string;
  slug: string;
  summary: string;
  status: PostStatus;
  visibility: PostVisibility;
  isPinned: boolean;
  categoryId: string;
  tagIds: string[];
  coverId: string | null;
}

interface NewDraftBackup extends Omit<FormSnapshotFields, "coverId"> {
  content: string;
}

function formSnapshotOf(fields: FormSnapshotFields): string {
  return JSON.stringify(fields);
}

const EMPTY_FORM_SNAPSHOT = formSnapshotOf({
  title: "",
  slug: "",
  summary: "",
  status: "draft",
  visibility: "public",
  isPinned: false,
  categoryId: "none",
  tagIds: [],
  coverId: null,
});

function formatSavedTime(date: Date): string {
  return new Intl.DateTimeFormat("zh-CN", {
    timeZone: "Asia/Shanghai",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).format(date);
}

function flattenCategoryOptions(categories: CategoryAdmin[]) {
  const map = new Map(categories.map((item) => [item.id, item]));
  const children = new Map<string, CategoryAdmin[]>();
  const roots: CategoryAdmin[] = [];
  for (const item of categories) {
    if (item.parent_id && map.has(item.parent_id)) {
      const list = children.get(item.parent_id) ?? [];
      list.push(item);
      children.set(item.parent_id, list);
    } else {
      roots.push(item);
    }
  }
  const result: Array<{ id: string; label: string }> = [];
  const visit = (item: CategoryAdmin, depth: number) => {
    result.push({ id: item.id, label: `${"　".repeat(depth)}${depth > 0 ? "└ " : ""}${item.name}` });
    for (const child of children.get(item.id) ?? []) visit(child, depth + 1);
  };
  for (const root of roots) visit(root, 0);
  return result;
}

export function PostEditorScreen({ postId }: { postId?: string }) {
  const router = useRouter();
  const isEditing = Boolean(postId);
  const postQuery = useAdminPost(postId);
  const categoriesQuery = useAdminCategories();
  const tagsQuery = useAdminTags();
  const createPost = useCreatePost();
  const updatePost = useUpdatePost(postId ?? "");
  const createTag = useCreateTag();
  const updatePostAsync = updatePost.mutateAsync;

  const initialized = useRef(false);
  const editorRef = useRef<LexicalEditorHandle>(null);
  const contentVersionRef = useRef(0);
  const autosaveInFlightRef = useRef(false);

  const [ready, setReady] = useState(false);
  const [title, setTitle] = useState("");
  const [slug, setSlug] = useState("");
  const [summary, setSummary] = useState("");
  const [initialContent, setInitialContent] = useState("");
  const [previewSource, setPreviewSource] = useState("");
  const [contentDirty, setContentDirty] = useState(false);
  const [savedSnapshot, setSavedSnapshot] = useState(EMPTY_FORM_SNAPSHOT);
  const [savedStatus, setSavedStatus] = useState<PostStatus>("draft");
  const [status, setStatus] = useState<PostStatus>("draft");
  const [visibility, setVisibility] = useState<PostVisibility>("public");
  const [isPinned, setIsPinned] = useState(false);
  const [categoryId, setCategoryId] = useState("none");
  const [tagIds, setTagIds] = useState<string[]>([]);
  const [coverId, setCoverId] = useState<string | null>(null);
  const [coverUrl, setCoverUrl] = useState<string | null>(null);
  const [password, setPassword] = useState("");
  const [hasPassword, setHasPassword] = useState(false);
  const [removePassword, setRemovePassword] = useState(false);
  const [newTagName, setNewTagName] = useState("");
  const [viewMode, setViewMode] = useState<ViewMode>("split");
  const [coverPickerOpen, setCoverPickerOpen] = useState(false);
  const [previewHtml, setPreviewHtml] = useState("");
  const [previewError, setPreviewError] = useState<string | null>(null);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [lastSavedAt, setLastSavedAt] = useState<Date | null>(null);
  const [autosaving, setAutosaving] = useState(false);

  // Load an existing post once.
  useEffect(() => {
    const data = postQuery.data;
    if (!data || initialized.current) return;
    initialized.current = true;
    const nextStatus: PostStatus = data.status === "published" ? "published" : "draft";
    const nextCategoryId = data.category_id ?? "none";
    const nextTagIds = data.tags.map((tag) => tag.id);
    const nextCoverId = data.cover_media_id ?? null;
    const nextSummary = data.summary ?? "";
    setTitle(data.title);
    setSlug(data.slug);
    setSummary(nextSummary);
    setInitialContent(data.content);
    setPreviewSource(data.content);
    setContentDirty(false);
    setStatus(nextStatus);
    setSavedStatus(nextStatus);
    setVisibility(data.visibility);
    setIsPinned(data.is_pinned);
    setCategoryId(nextCategoryId);
    setTagIds(nextTagIds);
    setCoverId(nextCoverId);
    setCoverUrl(data.cover_url ?? null);
    setHasPassword(data.has_password);
    setSavedSnapshot(
      formSnapshotOf({
        title: data.title,
        slug: data.slug,
        summary: nextSummary,
        status: nextStatus,
        visibility: data.visibility,
        isPinned: data.is_pinned,
        categoryId: nextCategoryId,
        tagIds: nextTagIds,
        coverId: nextCoverId,
      })
    );
    setReady(true);
  }, [postQuery.data]);

  // For a new post, restore an unsaved local draft (if any) before mounting
  // the editor, so the editor is seeded with the restored Markdown.
  useEffect(() => {
    if (isEditing) return;
    const frame = window.requestAnimationFrame(() => {
      try {
        const raw = window.localStorage.getItem(NEW_DRAFT_STORAGE_KEY);
        if (raw) {
          const draft = JSON.parse(raw) as Partial<NewDraftBackup>;
          const draftTitle = typeof draft.title === "string" ? draft.title : "";
          const draftContent =
            typeof draft.content === "string" ? draft.content : "";
          if (draftTitle || draftContent) {
            const restoredStatus: PostStatus =
              draft.status === "published" ? "published" : "draft";
            const restoredVisibility: PostVisibility =
              draft.visibility === "unlisted" || draft.visibility === "private"
                ? draft.visibility
                : "public";
            setTitle(draftTitle);
            setSlug(typeof draft.slug === "string" ? draft.slug : "");
            setSummary(typeof draft.summary === "string" ? draft.summary : "");
            setStatus(restoredStatus);
            setVisibility(restoredVisibility);
            setIsPinned(Boolean(draft.isPinned));
            setCategoryId(
              typeof draft.categoryId === "string" ? draft.categoryId : "none"
            );
            setTagIds(
              Array.isArray(draft.tagIds)
                ? draft.tagIds.filter(
                    (id): id is string => typeof id === "string"
                  )
                : []
            );
            setInitialContent(draftContent);
            setPreviewSource(draftContent);
            setContentDirty(Boolean(draftContent));
            toast.add({
              title: "已恢复上次未保存的草稿",
              description: "保存成功后会自动清除本地备份。",
              type: "info",
            });
          }
        }
      } catch {
        // Ignore unreadable or unavailable localStorage.
      }
      setReady(true);
    });
    return () => window.cancelAnimationFrame(frame);
  }, [isEditing]);

  useEffect(() => {
    if (viewMode === "edit") return;
    let cancelled = false;
    const timer = window.setTimeout(async () => {
      if (!previewSource.trim()) {
        setPreviewHtml("");
        setPreviewError(null);
        return;
      }
      setPreviewLoading(true);
      try {
        const html = await previewMarkdown(previewSource);
        if (cancelled) return;
        setPreviewHtml(html);
        setPreviewError(null);
      } catch (error) {
        if (cancelled) return;
        setPreviewError((error as Error).message);
      } finally {
        if (!cancelled) setPreviewLoading(false);
      }
    }, PREVIEW_DELAY);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [previewSource, viewMode]);

  const categoryOptions = useMemo(
    () => flattenCategoryOptions(categoriesQuery.data ?? []),
    [categoriesQuery.data]
  );
  const tags = tagsQuery.data ?? [];

  const formSnapshot = useMemo(
    () =>
      formSnapshotOf({
        title,
        slug,
        summary,
        status,
        visibility,
        isPinned,
        categoryId,
        tagIds,
        coverId,
      }),
    [title, slug, summary, status, visibility, isPinned, categoryId, tagIds, coverId]
  );
  const isDirty = ready && (contentDirty || formSnapshot !== savedSnapshot);

  const saving = createPost.isPending || updatePost.isPending;

  const handleEditorChange = useCallback((markdown: string) => {
    setPreviewSource(markdown);
  }, []);

  const handleEditorDirty = useCallback(() => {
    contentVersionRef.current += 1;
    setContentDirty(true);
  }, []);

  // Warn before closing or reloading the tab with unsaved edits.
  useEffect(() => {
    if (!isDirty) return;
    const handleBeforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => window.removeEventListener("beforeunload", handleBeforeUnload);
  }, [isDirty]);

  // Back up unsaved new posts to localStorage so a refresh does not lose them.
  useEffect(() => {
    if (isEditing || !ready) return;
    const hasDraft = Boolean(
      title.trim() ||
        slug.trim() ||
        summary.trim() ||
        previewSource.trim() ||
        tagIds.length > 0 ||
        coverId ||
        categoryId !== "none"
    );
    if (!hasDraft) {
      try {
        window.localStorage.removeItem(NEW_DRAFT_STORAGE_KEY);
      } catch {
        // Ignore unavailable localStorage.
      }
      return;
    }
    const timer = window.setTimeout(() => {
      try {
        const backup: NewDraftBackup = {
          title,
          slug,
          summary,
          content: editorRef.current?.getMarkdown() ?? previewSource,
          status,
          visibility,
          isPinned,
          categoryId,
          tagIds,
        };
        window.localStorage.setItem(
          NEW_DRAFT_STORAGE_KEY,
          JSON.stringify(backup)
        );
      } catch {
        // Ignore quota/storage errors.
      }
    }, DRAFT_BACKUP_DELAY);
    return () => window.clearTimeout(timer);
  }, [
    isEditing,
    ready,
    title,
    slug,
    summary,
    previewSource,
    status,
    visibility,
    isPinned,
    categoryId,
    tagIds,
    coverId,
  ]);

  // Auto-save existing draft posts after edits settle. Published posts are
  // never auto-saved so live content only changes on an explicit save.
  useEffect(() => {
    if (!isEditing || !postId || !ready) return;
    if (status !== "draft" || savedStatus !== "draft") return;
    if (!isDirty || !title.trim()) return;
    if (saving || autosaving) return;
    const timer = window.setTimeout(() => {
      if (autosaveInFlightRef.current) return;
      autosaveInFlightRef.current = true;
      setAutosaving(true);
      const markdown = editorRef.current?.getMarkdown() ?? previewSource;
      const versionAtSave = contentVersionRef.current;
      const payload: PostUpdate = {
        title: title.trim(),
        slug: slug.trim() ? slug.trim() : undefined,
        summary: summary.trim() || null,
        content: markdown,
        status: "draft",
        visibility,
        is_pinned: isPinned,
        category_id: categoryId === "none" ? null : categoryId,
        tag_ids: tagIds,
        cover_media_id: coverId,
      };
      void updatePostAsync(payload)
        .then((updated) => {
          setSlug(updated.slug);
          setSavedSnapshot(
            formSnapshotOf({
              title,
              slug: updated.slug,
              summary,
              status: "draft",
              visibility,
              isPinned,
              categoryId,
              tagIds,
              coverId,
            })
          );
          if (contentVersionRef.current === versionAtSave) {
            setContentDirty(false);
          }
          setLastSavedAt(new Date());
        })
        .catch((error: Error) => {
          toast.add({
            title: "自动保存失败",
            description: error.message,
            type: "error",
          });
        })
        .finally(() => {
          autosaveInFlightRef.current = false;
          setAutosaving(false);
        });
    }, AUTOSAVE_DELAY);
    return () => window.clearTimeout(timer);
  }, [
    isEditing,
    postId,
    ready,
    status,
    savedStatus,
    isDirty,
    title,
    slug,
    summary,
    visibility,
    isPinned,
    categoryId,
    tagIds,
    coverId,
    previewSource,
    saving,
    autosaving,
    updatePostAsync,
  ]);

  function toggleTag(id: string) {
    setTagIds((current) =>
      current.includes(id) ? current.filter((item) => item !== id) : [...current, id]
    );
  }

  async function handleCreateTag() {
    const name = newTagName.trim();
    if (!name) return;
    try {
      const tag = await createTag.mutateAsync({ name });
      setNewTagName("");
      setTagIds((current) => [...current, tag.id]);
      toast.add({ title: "标签已创建", description: `#${tag.name}`, type: "success" });
    } catch (error) {
      toast.add({ title: "创建标签失败", description: (error as Error).message, type: "error" });
    }
  }

  async function save(nextStatus?: PostStatus) {
    if (!title.trim()) {
      toast.add({ title: "请先填写文章标题", type: "error" });
      return;
    }
    const targetStatus = nextStatus ?? status;
    const markdown = editorRef.current?.getMarkdown() ?? previewSource;
    const versionAtSave = contentVersionRef.current;
    const trimmedTitle = title.trim();
    const base = {
      title: trimmedTitle,
      slug: slug.trim() ? slug.trim() : undefined,
      summary: summary.trim() || null,
      content: markdown,
      status: targetStatus,
      visibility,
      is_pinned: isPinned,
      category_id: categoryId === "none" ? null : categoryId,
      tag_ids: tagIds,
      cover_media_id: coverId,
    };
    const passwordField = removePassword
      ? { password: "" }
      : password.trim()
        ? { password: password.trim() }
        : {};
    try {
      if (isEditing && postId) {
        const payload: PostUpdate = { ...base, ...passwordField };
        const updated = await updatePost.mutateAsync(payload);
        const updatedStatus: PostStatus =
          updated.status === "published" ? "published" : "draft";
        setStatus(updatedStatus);
        setSavedStatus(updatedStatus);
        setSlug(updated.slug);
        setHasPassword(updated.has_password);
        setPassword("");
        setRemovePassword(false);
        setPreviewSource(markdown);
        setSavedSnapshot(
          formSnapshotOf({
            title,
            slug: updated.slug,
            summary,
            status: updatedStatus,
            visibility,
            isPinned,
            categoryId,
            tagIds,
            coverId,
          })
        );
        if (contentVersionRef.current === versionAtSave) {
          setContentDirty(false);
        }
        setLastSavedAt(new Date());
        toast.add({ title: "文章已保存", description: updated.title, type: "success" });
      } else {
        const payload: PostCreate = {
          ...base,
          slug: slug.trim() ? slug.trim() : null,
          ...passwordField,
        };
        const created = await createPost.mutateAsync(payload);
        try {
          window.localStorage.removeItem(NEW_DRAFT_STORAGE_KEY);
        } catch {
          // Ignore unavailable localStorage.
        }
        toast.add({
          title: targetStatus === "published" ? "文章已发布" : "草稿已保存",
          description: created.title,
          type: "success",
        });
        router.push(`/admin/posts/${created.id}`);
      }
    } catch (error) {
      toast.add({ title: "保存失败", description: (error as Error).message, type: "error" });
    }
  }

  if (isEditing && postQuery.isPending) {
    return (
      <>
        <AdminPageHeader title="编辑文章" description="加载中…" />
        <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_320px]">
          <Skeleton className="h-[520px] rounded-2xl" />
          <Skeleton className="h-[420px] rounded-2xl" />
        </div>
      </>
    );
  }

  if (isEditing && postQuery.isError) {
    return (
      <>
        <AdminPageHeader title="编辑文章" />
        <Alert variant="destructive">
          <AlertTitle>文章加载失败</AlertTitle>
          <AlertDescription>{(postQuery.error as Error).message}</AlertDescription>
        </Alert>
      </>
    );
  }

  if (!ready) {
    return (
      <>
        <AdminPageHeader
          title={isEditing ? "编辑文章" : "新建文章"}
          description="加载中…"
        />
        <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_320px]">
          <Skeleton className="h-[520px] rounded-2xl" />
          <Skeleton className="h-[420px] rounded-2xl" />
        </div>
      </>
    );
  }

  return (
    <>
      <AdminPageHeader
        title={isEditing ? "编辑文章" : "新建文章"}
        description={
          isEditing
            ? "修改文章内容与发布设置，保存后立即生效。"
            : "写一篇新文章，可以先保存为草稿再发布。"
        }
      >
        <Button
          variant="outline"
          render={<Link href="/admin/posts" />}
          nativeButton={false}
          onClick={(event) => {
            if (
              isDirty &&
              !window.confirm("有未保存的修改，确定离开当前编辑吗？")
            ) {
              event.preventDefault();
            }
          }}
        >
          <ArrowLeftIcon data-icon="inline-start" />
          返回列表
        </Button>
      </AdminPageHeader>

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_330px]">
        <div className="flex min-w-0 flex-col gap-4">
          <section className="admin-glass-card rounded-2xl p-4 sm:p-5">
            <input
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              placeholder="文章标题"
              aria-label="文章标题"
              className="w-full border-0 bg-transparent text-2xl font-semibold tracking-tight outline-none placeholder:text-muted-foreground/60"
              maxLength={200}
            />
            <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
              <span>Slug</span>
              <span className="font-mono">/post/</span>
              <Input
                value={slug}
                onChange={(event) => setSlug(event.target.value)}
                placeholder="留空自动生成"
                aria-label="文章 Slug"
                className="h-7 max-w-xs font-mono text-xs"
                maxLength={200}
              />
            </div>
          </section>

          <section className="admin-glass-card rounded-2xl p-4 sm:p-5">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-[15px] font-semibold tracking-tight">正文</h2>
              <ToggleGroup
                variant="outline"
                size="sm"
                spacing={0}
                value={[viewMode]}
                onValueChange={(value) => {
                  const next = value[0];
                  if (next === "edit" || next === "split" || next === "preview") {
                    setViewMode(next);
                  }
                }}
              >
                <ToggleGroupItem value="edit">
                  <PencilIcon data-icon="inline-start" />
                  编辑
                </ToggleGroupItem>
                <ToggleGroupItem value="split">
                  <Columns2Icon data-icon="inline-start" />
                  分栏
                </ToggleGroupItem>
                <ToggleGroupItem value="preview">
                  <EyeIcon data-icon="inline-start" />
                  预览
                </ToggleGroupItem>
              </ToggleGroup>
            </div>

            <div
              className={cn(
                "grid gap-4",
                viewMode === "split" && "lg:grid-cols-2"
              )}
            >
              <div
                className={cn(
                  "min-w-0",
                  viewMode === "preview" && "hidden"
                )}
              >
                <LexicalEditor
                  key={postId ?? "new"}
                  ref={editorRef}
                  value={initialContent}
                  onChange={handleEditorChange}
                  onDirty={handleEditorDirty}
                />
              </div>
              {viewMode !== "edit" ? (
                <div className="min-w-0 overflow-hidden rounded-xl border border-border bg-white/70">
                  <div className="flex items-center justify-between border-b border-border px-3 py-2 text-xs text-muted-foreground">
                    <span>预览</span>
                    {previewLoading ? (
                      <span className="inline-flex items-center gap-1">
                        <Spinner className="size-3" /> 渲染中…
                      </span>
                    ) : (
                      <span>{previewSource.length} 字符</span>
                    )}
                  </div>
                  <div className="max-h-[560px] overflow-y-auto p-4">
                    {previewError ? (
                      <Alert variant="destructive">
                        <AlertTitle>预览失败</AlertTitle>
                        <AlertDescription>{previewError}</AlertDescription>
                      </Alert>
                    ) : previewHtml ? (
                      <div
                        className="admin-markdown-preview"
                        // Backend HTML is sanitized by nh3.
                        dangerouslySetInnerHTML={{ __html: previewHtml }}
                      />
                    ) : (
                      <p className="py-10 text-center text-sm text-muted-foreground">
                        在左侧输入内容后，这里会显示渲染效果。
                      </p>
                    )}
                  </div>
                </div>
              ) : null}
            </div>
          </section>
        </div>

        <aside className="flex min-w-0 flex-col gap-4">
          <section className="admin-glass-card rounded-2xl p-4 sm:p-5">
            <h2 className="mb-3 text-[15px] font-semibold tracking-tight">发布设置</h2>
            <div className="mb-2 flex flex-wrap gap-2">
              <Button
                variant="outline"
                size="sm"
                disabled={saving}
                onClick={() => void save("draft")}
              >
                {saving ? <Spinner data-icon="inline-start" /> : <SaveIcon data-icon="inline-start" />}
                保存草稿
              </Button>
              <Button
                size="sm"
                disabled={saving}
                onClick={() => void save("published")}
              >
                {saving ? <Spinner data-icon="inline-start" /> : <SendIcon data-icon="inline-start" />}
                {isEditing && status === "published" ? "保存并更新" : "发布文章"}
              </Button>
            </div>
            <div
              className="mb-4 flex min-h-5 flex-wrap items-center gap-2 text-xs text-muted-foreground"
              aria-live="polite"
            >
              {autosaving ? (
                <span className="inline-flex items-center gap-1">
                  <Spinner className="size-3" /> 正在自动保存…
                </span>
              ) : saving ? (
                <span className="inline-flex items-center gap-1">
                  <Spinner className="size-3" /> 保存中…
                </span>
              ) : isDirty ? (
                <>
                  <Badge variant="outline">未保存的修改</Badge>
                  {lastSavedAt ? (
                    <span>上次保存 {formatSavedTime(lastSavedAt)}</span>
                  ) : null}
                  {isEditing &&
                  status === "draft" &&
                  savedStatus === "draft" ? (
                    <span>草稿将自动保存</span>
                  ) : null}
                </>
              ) : lastSavedAt ? (
                <span className="inline-flex items-center gap-1 text-primary">
                  <CheckIcon className="size-3" /> 已保存{" "}
                  {formatSavedTime(lastSavedAt)}
                </span>
              ) : null}
            </div>
            <Separator className="mb-4" />
            <FieldGroup className="gap-4">
              <Field>
                <FieldLabel>状态</FieldLabel>
                <Select
                  value={status}
                  onValueChange={(value) => {
                    if (value === "draft" || value === "published") setStatus(value);
                  }}
                >
                  <SelectTrigger className="w-full">
                    <SelectValue>{status === "draft" ? "草稿" : "已发布"}</SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    <SelectGroup>
                      <SelectItem value="draft">草稿</SelectItem>
                      <SelectItem value="published">已发布</SelectItem>
                    </SelectGroup>
                  </SelectContent>
                </Select>
                <FieldDescription>「发布文章」按钮会同时把状态设为已发布。</FieldDescription>
              </Field>
              <Field>
                <FieldLabel>可见性</FieldLabel>
                <Select
                  value={visibility}
                  onValueChange={(value) => {
                    if (value === "public" || value === "unlisted" || value === "private") {
                      setVisibility(value);
                    }
                  }}
                >
                  <SelectTrigger className="w-full">
                    <SelectValue>
                      {visibility === "public"
                        ? "公开 · 列表可见"
                        : visibility === "unlisted"
                          ? "不列出 · 仅链接可访问"
                          : "私密 · 仅作者可见"}
                    </SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    <SelectGroup>
                      <SelectItem value="public">公开 · 列表可见</SelectItem>
                      <SelectItem value="unlisted">不列出 · 仅链接可访问</SelectItem>
                      <SelectItem value="private">私密 · 仅作者可见</SelectItem>
                    </SelectGroup>
                  </SelectContent>
                </Select>
              </Field>
              <Field orientation="horizontal">
                <Switch
                  id="post-pinned"
                  checked={isPinned}
                  onCheckedChange={(checked) => setIsPinned(Boolean(checked))}
                />
                <FieldLabel htmlFor="post-pinned">置顶文章</FieldLabel>
              </Field>
              <Field>
                <FieldLabel>分类</FieldLabel>
                <Select
                  value={categoryId}
                  onValueChange={(value) => setCategoryId(String(value ?? "none"))}
                >
                  <SelectTrigger className="w-full">
                    <SelectValue>
                      {categoryId === "none"
                        ? "未分类"
                        : (categoryOptions.find((option) => option.id === categoryId)?.label ??
                          "未分类")}
                    </SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    <SelectGroup>
                      <SelectItem value="none">未分类</SelectItem>
                      {categoryOptions.map((option) => (
                        <SelectItem key={option.id} value={option.id}>
                          {option.label}
                        </SelectItem>
                      ))}
                    </SelectGroup>
                  </SelectContent>
                </Select>
              </Field>
              <Field>
                <FieldLabel htmlFor="post-password">访问密码</FieldLabel>
                <Input
                  id="post-password"
                  type="text"
                  value={password}
                  disabled={removePassword}
                  onChange={(event) => setPassword(event.target.value)}
                  placeholder={
                    hasPassword ? "已设置密码，输入新密码可修改" : "留空表示不设置密码"
                  }
                  autoComplete="off"
                />
                {hasPassword ? (
                  <div className="flex items-center gap-2">
                    <Badge variant="secondary">当前已设置密码</Badge>
                    <Button
                      type="button"
                      variant="link"
                      size="sm"
                      className="h-auto px-0"
                      onClick={() => {
                        setRemovePassword((current) => !current);
                        setPassword("");
                      }}
                    >
                      {removePassword ? "取消清除" : "清除密码"}
                    </Button>
                  </div>
                ) : (
                  <FieldDescription>设置后读者需要输入密码才能阅读正文。</FieldDescription>
                )}
              </Field>
            </FieldGroup>
          </section>

          <section className="admin-glass-card rounded-2xl p-4 sm:p-5">
            <h2 className="mb-3 text-[15px] font-semibold tracking-tight">封面图</h2>
            {coverUrl ? (
              <div className="flex flex-col gap-2">
                <div className="aspect-[16/9] overflow-hidden rounded-xl border border-border bg-muted">
                  <img src={coverUrl} alt="封面预览" className="size-full object-cover" />
                </div>
                <div className="flex gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => setCoverPickerOpen(true)}
                  >
                    <ImagePlusIcon data-icon="inline-start" />
                    更换封面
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
                    <XIcon data-icon="inline-start" />
                    移除
                  </Button>
                </div>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setCoverPickerOpen(true)}
                className="flex aspect-[16/9] w-full flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-border bg-muted/40 text-muted-foreground transition-colors hover:border-primary/50 hover:text-primary"
              >
                <ImageIcon className="size-6" />
                <span className="text-xs">选择封面图</span>
              </button>
            )}
          </section>

          <section className="admin-glass-card rounded-2xl p-4 sm:p-5">
            <h2 className="mb-3 text-[15px] font-semibold tracking-tight">标签</h2>
            {tagIds.length > 0 ? (
              <div className="mb-3 flex flex-wrap gap-1.5">
                {tagIds.map((id) => {
                  const tag = tags.find((item) => item.id === id);
                  if (!tag) return null;
                  return (
                    <button
                      key={id}
                      type="button"
                      className="inline-flex items-center gap-1 rounded-full bg-primary/12 px-2.5 py-1 text-xs font-medium text-primary transition-colors hover:bg-primary/20"
                      onClick={() => toggleTag(id)}
                    >
                      #{tag.name}
                      <XIcon className="size-3" />
                    </button>
                  );
                })}
              </div>
            ) : null}
            {tags.length === 0 && !tagsQuery.isPending ? (
              <Empty className="border-0 p-2">
                <EmptyHeader>
                  <EmptyMedia variant="icon">
                    <PlusIcon />
                  </EmptyMedia>
                  <EmptyTitle>还没有标签</EmptyTitle>
                  <EmptyDescription>在下方输入名称快速创建标签。</EmptyDescription>
                </EmptyHeader>
              </Empty>
            ) : (
              <div className="mb-3 flex max-h-44 flex-wrap gap-1.5 overflow-y-auto rounded-lg border border-border p-2">
                {tags.map((tag) => {
                  const selected = tagIds.includes(tag.id);
                  return (
                    <button
                      key={tag.id}
                      type="button"
                      onClick={() => toggleTag(tag.id)}
                      className={cn(
                        "rounded-full border px-2.5 py-1 text-xs transition-colors",
                        selected
                          ? "border-primary/40 bg-primary/12 font-medium text-primary"
                          : "border-border text-muted-foreground hover:border-primary/40 hover:text-foreground"
                      )}
                    >
                      {tag.name}
                    </button>
                  );
                })}
              </div>
            )}
            <div className="flex gap-2">
              <Input
                value={newTagName}
                onChange={(event) => setNewTagName(event.target.value)}
                placeholder="新建标签"
                onKeyDown={(event) => {
                  if (event.key === "Enter") {
                    event.preventDefault();
                    void handleCreateTag();
                  }
                }}
              />
              <Button
                type="button"
                variant="outline"
                size="icon"
                aria-label="创建并选中标签"
                disabled={createTag.isPending || !newTagName.trim()}
                onClick={() => void handleCreateTag()}
              >
                <PlusIcon data-icon="inline-start" />
              </Button>
            </div>
          </section>

          <section className="admin-glass-card rounded-2xl p-4 sm:p-5">
            <Field>
              <FieldLabel htmlFor="post-summary">摘要</FieldLabel>
              <Textarea
                id="post-summary"
                value={summary}
                onChange={(event) => setSummary(event.target.value)}
                rows={4}
                placeholder="留空时前台列表会从正文自动提取摘要"
              />
            </Field>
          </section>
        </aside>
      </div>

      <MediaPickerDialog
        open={coverPickerOpen}
        onOpenChange={setCoverPickerOpen}
        title="选择封面图"
        description="从媒体库选择文章封面，或上传一张新图片。"
        selectedId={coverId}
        onSelect={(media) => {
          setCoverId(media.id);
          setCoverUrl(media.url);
        }}
      />
    </>
  );
}
