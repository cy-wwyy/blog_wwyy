"use client";

import {
  ArrowLeftIcon,
  CheckIcon,
  ExternalLinkIcon,
  HistoryIcon,
  SaveIcon,
  SendIcon,
  SlidersHorizontalIcon,
} from "lucide-react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import type { MarkdownEditorHandle } from "@/components/admin/markdown-editor";
import { AdminPageActions } from "@/components/admin/page-actions";
import {
  buildPostPayload,
  clearNewPostDraft,
  EMPTY_FORM_SNAPSHOT,
  formatSavedTime,
  readNewPostDraft,
  snapshotFromState,
  summarizeMarkdown,
  writeNewPostDraft,
  type NewDraftBackup,
  type PostStatus,
  type PostVisibility,
} from "@/components/admin/post-editor-utils";
import { PostRevisionSheet } from "@/components/admin/post-revision-sheet";
import { PostSettingsSheet } from "@/components/admin/post-settings-sheet";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Spinner } from "@/components/ui/spinner";
import { toast } from "@/components/ui/toast";
import {
  useAdminPost,
  useCreatePost,
  useUpdatePost,
  type PostAdminDetail,
  type PostCreate,
  type PostUpdate,
} from "@/hooks/use-posts";
import { useAdminCategories, useAdminTags } from "@/hooks/use-taxonomy";
import { flattenCategoryOptions } from "@/lib/categories";
import { isoToShanghaiInput, shanghaiInputToIso } from "@/lib/format";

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

const AUTOSAVE_DELAY = 2000;
const DRAFT_BACKUP_DELAY = 800;

export function PostEditorScreen({ postId }: { postId?: string }) {
  const router = useRouter();
  const isEditing = Boolean(postId);
  const postQuery = useAdminPost(postId);
  const categoriesQuery = useAdminCategories();
  const tagsQuery = useAdminTags();
  const createPost = useCreatePost();
  const updatePost = useUpdatePost(postId ?? "");
  const updatePostAsync = updatePost.mutateAsync;
  const [historyOpen, setHistoryOpen] = useState(false);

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
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [lastSavedAt, setLastSavedAt] = useState<Date | null>(null);
  const [autosaving, setAutosaving] = useState(false);
  const [editorKey, setEditorKey] = useState(0);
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
      snapshotFromState({
        title: data.title,
        slug: data.slug,
        summary: nextSummary,
        status: nextStatus,
        visibility: data.visibility,
        isPinned: data.is_pinned,
        categoryId: nextCategoryId,
        publishedAtInput: nextPublishedAt,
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
        const draft = readNewPostDraft();
        if (draft) {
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
      snapshotFromState({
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
      clearNewPostDraft();
      return;
    }
    const timer = window.setTimeout(() => {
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
      writeNewPostDraft(backup);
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
      const payload: PostUpdate = buildPostPayload(
        {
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
        },
        markdown,
        "draft"
      );
      void updatePostAsync(payload)
        .then((updated) => {
          setSlug(updated.slug);
          setSavedSnapshot(
            snapshotFromState({
              title,
              slug: updated.slug,
              summary,
              status: "draft",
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

  async function save(nextStatus?: PostStatus) {
    if (!title.trim()) {
      toast.add({ title: "请先填写文章标题", type: "error" });
      return;
    }
    const targetStatus = nextStatus ?? status;
    const markdown = editorRef.current?.getMarkdown() ?? latestMarkdown;
    const versionAtSave = contentVersionRef.current;
    const base = buildPostPayload(
      {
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
      },
      markdown,
      targetStatus
    );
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
          snapshotFromState({
            title,
            slug: updated.slug,
            summary,
            status: updatedStatus,
            visibility,
            isPinned,
            categoryId,
            publishedAtInput: nextPublishedAt,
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
        clearNewPostDraft();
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

  function toggleRemovePassword() {
    setRemovePassword((current) => !current);
    setPassword("");
  }

  if (isEditing && postQuery.isPending) {
    return (
      <div className="flex flex-col gap-4">
        <Skeleton className="h-24 rounded-2xl" />
        <Skeleton className="h-[520px] rounded-2xl" />
      </div>
    );
  }

  if (isEditing && postQuery.isError) {
    return (
      <Alert variant="destructive">
        <AlertTitle>文章加载失败</AlertTitle>
        <AlertDescription>{(postQuery.error as Error).message}</AlertDescription>
      </Alert>
    );
  }

  if (!ready) {
    return (
      <div className="flex flex-col gap-4">
        <Skeleton className="h-24 rounded-2xl" />
        <Skeleton className="h-[520px] rounded-2xl" />
      </div>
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

      <PostSettingsSheet
        open={settingsOpen}
        onOpenChange={setSettingsOpen}
        slug={slug}
        onSlugChange={setSlug}
        status={status}
        onStatusChange={setStatus}
        isScheduled={isScheduled}
        publishedAtInput={publishedAtInput}
        onPublishedAtChange={setPublishedAtInput}
        visibility={visibility}
        onVisibilityChange={setVisibility}
        isPinned={isPinned}
        onIsPinnedChange={setIsPinned}
        categoryId={categoryId}
        onCategoryIdChange={setCategoryId}
        categoryOptions={categoryOptions}
        password={password}
        onPasswordChange={setPassword}
        hasPassword={hasPassword}
        removePassword={removePassword}
        onToggleRemovePassword={toggleRemovePassword}
        coverId={coverId}
        coverUrl={coverUrl}
        onCoverChange={(cover) => {
          setCoverId(cover.id);
          setCoverUrl(cover.url);
        }}
        tags={tags}
        tagsPending={tagsQuery.isPending}
        tagIds={tagIds}
        setTagIds={setTagIds}
        summary={summary}
        onSummaryChange={setSummary}
        onGenerateSummary={() => void handleGenerateSummary()}
        seoValues={{ seoTitle, seoDescription, canonicalUrl, noindex }}
        onSeoChange={(patch) => {
          if (patch.seoTitle !== undefined) setSeoTitle(patch.seoTitle);
          if (patch.seoDescription !== undefined) setSeoDescription(patch.seoDescription);
          if (patch.canonicalUrl !== undefined) setCanonicalUrl(patch.canonicalUrl);
          if (patch.noindex !== undefined) setNoindex(patch.noindex);
        }}
        prePublishWarnings={prePublishWarnings}
      />

      {isEditing && postId ? (
        <PostRevisionSheet
          open={historyOpen}
          onOpenChange={setHistoryOpen}
          postId={postId}
          onRestored={applyPostDetail}
        />
      ) : null}
    </>
  );
}
