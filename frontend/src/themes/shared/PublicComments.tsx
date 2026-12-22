"use client";

import { useCallback, useEffect, useState } from "react";

import type { components } from "@/lib/api/schema";
import { formatDateTime, relativeTime } from "@/lib/format";

type CommentNode = components["schemas"]["CommentPublic"];

const AVATAR_COLORS = [
  "#e0504f",
  "#3b82f6",
  "#f59e0b",
  "#10b981",
  "#8b5cf6",
  "#ec4899",
  "#0891b2",
];

function avatarColor(name: string): string {
  let hash = 0;
  for (let i = 0; i < name.length; i += 1) {
    hash = (hash * 31 + name.charCodeAt(i)) >>> 0;
  }
  return AVATAR_COLORS[hash % AVATAR_COLORS.length];
}

interface AuthorDraft {
  author_name: string;
  author_email: string;
  author_website: string;
}

function loadAuthorDraft(): AuthorDraft {
  try {
    const raw = window.localStorage.getItem("blog-comment-author");
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<AuthorDraft>;
      return {
        author_name: parsed.author_name ?? "",
        author_email: parsed.author_email ?? "",
        author_website: parsed.author_website ?? "",
      };
    }
  } catch {
    // ignore malformed storage
  }
  return { author_name: "", author_email: "", author_website: "" };
}

function saveAuthorDraft(draft: AuthorDraft) {
  try {
    window.localStorage.setItem("blog-comment-author", JSON.stringify(draft));
  } catch {
    // ignore storage errors
  }
}

const COMMENT_EMOJIS = [
  "😀",
  "😂",
  "😊",
  "😍",
  "🤔",
  "👍",
  "👏",
  "🎉",
  "❤️",
  "🔥",
  "🙏",
  "😅",
];

function CommentForm({
  postSlug,
  parentId,
  replyToName,
  onSubmitted,
  onCancel,
}: {
  postSlug: string;
  parentId?: string | null;
  replyToName?: string;
  onSubmitted: (
    message: string,
    info?: { id?: string | null; delete_token?: string | null }
  ) => void;
  onCancel?: () => void;
}) {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [website, setWebsite] = useState("");
  const [content, setContent] = useState("");
  const [honeypot, setHoneypot] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    const frame = window.requestAnimationFrame(() => {
      const draft = loadAuthorDraft();
      setName(draft.author_name);
      setEmail(draft.author_email);
      setWebsite(draft.author_website);
    });
    return () => window.cancelAnimationFrame(frame);
  }, []);

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    const trimmedName = name.trim();
    const trimmedEmail = email.trim();
    const trimmedContent = content.trim();
    if (!trimmedName) return setError("请填写昵称");
    if (!trimmedEmail || !trimmedEmail.includes("@")) return setError("请填写有效的邮箱地址");
    if (!trimmedContent) return setError("请填写评论内容");
    setSubmitting(true);
    try {
      const response = await fetch(`/api/v1/public/posts/${postSlug}/comments`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          author_name: trimmedName,
          author_email: trimmedEmail,
          author_website: website.trim() || null,
          content: trimmedContent,
          parent_id: parentId ?? null,
          honeypot,
        }),
      });
      const data = (await response.json()) as {
        message?: string;
        id?: string | null;
        delete_token?: string | null;
        detail?: unknown;
      };
      if (!response.ok) {
        const detail = data.detail;
        throw new Error(typeof detail === "string" ? detail : "提交失败，请稍后重试");
      }
      saveAuthorDraft({
        author_name: trimmedName,
        author_email: trimmedEmail,
        author_website: website.trim(),
      });
      setContent("");
      onSubmitted(data.message ?? "评论已提交，审核通过后会显示在这里。", {
        id: data.id,
        delete_token: data.delete_token,
      });
    } catch (submitError) {
      setError((submitError as Error).message || "提交失败，请稍后重试");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form className="comment-form" onSubmit={handleSubmit}>
      {replyToName ? (
        <div className="comment-form__reply">
          回复 @{replyToName}
          {onCancel ? (
            <button type="button" className="comment-form__cancel" onClick={onCancel}>
              取消
            </button>
          ) : null}
        </div>
      ) : null}
      <div className="comment-form__row">
        <input
          className="comment-input"
          type="text"
          placeholder="昵称 *"
          value={name}
          onChange={(event) => setName(event.target.value)}
          maxLength={50}
          aria-label="昵称"
        />
        <input
          className="comment-input"
          type="email"
          placeholder="邮箱 *（不会公开）"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          maxLength={255}
          aria-label="邮箱"
        />
        <input
          className="comment-input"
          type="url"
          placeholder="网站（可选）"
          value={website}
          onChange={(event) => setWebsite(event.target.value)}
          maxLength={500}
          aria-label="网站"
        />
      </div>
      <input
        className="comment-honeypot"
        type="text"
        value={honeypot}
        onChange={(event) => setHoneypot(event.target.value)}
        tabIndex={-1}
        autoComplete="off"
        aria-hidden="true"
        placeholder="请勿填写"
      />
      <textarea
        className="comment-textarea"
        rows={4}
        placeholder="写下你的评论…（支持 Markdown：**粗体**、*斜体*、`代码`、> 引用）"
        value={content}
        onChange={(event) => setContent(event.target.value)}
        maxLength={2000}
        aria-label="评论内容"
      />
      <div className="comment-emoji-row" role="group" aria-label="插入表情">
        {COMMENT_EMOJIS.map((emoji) => (
          <button
            key={emoji}
            type="button"
            className="comment-emoji-btn"
            onClick={() => setContent((current) => current + emoji)}
            aria-label={`插入表情 ${emoji}`}
          >
            {emoji}
          </button>
        ))}
      </div>
      {error ? (
        <div className="comment-form__error" role="alert">
          {error}
        </div>
      ) : null}
      <div className="comment-form__actions">
        <span className="comment-form__hint">评论经审核后显示 · 支持 Markdown 与表情</span>
        <button type="submit" className="btn btn--primary comment-submit" disabled={submitting}>
          {submitting ? "提交中…" : "发表评论"}
        </button>
      </div>
    </form>
  );
}

function HeartIcon({ filled = false }: { filled?: boolean }) {
  return (
    <svg
      viewBox="0 0 24 24"
      width="15"
      height="15"
      fill={filled ? "currentColor" : "none"}
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z" />
    </svg>
  );
}

const COMMENT_PAGE_SIZE = 20;
const COMMENT_TOKENS_KEY = "blog-comment-tokens";

function loadCommentTokens(): Record<string, string> {
  try {
    const raw = window.localStorage.getItem(COMMENT_TOKENS_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return {};
    const tokens: Record<string, string> = {};
    for (const [key, value] of Object.entries(parsed)) {
      if (typeof value === "string") tokens[key] = value;
    }
    return tokens;
  } catch {
    return {};
  }
}

function storeCommentTokens(tokens: Record<string, string>) {
  try {
    window.localStorage.setItem(COMMENT_TOKENS_KEY, JSON.stringify(tokens));
  } catch {
    // ignore storage failures
  }
}

export function PublicComments({
  postSlug,
  commentsEnabled = true,
}: {
  postSlug: string;
  commentsEnabled?: boolean;
}) {
  const [comments, setComments] = useState<CommentNode[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [replyTo, setReplyTo] = useState<{ id: string; name: string } | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [refreshKey, setRefreshKey] = useState(0);
  const [tokens, setTokens] = useState<Record<string, string>>({});

  useEffect(() => {
    const frame = window.requestAnimationFrame(() => {
      setTokens(loadCommentTokens());
    });
    return () => window.cancelAnimationFrame(frame);
  }, []);

  useEffect(() => {
    let cancelled = false;
    const frame = window.requestAnimationFrame(() => {
      if (!cancelled) setLoading(true);
    });
    fetch(
      `/api/v1/public/posts/${postSlug}/comments?page=1&page_size=${COMMENT_PAGE_SIZE}`
    )
      .then(async (response) => {
        if (!response.ok) throw new Error("failed");
        return (await response.json()) as {
          items: CommentNode[];
          total: number;
          page?: number;
          pages?: number;
        };
      })
      .then((data) => {
        if (cancelled) return;
        setComments(data.items);
        setTotal(data.total);
        setPage(data.page ?? 1);
        setPages(data.pages ?? 1);
        setError(null);
      })
      .catch(() => {
        if (!cancelled) setError("评论加载失败，请稍后重试。");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
      window.cancelAnimationFrame(frame);
    };
  }, [postSlug, refreshKey]);

  async function loadMoreComments() {
    if (loadingMore || page >= pages) return;
    setLoadingMore(true);
    try {
      const nextPage = page + 1;
      const response = await fetch(
        `/api/v1/public/posts/${postSlug}/comments?page=${nextPage}&page_size=${COMMENT_PAGE_SIZE}`
      );
      if (!response.ok) throw new Error("failed");
      const data = (await response.json()) as {
        items: CommentNode[];
        total: number;
        page?: number;
        pages?: number;
      };
      setComments((current) => [...current, ...data.items]);
      setTotal(data.total);
      setPage(data.page ?? nextPage);
      setPages(data.pages ?? pages);
    } catch {
      setError("评论加载失败，请稍后重试。");
    } finally {
      setLoadingMore(false);
    }
  }

  function rememberCommentToken(info?: {
    id?: string | null;
    delete_token?: string | null;
  }) {
    if (!info?.id || !info.delete_token) return;
    setTokens((current) => {
      const next = { ...current, [info.id as string]: info.delete_token as string };
      storeCommentTokens(next);
      return next;
    });
  }

  async function deleteOwnComment(commentId: string) {
    const token = tokens[commentId];
    if (!token) return;
    try {
      const response = await fetch(
        `/api/v1/public/comments/${commentId}?token=${encodeURIComponent(token)}`,
        { method: "DELETE" }
      );
      if (!response.ok) throw new Error("failed");
      setTokens((current) => {
        const next = { ...current };
        delete next[commentId];
        storeCommentTokens(next);
        return next;
      });
      setNotice("评论已删除。");
      setRefreshKey((key) => key + 1);
    } catch {
      setError("删除失败，请稍后重试。");
    }
  }

  const updateTree = useCallback(
    (updater: (node: CommentNode) => CommentNode) => {
      const walk = (nodes: CommentNode[]): CommentNode[] =>
        nodes.map((node) => updater({ ...node, replies: walk(node.replies) }));
      setComments((previous) => walk(previous));
    },
    []
  );

  async function toggleLike(commentId: string) {
    try {
      const response = await fetch(`/api/v1/public/comments/${commentId}/like`, {
        method: "POST",
      });
      if (!response.ok) return;
      const data = (await response.json()) as { liked: boolean; like_count: number };
      updateTree((node) =>
        node.id === commentId
          ? { ...node, liked: data.liked, like_count: data.like_count }
          : node
      );
    } catch {
      // ignore transient network failure
    }
  }

  function renderComment(node: CommentNode, depth = 0) {
    const color = avatarColor(node.author_name);
    return (
      <div
        key={node.id}
        className={`comment-item${depth > 0 ? " comment-item--reply" : ""}`}
      >
        <span
          className="comment-avatar"
          style={{ backgroundColor: color }}
          aria-hidden="true"
        >
          {node.author_name.slice(0, 1).toUpperCase()}
        </span>
        <div className="comment-main">
          <div className="comment-head">
            {node.author_website ? (
              <a
                className="comment-author"
                href={node.author_website}
                target="_blank"
                rel="noopener noreferrer nofollow ugc"
              >
                {node.author_name}
              </a>
            ) : (
              <span className="comment-author">{node.author_name}</span>
            )}
            {node.is_author ? <span className="comment-badge">博主</span> : null}
            <time className="comment-time" title={formatDateTime(node.created_at)}>
              {relativeTime(node.created_at)}
            </time>
            <span className="comment-actions">
              <button
                type="button"
                className={`comment-action comment-like${node.liked ? " is-liked" : ""}`}
                onClick={() => toggleLike(node.id)}
                aria-label={node.liked ? "取消点赞" : "点赞"}
              >
                <HeartIcon filled={node.liked} />
                {node.like_count > 0 ? <span>{node.like_count}</span> : null}
              </button>
              {commentsEnabled ? (
                <button
                  type="button"
                  className="comment-action comment-reply-btn"
                  onClick={() => {
                    setReplyTo({ id: node.id, name: node.author_name });
                    setNotice(null);
                  }}
                >
                  回复
                </button>
              ) : null}
              {tokens[node.id] ? (
                <button
                  type="button"
                  className="comment-action comment-delete-btn"
                  onClick={() => void deleteOwnComment(node.id)}
                >
                  删除
                </button>
              ) : null}
            </span>
          </div>
          <div
            className="comment-content"
            dangerouslySetInnerHTML={{
              __html: node.content_html || node.content,
            }}
          />
          {replyTo?.id === node.id ? (
            <div className="comment-reply-form">
              <CommentForm
                postSlug={postSlug}
                parentId={node.parent_id ?? node.id}
                replyToName={node.author_name}
                onCancel={() => setReplyTo(null)}
                onSubmitted={(message, info) => {
                  rememberCommentToken(info);
                  setReplyTo(null);
                  setNotice(message);
                  setLoading(true);
                  setRefreshKey((key) => key + 1);
                }}
              />
            </div>
          ) : null}
          {node.replies.length > 0 ? (
            <div className="comment-replies">
              {node.replies.map((reply) => renderComment(reply, depth + 1))}
            </div>
          ) : null}
        </div>
      </div>
    );
  }

  return (
    <section className="comments-section" id="comments" aria-label="评论">
      <h2 className="comments-title">
        评论{total > 0 ? <span className="comments-count">{total}</span> : null}
      </h2>
      {notice ? (
        <div className="comment-notice" role="status">
          {notice}
        </div>
      ) : null}
      {error ? (
        <div className="comment-notice comment-notice--error" role="alert">
          {error}
        </div>
      ) : null}
      {loading ? <div className="comments-empty">评论加载中…</div> : null}
      {!loading && comments.length === 0 && !error ? (
        <div className="comments-empty">还没有评论，来说两句吧。</div>
      ) : null}
      <div className="comments-list">{comments.map((item) => renderComment(item))}</div>
      {page < pages ? (
        <div className="comments-more">
          <button
            type="button"
            className="btn btn--secondary comments-more__btn"
            onClick={() => void loadMoreComments()}
            disabled={loadingMore}
          >
            {loadingMore ? "加载中…" : "加载更多评论"}
          </button>
        </div>
      ) : null}
      {commentsEnabled ? (
        <div className="comment-editor">
          <h3 className="comment-editor__title">发表评论</h3>
          <CommentForm
            postSlug={postSlug}
            onSubmitted={(message, info) => {
              rememberCommentToken(info);
              setNotice(message);
              setLoading(true);
              setRefreshKey((key) => key + 1);
            }}
          />
        </div>
      ) : (
        <div className="comment-notice">评论已关闭。</div>
      )}
    </section>
  );
}
