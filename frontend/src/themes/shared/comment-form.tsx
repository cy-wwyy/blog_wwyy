"use client";

import { useEffect, useState } from "react";

import { loadAuthorDraft, saveAuthorDraft } from "@/lib/comment-storage";

export const COMMENT_EMOJIS = [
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

export interface CommentSubmitInfo {
  id?: string | null;
  delete_token?: string | null;
}

export function CommentForm({
  endpoint,
  parentId,
  replyToName,
  onCancel,
  onSubmitted,
  contentLabel = "评论内容",
  contentPlaceholder = "写下你的评论…（支持 Markdown：**粗体**、*斜体*、`代码`、> 引用）",
  contentRequiredMessage = "请填写评论内容",
  submitLabel = "发表评论",
  hint = "评论经审核后显示 · 支持 Markdown 与表情",
  defaultSuccessMessage = "评论已提交，审核通过后会显示在这里。",
  withEmoji = false,
}: {
  endpoint: string;
  parentId?: string | null;
  replyToName?: string;
  onCancel?: () => void;
  onSubmitted: (message: string, info?: CommentSubmitInfo) => void;
  contentLabel?: string;
  contentPlaceholder?: string;
  contentRequiredMessage?: string;
  submitLabel?: string;
  hint?: string;
  defaultSuccessMessage?: string;
  withEmoji?: boolean;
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
    if (!trimmedContent) return setError(contentRequiredMessage);
    setSubmitting(true);
    try {
      const response = await fetch(endpoint, {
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
      onSubmitted(data.message ?? defaultSuccessMessage, {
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
        placeholder={contentPlaceholder}
        value={content}
        onChange={(event) => setContent(event.target.value)}
        maxLength={2000}
        aria-label={contentLabel}
      />
      {withEmoji ? (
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
      ) : null}
      {error ? (
        <div className="comment-form__error" role="alert">
          {error}
        </div>
      ) : null}
      <div className="comment-form__actions">
        <span className="comment-form__hint">{hint}</span>
        <button type="submit" className="btn btn--primary comment-submit" disabled={submitting}>
          {submitting ? "提交中…" : submitLabel}
        </button>
      </div>
    </form>
  );
}
