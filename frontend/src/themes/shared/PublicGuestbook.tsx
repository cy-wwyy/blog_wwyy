"use client";

import { useCallback, useEffect, useState } from "react";

import type { components } from "@/lib/api/schema";
import { formatDateTime, relativeTime } from "@/lib/format";

type GuestbookNode = components["schemas"]["GuestbookMessagePublic"];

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

function GuestbookForm({
  parentId,
  replyToName,
  onSubmitted,
  onCancel,
}: {
  parentId?: string | null;
  replyToName?: string;
  onSubmitted: (message: string) => void;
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
    if (!trimmedEmail || !trimmedEmail.includes("@"))
      return setError("请填写有效的邮箱地址");
    if (!trimmedContent) return setError("请填写留言内容");
    setSubmitting(true);
    try {
      const response = await fetch("/api/v1/public/guestbook", {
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
      const data = (await response.json()) as { message?: string; detail?: unknown };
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
      onSubmitted(data.message ?? "留言已提交，审核通过后会显示在这里。");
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
        placeholder="写下你的留言…"
        value={content}
        onChange={(event) => setContent(event.target.value)}
        maxLength={2000}
        aria-label="留言内容"
      />
      {error ? (
        <div className="comment-form__error" role="alert">
          {error}
        </div>
      ) : null}
      <div className="comment-form__actions">
        <span className="comment-form__hint">留言经审核后显示</span>
        <button type="submit" className="btn btn--primary comment-submit" disabled={submitting}>
          {submitting ? "提交中…" : "发表留言"}
        </button>
      </div>
    </form>
  );
}

export function PublicGuestbook({
  commentsEnabled = true,
}: {
  commentsEnabled?: boolean;
}) {
  const [messages, setMessages] = useState<GuestbookNode[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [replyTo, setReplyTo] = useState<{ id: string; name: string } | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/v1/public/guestbook")
      .then(async (response) => {
        if (!response.ok) throw new Error("failed");
        return (await response.json()) as { items: GuestbookNode[]; total: number };
      })
      .then((data) => {
        if (cancelled) return;
        setMessages(data.items);
        setTotal(data.total);
        setError(null);
      })
      .catch(() => {
        if (!cancelled) setError("留言加载失败，请稍后重试。");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [refreshKey]);

  const refresh = useCallback(() => {
    setLoading(true);
    setRefreshKey((key) => key + 1);
  }, []);

  function renderMessage(node: GuestbookNode, depth = 0) {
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
            {commentsEnabled ? (
              <span className="comment-actions">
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
              </span>
            ) : null}
          </div>
          <div className="comment-content">{node.content}</div>
          {replyTo?.id === node.id ? (
            <div className="comment-reply-form">
              <GuestbookForm
                parentId={node.parent_id ?? node.id}
                replyToName={node.author_name}
                onCancel={() => setReplyTo(null)}
                onSubmitted={(message) => {
                  setReplyTo(null);
                  setNotice(message);
                  refresh();
                }}
              />
            </div>
          ) : null}
          {node.replies.length > 0 ? (
            <div className="comment-replies">
              {node.replies.map((reply) => renderMessage(reply, depth + 1))}
            </div>
          ) : null}
        </div>
      </div>
    );
  }

  return (
    <section className="comments-section" id="guestbook" aria-label="留言板">
      <h2 className="comments-title">
        留言{total > 0 ? <span className="comments-count">{total}</span> : null}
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
      {loading ? <div className="comments-empty">留言加载中…</div> : null}
      {!loading && messages.length === 0 && !error ? (
        <div className="comments-empty">还没有留言，来打个招呼吧。</div>
      ) : null}
      <div className="comments-list">{messages.map((item) => renderMessage(item))}</div>
      {commentsEnabled ? (
        <div className="comment-editor">
          <h3 className="comment-editor__title">写下留言</h3>
          <GuestbookForm
            onSubmitted={(message) => {
              setNotice(message);
              refresh();
            }}
          />
        </div>
      ) : (
        <div className="comment-notice">留言板暂时关闭。</div>
      )}
    </section>
  );
}
