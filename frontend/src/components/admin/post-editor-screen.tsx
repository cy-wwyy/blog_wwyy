"use client";

/* eslint-disable @next/next/no-img-element */

import {
  ArrowLeftIcon,
  CheckIcon,
  ExternalLinkIcon,
  HistoryIcon,
  ImageIcon,
  ImagePlusIcon,
  PlusIcon,
  SaveIcon,
  SendIcon,
  SlidersHorizontalIcon,
  SparklesIcon,
  XIcon,
} from "lucide-react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { ConfirmDialog } from "@/components/admin/confirm-dialog";
import type { MarkdownEditorHandle } from "@/components/admin/markdown-editor";
import { MediaPickerDialog } from "@/components/admin/media-picker-dialog";
import { AdminPageActions } from "@/components/admin/page-actions";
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
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import { Spinner } from "@/components/ui/spinner";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "@/components/ui/toast";
import {
  useAdminPost,
  useCreatePost,
  usePostRevisions,
  useRestoreRevision,
  useUpdatePost,
  type PostAdminDetail,
  type PostCreate,
  type PostRevision,
  type PostUpdate,
} from "@/hooks/use-posts";
import {
  useAdminCategories,
  useAdminTags,
  useCreateTag,
  type CategoryAdmin,
} from "@/hooks/use-taxonomy";
import {
  formatDateTime,
  isoToShanghaiInput,
  shanghaiInputToIso,
} from "@/lib/format";
import { cn } from "@/lib/utils";

const MarkdownEditor = dynamic(
  () =>
    import("@/components/admin/markdown-editor").then(
      (mod) => mod.MarkdownEditor
    ),
  {
    ssr: false,
    loading: () => (
      <div className="h-[520px] rounded-xl border border-border bg-white/60" />
    ),
  }
);

type PostStatus = "draft" | "published";
type PostVisibility = "public" | "unlisted" | "private";

const NEW_DRAFT_STORAGE_KEY = "blog-wwyy:new-post-draft";
const AUTOSAVE_DELAY = 2000;
const DRAFT_BACKUP_DELAY = 800;

interface FormSnapshotFields {
  title: string;
  slug: string;
  summary: string;
  status: PostStatus;
  visibility: PostVisibility;
  isPinned: boolean;
  categoryId: string;
  publishedAt: string;
  tagIds: string[];
  coverId: string | null;
  seoTitle: string;
  seoDescription: string;
  canonicalUrl: string;
  noindex: boolean;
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
  publishedAt: "",
  tagIds: [],
  coverId: null,
  seoTitle: "",
  seoDescription: "",
  canonicalUrl: "",
  noindex: false,
});

function summarizeMarkdown(markdown: string, limit = 120): string {
  const text = markdown
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/`([^`]*)`/g, "$1")
    .replace(/!\[[^\]]*\]\([^)]*\)/g, " ")
    .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/<[^>]+>/g, " ")
    .replace(/^\s{0,3}(#{1,6}|>|[-*+]|\d+\.)\s+/gm, "")
    .replace(/[*_~|]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (text.length <= limit) return text;
  return `${text.slice(0, limit).trimEnd()}…`;
}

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
  const [historyOpen, setHistoryOpen] = useState(false);
  const revisionsQuery = usePostRevisions(postId, historyOpen);
  const restoreRevision = useRestoreRevision(postId ?? "");

  const initialized = useRef(false);
  const editorRef = useRef<MarkdownEditorHandle>(null);
  const contentVersionRef = useRef(0);
  const autosaveInFlightRef = useRef(false);

  const [ready, setReady] = useState(false);
  const [title, setTitle] = useState("");
  const [slug, setSlug] = useState("");
  const [summary, setSummary] = useState("");
  const [seoTitle, setSeoTitle] = useState("");
  const [seoDescription, setSeoDescription] = useState("");
  const [canonicalUrl, setCanonicalUrl] = useState("");
  const [noindex, setNoindex] = useState(false);
  const [initialContent, setInitialContent] = useState("");
  const [latestMarkdown, setLatestMarkdown] = useState("");
  const [contentDirty, setContentDirty] = useState(false);
  const [savedSnapshot, setSavedSnapshot] = useState(EMPTY_FORM_SNAPSHOT);
  const [savedStatus, setSavedStatus] = useState<PostStatus>("draft");
  const [status, setStatus] = useState<PostStatus>("draft");
  const [visibility, setVisibility] = useState<PostVisibility>("public");
  const [isPinned, setIsPinned] = useState(false);
  const [categoryId, setCategoryId] = useState("none");
  const [publishedAtInput, setPublishedAtInput] = useState("");
  const [tagIds, setTagIds] = useState<string[]>([]);
  const [coverId, setCoverId] = useState<string | null>(null);
  const [coverUrl, setCoverUrl] = useState<string | null>(null);
  const [password, setPassword] = useState("");
  const [hasPassword, setHasPassword] = useState(false);
  const [removePassword, setRemovePassword] = useState(false);
  const [newTagName, setNewTagName] = useState("");
  const [coverPickerOpen, setCoverPickerOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [lastSavedAt, setLastSavedAt] = useState<Date | null>(null);
  const [autosaving, setAutosaving] = useState(false);
  const [editorKey, setEditorKey] = useState(0);
  const [expandedRevisionId, setExpandedRevisionId] = useState<string | null>(null);
  const [restoring, setRestoring] = useState<PostRevision | null>(null);
  const [scheduleNow, setScheduleNow] = useState<number | null>(null);

  useEffect(() => {
    const frame = window.requestAnimationFrame(() => setScheduleNow(Date.now()));
    return () => window.cancelAnimationFrame(frame);
  }, [publishedAtInput, status]);

  const applyPostDetail = useCallback((data: PostAdminDetail) => {
    const nextStatus: PostStatus = data.status === "published" ? "published" : "draft";
    const nextCategoryId = data.category_id ?? "none";
    const nextPublishedAt = isoToShanghaiInput(data.published_at);
    const nextTagIds = data.tags.map((tag) => tag.id);
    const nextCoverId = data.cover_media_id ?? null;
    const nextSummary = data.summary ?? "";
    const nextSeoTitle = data.seo_title ?? "";
    const nextSeoDescription = data.seo_description ?? "";
    const nextCanonicalUrl = data.canonical_url ?? "";
    const nextNoindex = data.noindex ?? false;
    setTitle(data.title);
    setSlug(data.slug);
    setSummary(nextSummary);
    setSeoTitle(nextSeoTitle);
    setSeoDescription(nextSeoDescription);
    setCanonicalUrl(nextCanonicalUrl);
    setNoindex(nextNoindex);
    setInitialContent(data.content);
    setLatestMarkdown(data.content);
    setContentDirty(false);
    setStatus(nextStatus);
    setSavedStatus(nextStatus);
    setVisibility(data.visibility);
    setIsPinned(data.is_pinned);
    setCategoryId(nextCategoryId);
    setPublishedAtInput(nextPublishedAt);
    setTagIds(nextTagIds);
    setCoverId(nextCoverId);
    setCoverUrl(data.cover_url ?? null);
    setHasPassword(data.has_password);
    setPassword("");
    setRemovePassword(false);
    setEditorKey((current) => current + 1);
    setSavedSnapshot(
      formSnapshotOf({
        title: data.title,
        slug: data.slug,
        summary: nextSummary,
        status: nextStatus,
        visibility: data.visibility,
        isPinned: data.is_pinned,
        categoryId: nextCategoryId,
        publishedAt: nextPublishedAt,
        tagIds: nextTagIds,
        coverId: nextCoverId,
        seoTitle: nextSeoTitle,
        seoDescription: nextSeoDescription,
        canonicalUrl: nextCanonicalUrl,
        noindex: nextNoindex,
      })
    );
    setReady(true);
  }, []);

  // Load an existing post once.
  useEffect(() => {
    const data = postQuery.data;
    if (!data || initialized.current) return;
    initialized.current = true;
    applyPostDetail(data);
  }, [postQuery.data, applyPostDetail]);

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
            setSeoTitle(typeof draft.seoTitle === "string" ? draft.seoTitle : "");
            setSeoDescription(
              typeof draft.seoDescription === "string" ? draft.seoDescription : ""
            );
            setCanonicalUrl(
              typeof draft.canonicalUrl === "string" ? draft.canonicalUrl : ""
            );
            setNoindex(Boolean(draft.noindex));
            setStatus(restoredStatus);
            setVisibility(restoredVisibility);
            setIsPinned(Boolean(draft.isPinned));
            setCategoryId(
              typeof draft.categoryId === "string" ? draft.categoryId : "none"
            );
            setPublishedAtInput(
              typeof draft.publishedAt === "string" ? draft.publishedAt : ""
            );
            setTagIds(
              Array.isArray(draft.tagIds)
                ? draft.tagIds.filter(
                    (id): id is string => typeof id === "string"
                  )
                : []
            );
            setInitialContent(draftContent);
            setLatestMarkdown(draftContent);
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

  const categoryOptions = useMemo(
    () => flattenCategoryOptions(categoriesQuery.data ?? []),
    [categoriesQuery.data]
  );
  const tags = tagsQuery.data ?? [];
  const previewHref =
    isEditing && postId && postQuery.data?.preview_token
      ? `/preview/${postId}?token=${encodeURIComponent(postQuery.data.preview_token)}`
      : null;
  const isScheduled = Boolean(
    status === "published" &&
      publishedAtInput &&
      scheduleNow !== null &&
      new Date(shanghaiInputToIso(publishedAtInput) ?? 0).getTime() > scheduleNow
  );
  const prePublishWarnings: string[] = [];
  if (!summary.trim()) prePublishWarnings.push("未填写摘要，列表将自动截取正文开头");
  if (!coverId) prePublishWarnings.push("未选择封面图");
  if (categoryId === "none") {
    prePublishWarnings.push("未选择分类");
  }
  if (tagIds.length === 0) prePublishWarnings.push("未添加标签");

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
        publishedAt: publishedAtInput,
        tagIds,
        coverId,
        seoTitle,
        seoDescription,
        canonicalUrl,
        noindex,
      }),
    [
      title,
      slug,
      summary,
      status,
      visibility,
      isPinned,
      categoryId,
      publishedAtInput,
      tagIds,
      coverId,
      seoTitle,
      seoDescription,
      canonicalUrl,
      noindex,
    ]
  );
  const isDirty = ready && (contentDirty || formSnapshot !== savedSnapshot);

  const saving = createPost.isPending || updatePost.isPending;

  const handleEditorChange = useCallback((markdown: string) => {
    setLatestMarkdown(markdown);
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
        latestMarkdown.trim() ||
        tagIds.length > 0 ||
        coverId ||
        categoryId !== "none" ||
        publishedAtInput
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
          content: editorRef.current?.getMarkdown() ?? latestMarkdown,
          status,
          visibility,
          isPinned,
          categoryId,
          publishedAt: publishedAtInput,
          tagIds,
          seoTitle,
          seoDescription,
          canonicalUrl,
          noindex,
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
    latestMarkdown,
    status,
    visibility,
    isPinned,
    categoryId,
    publishedAtInput,
    tagIds,
    coverId,
    seoTitle,
    seoDescription,
    canonicalUrl,
    noindex,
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
      const markdown = editorRef.current?.getMarkdown() ?? latestMarkdown;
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
        published_at: shanghaiInputToIso(publishedAtInput),
        tag_ids: tagIds,
        cover_media_id: coverId,
        seo_title: seoTitle.trim() || null,
        seo_description: seoDescription.trim() || null,
        canonical_url: canonicalUrl.trim() || null,
        noindex,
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
              publishedAt: publishedAtInput,
              tagIds,
              coverId,
              seoTitle,
              seoDescription,
              canonicalUrl,
              noindex,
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
    publishedAtInput,
    tagIds,
    coverId,
    seoTitle,
    seoDescription,
    canonicalUrl,
    noindex,
    latestMarkdown,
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
    const markdown = editorRef.current?.getMarkdown() ?? latestMarkdown;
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
      published_at: shanghaiInputToIso(publishedAtInput),
      tag_ids: tagIds,
      cover_media_id: coverId,
      seo_title: seoTitle.trim() || null,
      seo_description: seoDescription.trim() || null,
      canonical_url: canonicalUrl.trim() || null,
      noindex,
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
        setLatestMarkdown(markdown);
        const nextPublishedAt = isoToShanghaiInput(updated.published_at);
        setPublishedAtInput(nextPublishedAt);
        setSavedSnapshot(
          formSnapshotOf({
            title,
            slug: updated.slug,
            summary,
            status: updatedStatus,
            visibility,
            isPinned,
            categoryId,
            publishedAt: nextPublishedAt,
            tagIds,
            coverId,
            seoTitle,
            seoDescription,
            canonicalUrl,
            noindex,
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

  async function handleRestoreRevision() {
    if (!restoring || !postId) return;
    try {
      const updated = await restoreRevision.mutateAsync(restoring.id);
      applyPostDetail(updated);
      toast.add({
        title: "已恢复历史版本",
        description: `内容已恢复为 ${formatDateTime(restoring.created_at)} 的版本`,
        type: "success",
      });
      setRestoring(null);
      setHistoryOpen(false);
    } catch (error) {
      toast.add({ title: "恢复失败", description: (error as Error).message, type: "error" });
    }
  }

  async function handleGenerateSummary() {
    const markdown = editorRef.current?.getMarkdown() ?? latestMarkdown;
    const excerpt = summarizeMarkdown(markdown);
    if (!excerpt) {
      toast.add({ title: "正文还是空的", description: "先写一些正文再提取摘要。", type: "info" });
      return;
    }
    setSummary(excerpt);
    toast.add({ title: "已从正文提取摘要", type: "success" });
  }

  if (isEditing && postQuery.isPending) {
    return (
      <>
        <div className="flex flex-col gap-4">
          <Skeleton className="h-24 rounded-2xl" />
          <Skeleton className="h-[520px] rounded-2xl" />
        </div>
      </>
    );
  }

  if (isEditing && postQuery.isError) {
    return (
      <>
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
        <div className="flex flex-col gap-4">
          <Skeleton className="h-24 rounded-2xl" />
          <Skeleton className="h-[520px] rounded-2xl" />
        </div>
      </>
    );
  }

  return (
    <>
      <AdminPageActions>
        <div
          className="flex items-center gap-1.5 text-xs text-muted-foreground empty:hidden sm:mr-1 sm:gap-2"
          aria-live="polite"
        >
          {autosaving ? (
            <>
              <Spinner className="size-3.5" />
              <span className="sr-only sm:not-sr-only">正在自动保存…</span>
            </>
          ) : saving ? (
            <>
              <Spinner className="size-3.5" />
              <span className="sr-only sm:not-sr-only">保存中…</span>
            </>
          ) : isDirty ? (
            <>
              <span
                aria-hidden="true"
                className="size-2 rounded-full bg-primary sm:hidden"
              />
              <Badge variant="outline" className="hidden sm:inline-flex">
                未保存的修改
              </Badge>
              <span className="sr-only sm:hidden">未保存的修改</span>
              {lastSavedAt ? (
                <span className="hidden sm:inline">
                  上次保存 {formatSavedTime(lastSavedAt)}
                </span>
              ) : null}
              {isEditing && status === "draft" && savedStatus === "draft" ? (
                <span className="hidden sm:inline">草稿将自动保存</span>
              ) : null}
            </>
          ) : lastSavedAt ? (
            <>
              <CheckIcon className="size-3.5 text-primary" />
              <span className="sr-only text-primary sm:not-sr-only">
                已保存 {formatSavedTime(lastSavedAt)}
              </span>
            </>
          ) : null}
        </div>
        <Button
          variant="outline"
          render={<Link href="/admin/posts" />}
          nativeButton={false}
          aria-label="返回列表"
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
          <span className="hidden sm:inline">返回列表</span>
        </Button>
        {previewHref ? (
          <Button
            variant="outline"
            render={
              <a href={previewHref} target="_blank" rel="noreferrer" />
            }
            nativeButton={false}
            aria-label="预览文章"
            title="在新标签页预览（草稿也可查看）"
          >
            <ExternalLinkIcon data-icon="inline-start" />
            <span className="hidden sm:inline">预览</span>
          </Button>
        ) : (
          <Button
            variant="outline"
            disabled
            aria-label="预览文章"
            title="保存后可预览"
            className="hidden sm:inline-flex"
          >
            <ExternalLinkIcon data-icon="inline-start" />
            预览
          </Button>
        )}
        {isEditing ? (
          <Button
            variant="outline"
            aria-label="历史版本"
            title="历史版本"
            onClick={() => setHistoryOpen(true)}
          >
            <HistoryIcon data-icon="inline-start" />
            <span className="hidden sm:inline">历史</span>
          </Button>
        ) : null}
        <Button
          variant="outline"
          aria-label="文章设置"
          onClick={() => setSettingsOpen(true)}
        >
          <SlidersHorizontalIcon data-icon="inline-start" />
          <span className="hidden sm:inline">设置</span>
        </Button>
        <Button
          variant="outline"
          aria-label="保存草稿"
          disabled={saving}
          onClick={() => void save("draft")}
        >
          {saving ? (
            <Spinner data-icon="inline-start" />
          ) : (
            <SaveIcon data-icon="inline-start" />
          )}
          <span className="hidden sm:inline">保存草稿</span>
        </Button>
        <Button disabled={saving} onClick={() => void save("published")}>
          {saving ? (
            <Spinner data-icon="inline-start" />
          ) : (
            <SendIcon data-icon="inline-start" />
          )}
          <span className="sm:hidden">
            {isEditing && status === "published" ? "更新" : "发布"}
          </span>
          <span className="hidden sm:inline">
            {isEditing && status === "published" ? "保存并更新" : "发布文章"}
          </span>
        </Button>
      </AdminPageActions>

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
        </section>

        <div className="min-w-0">
          <MarkdownEditor
            key={`${postId ?? "new"}-${editorKey}`}
            editorRef={editorRef}
            value={initialContent}
            onChange={handleEditorChange}
            onDirty={handleEditorDirty}
          />
        </div>
      </div>

      <Sheet open={settingsOpen} onOpenChange={setSettingsOpen}>
        <SheetContent
          side="right"
          showCloseButton={false}
          className="gap-0 p-0 data-[side=right]:w-[min(26rem,92vw)] data-[side=right]:sm:max-w-md"
        >
          <SheetHeader className="border-b border-border px-4 py-3.5 pr-12">
            <SheetTitle>文章设置</SheetTitle>
            <SheetDescription>发布选项、封面图、标签与摘要。</SheetDescription>
          </SheetHeader>
          <SheetClose
            render={
              <Button
                variant="ghost"
                size="icon-sm"
                aria-label="关闭文章设置"
                className="absolute top-2.5 right-3"
              />
            }
          >
            <XIcon />
          </SheetClose>
          <div className="flex-1 overflow-y-auto p-4">
            <div className="flex flex-col gap-4">
              <section className="admin-glass-card rounded-2xl p-4 sm:p-5">
                <h2 className="mb-3 text-[15px] font-semibold tracking-tight">发布设置</h2>
                <FieldGroup className="gap-4">
                  <Field>
                    <FieldLabel htmlFor="post-slug">Slug</FieldLabel>
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs text-muted-foreground">
                        /post/
                      </span>
                      <Input
                        id="post-slug"
                        value={slug}
                        onChange={(event) => setSlug(event.target.value)}
                        placeholder="留空自动生成"
                        className="font-mono text-xs"
                        maxLength={200}
                      />
                    </div>
                    <FieldDescription>文章地址的路径部分，留空时自动生成。</FieldDescription>
                  </Field>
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
                    <FieldDescription>顶栏的「发布」按钮会同时把状态设为已发布。</FieldDescription>
                  </Field>
                  <Field>
                    <FieldLabel htmlFor="post-published-at">发布时间（北京时间）</FieldLabel>
                    <div className="flex items-center gap-2">
                      <Input
                        id="post-published-at"
                        type="datetime-local"
                        value={publishedAtInput}
                        onChange={(event) => setPublishedAtInput(event.target.value)}
                        className="flex-1"
                      />
                      {publishedAtInput ? (
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={() => setPublishedAtInput("")}
                        >
                          立即
                        </Button>
                      ) : null}
                    </div>
                    <FieldDescription>
                      {isScheduled
                        ? "已设置为定时发布：到达该时间后文章才会出现在前台。"
                        : publishedAtInput
                          ? "留空则保存发布时立即生效；填写未来时间可定时发布。"
                          : "留空表示保存发布时立即生效。"}
                    </FieldDescription>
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
                <h2 className="mb-3 text-[15px] font-semibold tracking-tight">发布检查</h2>
                {prePublishWarnings.length === 0 ? (
                  <div className="flex items-center gap-2 text-sm text-primary">
                    <CheckIcon className="size-4" />
                    发布要素齐全，可以发布了。
                  </div>
                ) : (
                  <ul className="flex flex-col gap-1.5 text-sm text-muted-foreground">
                    {prePublishWarnings.map((warning) => (
                      <li key={warning} className="flex items-center gap-2">
                        <Badge variant="outline" className="h-5 px-1.5 text-[10px]">
                          建议
                        </Badge>
                        {warning}
                      </li>
                    ))}
                  </ul>
                )}
                {isScheduled ? (
                  <p className="mt-3 text-xs text-muted-foreground">
                    当前为定时发布，{formatDateTime(shanghaiInputToIso(publishedAtInput))} 后自动上线。
                  </p>
                ) : null}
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
                <div className="mb-2 flex items-center justify-between gap-2">
                  <FieldLabel htmlFor="post-summary">摘要</FieldLabel>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="h-7 px-2 text-xs"
                    onClick={() => void handleGenerateSummary()}
                  >
                    <SparklesIcon data-icon="inline-start" />
                    从正文提取
                  </Button>
                </div>
                <Textarea
                  id="post-summary"
                  value={summary}
                  onChange={(event) => setSummary(event.target.value)}
                  rows={4}
                  placeholder="留空时前台列表会从正文自动提取摘要"
                />
              </section>

              <section className="admin-glass-card rounded-2xl p-4 sm:p-5">
                <h3 className="mb-3 text-sm font-semibold">SEO 设置</h3>
                <FieldGroup>
                  <Field>
                    <FieldLabel htmlFor="post-seo-title">SEO 标题</FieldLabel>
                    <Input
                      id="post-seo-title"
                      value={seoTitle}
                      onChange={(event) => setSeoTitle(event.target.value)}
                      maxLength={200}
                      placeholder="留空使用文章标题"
                    />
                  </Field>
                  <Field>
                    <FieldLabel htmlFor="post-seo-description">SEO 描述</FieldLabel>
                    <Textarea
                      id="post-seo-description"
                      value={seoDescription}
                      onChange={(event) => setSeoDescription(event.target.value)}
                      rows={3}
                      placeholder="用于搜索引擎与社交分享的描述，留空使用摘要"
                    />
                  </Field>
                  <Field>
                    <FieldLabel htmlFor="post-canonical">规范链接（canonical）</FieldLabel>
                    <Input
                      id="post-canonical"
                      value={canonicalUrl}
                      onChange={(event) => setCanonicalUrl(event.target.value)}
                      maxLength={500}
                      placeholder="如 https://example.com/post/... 或 /post/..."
                    />
                  </Field>
                  <Field orientation="horizontal" className="items-center">
                    <Switch
                      id="post-noindex"
                      checked={noindex}
                      onCheckedChange={(checked) => setNoindex(Boolean(checked))}
                    />
                    <FieldLabel htmlFor="post-noindex">禁止搜索引擎索引（noindex）</FieldLabel>
                  </Field>
                </FieldGroup>
              </section>
            </div>
          </div>
        </SheetContent>
      </Sheet>

      <Sheet open={historyOpen} onOpenChange={setHistoryOpen}>
        <SheetContent
          side="right"
          showCloseButton={false}
          className="gap-0 p-0 data-[side=right]:w-[min(30rem,94vw)] data-[side=right]:sm:max-w-xl"
        >
          <SheetHeader className="border-b border-border px-4 py-3.5 pr-12">
            <SheetTitle>历史版本</SheetTitle>
            <SheetDescription>
              修改已发布文章或恢复旧版本时会自动留下快照，每篇文章最多保留 20 个版本。
            </SheetDescription>
          </SheetHeader>
          <SheetClose
            render={
              <Button
                variant="ghost"
                size="icon-sm"
                aria-label="关闭历史版本"
                className="absolute top-2.5 right-3"
              />
            }
          >
            <XIcon />
          </SheetClose>
          <div className="flex-1 overflow-y-auto p-4">
            {revisionsQuery.isPending ? (
              <div className="flex flex-col gap-2">
                {Array.from({ length: 4 }).map((_, index) => (
                  <Skeleton key={index} className="h-20 rounded-xl" />
                ))}
              </div>
            ) : revisionsQuery.isError ? (
              <Alert variant="destructive">
                <AlertTitle>历史版本加载失败</AlertTitle>
                <AlertDescription>
                  {(revisionsQuery.error as Error).message}
                </AlertDescription>
              </Alert>
            ) : (revisionsQuery.data?.items ?? []).length === 0 ? (
              <Empty className="border-0 py-10">
                <EmptyHeader>
                  <EmptyMedia variant="icon">
                    <HistoryIcon />
                  </EmptyMedia>
                  <EmptyTitle>还没有历史版本</EmptyTitle>
                  <EmptyDescription>
                    保存对已发布文章的修改后，这里会出现可恢复的旧版本。
                  </EmptyDescription>
                </EmptyHeader>
              </Empty>
            ) : (
              <div className="flex flex-col gap-3">
                {(revisionsQuery.data?.items ?? []).map((revision) => {
                  const expanded = expandedRevisionId === revision.id;
                  return (
                    <article
                      key={revision.id}
                      className="admin-glass-card rounded-xl p-3.5"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-medium">{revision.title}</p>
                          <p className="text-xs text-muted-foreground">
                            {formatDateTime(revision.created_at)}
                          </p>
                        </div>
                        <div className="flex items-center gap-1">
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            onClick={() =>
                              setExpandedRevisionId((current) =>
                                current === revision.id ? null : revision.id
                              )
                            }
                          >
                            {expanded ? "收起" : "查看"}
                          </Button>
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => setRestoring(revision)}
                          >
                            恢复
                          </Button>
                        </div>
                      </div>
                      {revision.summary ? (
                        <p className="mt-2 line-clamp-2 text-xs text-muted-foreground">
                          {revision.summary}
                        </p>
                      ) : null}
                      {expanded ? (
                        <pre className="mt-3 max-h-64 overflow-auto rounded-lg bg-muted p-3 text-xs leading-relaxed whitespace-pre-wrap">
                          {revision.content}
                        </pre>
                      ) : null}
                    </article>
                  );
                })}
              </div>
            )}
          </div>
        </SheetContent>
      </Sheet>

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

      <ConfirmDialog
        open={Boolean(restoring)}
        onOpenChange={(open) => !open && setRestoring(null)}
        title="恢复历史版本"
        description={`将文章内容恢复为 ${restoring ? formatDateTime(restoring.created_at) : ""} 的版本吗？当前内容会先自动另存为一个历史版本。`}
        confirmLabel="恢复此版本"
        pending={restoreRevision.isPending}
        onConfirm={() => void handleRestoreRevision()}
      />
    </>
  );
}
