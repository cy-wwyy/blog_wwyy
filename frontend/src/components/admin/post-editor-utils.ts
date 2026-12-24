import { shanghaiInputToIso } from "@/lib/format";

export type PostStatus = "draft" | "published";
export type PostVisibility = "public" | "unlisted" | "private";

export interface FormSnapshotFields {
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

export interface NewDraftBackup extends Omit<FormSnapshotFields, "coverId"> {
  content: string;
}

export interface SnapshotState {
  title: string;
  slug: string;
  summary: string;
  status: PostStatus;
  visibility: PostVisibility;
  isPinned: boolean;
  categoryId: string;
  publishedAtInput: string;
  tagIds: string[];
  coverId: string | null;
  seoTitle: string;
  seoDescription: string;
  canonicalUrl: string;
  noindex: boolean;
}

function formSnapshotOf(fields: FormSnapshotFields): string {
  return JSON.stringify(fields);
}

export function snapshotFromState(state: SnapshotState): string {
  return formSnapshotOf({
    title: state.title,
    slug: state.slug,
    summary: state.summary,
    status: state.status,
    visibility: state.visibility,
    isPinned: state.isPinned,
    categoryId: state.categoryId,
    publishedAt: state.publishedAtInput,
    tagIds: state.tagIds,
    coverId: state.coverId,
    seoTitle: state.seoTitle,
    seoDescription: state.seoDescription,
    canonicalUrl: state.canonicalUrl,
    noindex: state.noindex,
  });
}

export const EMPTY_FORM_SNAPSHOT = snapshotFromState({
  title: "",
  slug: "",
  summary: "",
  status: "draft",
  visibility: "public",
  isPinned: false,
  categoryId: "none",
  publishedAtInput: "",
  tagIds: [],
  coverId: null,
  seoTitle: "",
  seoDescription: "",
  canonicalUrl: "",
  noindex: false,
});

export interface PostPayloadFields {
  title: string;
  slug: string;
  summary: string;
  visibility: PostVisibility;
  isPinned: boolean;
  categoryId: string;
  publishedAtInput: string;
  tagIds: string[];
  coverId: string | null;
  seoTitle: string;
  seoDescription: string;
  canonicalUrl: string;
  noindex: boolean;
}

export interface PostPayload {
  title: string;
  slug: string | undefined;
  summary: string | null;
  content: string;
  status: PostStatus;
  visibility: PostVisibility;
  is_pinned: boolean;
  category_id: string | null;
  published_at: string | null;
  tag_ids: string[];
  cover_media_id: string | null;
  seo_title: string | null;
  seo_description: string | null;
  canonical_url: string | null;
  noindex: boolean;
}

/** Shared payload builder for auto-save and manual save/create. */
export function buildPostPayload(
  fields: PostPayloadFields,
  markdown: string,
  status: PostStatus
): PostPayload {
  return {
    title: fields.title.trim(),
    slug: fields.slug.trim() ? fields.slug.trim() : undefined,
    summary: fields.summary.trim() || null,
    content: markdown,
    status,
    visibility: fields.visibility,
    is_pinned: fields.isPinned,
    category_id: fields.categoryId === "none" ? null : fields.categoryId,
    published_at: shanghaiInputToIso(fields.publishedAtInput),
    tag_ids: fields.tagIds,
    cover_media_id: fields.coverId,
    seo_title: fields.seoTitle.trim() || null,
    seo_description: fields.seoDescription.trim() || null,
    canonical_url: fields.canonicalUrl.trim() || null,
    noindex: fields.noindex,
  };
}

export function summarizeMarkdown(markdown: string, limit = 120): string {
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

export function formatSavedTime(date: Date): string {
  return new Intl.DateTimeFormat("zh-CN", {
    timeZone: "Asia/Shanghai",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).format(date);
}

export const NEW_DRAFT_STORAGE_KEY = "blog-wwyy:new-post-draft";

export function readNewPostDraft(): Partial<NewDraftBackup> | null {
  try {
    const raw = window.localStorage.getItem(NEW_DRAFT_STORAGE_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as Partial<NewDraftBackup>;
  } catch {
    return null;
  }
}

export function writeNewPostDraft(backup: NewDraftBackup) {
  try {
    window.localStorage.setItem(NEW_DRAFT_STORAGE_KEY, JSON.stringify(backup));
  } catch {
    // Ignore quota/storage errors.
  }
}

export function clearNewPostDraft() {
  try {
    window.localStorage.removeItem(NEW_DRAFT_STORAGE_KEY);
  } catch {
    // Ignore unavailable localStorage.
  }
}
