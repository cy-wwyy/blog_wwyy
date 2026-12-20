"use client";

import { useState } from "react";

import { ArticleEnhancer } from "./ArticleEnhancer";

export function PasswordGate({ slug }: { slug: string }) {
  const [password, setPassword] = useState("");
  const [html, setHtml] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (!password) {
      setError("请输入密码");
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      const response = await fetch(
        `/api/v1/public/posts/${encodeURIComponent(slug)}/unlock`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ password }),
        }
      );
      const data = (await response.json()) as {
        content_html?: string;
        detail?: string;
      };
      if (!response.ok || !data.content_html) {
        throw new Error(data.detail ?? "密码错误，请重试");
      }
      setHtml(data.content_html);
    } catch (unlockError) {
      setError((unlockError as Error).message || "密码错误，请重试");
    } finally {
      setSubmitting(false);
    }
  }

  if (html !== null) {
    return (
      <>
        <div
          className="article-content"
          dangerouslySetInnerHTML={{ __html: html }}
        />
        <ArticleEnhancer />
      </>
    );
  }

  return (
    <div className="password-gate">
      <div className="password-gate__icon" aria-hidden="true">
        <svg
          viewBox="0 0 24 24"
          width="22"
          height="22"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.75"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <rect x="4" y="11" width="16" height="10" rx="2" />
          <path d="M8 11V7a4 4 0 0 1 8 0v4" />
        </svg>
      </div>
      <h2 className="password-gate__title">这篇文章受密码保护</h2>
      <p className="password-gate__desc">请输入访问密码后继续阅读。</p>
      <form className="password-gate__form" onSubmit={handleSubmit}>
        <input
          className="password-gate__input"
          type="password"
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          placeholder="输入访问密码"
          aria-label="访问密码"
          autoFocus
        />
        <button
          type="submit"
          className="btn btn--primary password-gate__submit"
          disabled={submitting}
        >
          {submitting ? "验证中…" : "解锁阅读"}
        </button>
      </form>
      {error ? (
        <div className="password-gate__error" role="alert">
          {error}
        </div>
      ) : null}
    </div>
  );
}
