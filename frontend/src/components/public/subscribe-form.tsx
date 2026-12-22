"use client";

import { useState } from "react";

const STATUS_MESSAGES: Record<string, { title: string; text: string; tone: "ok" | "error" }> = {
  confirmed: {
    title: "订阅已确认",
    text: "之后有新文章发布时，我们会通过邮件通知你。",
    tone: "ok",
  },
  unsubscribed: {
    title: "已取消订阅",
    text: "你不会再收到新文章通知，随时可以重新订阅。",
    tone: "ok",
  },
  invalid: {
    title: "链接无效或已过期",
    text: "请重新输入邮箱获取新的确认邮件。",
    tone: "error",
  },
};

export function SubscribeForm({ status }: { status?: string }) {
  const [email, setEmail] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const statusInfo = status ? STATUS_MESSAGES[status] : undefined;

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    setMessage(null);
    const trimmed = email.trim();
    if (!trimmed || !trimmed.includes("@")) {
      setError("请输入有效的邮箱地址");
      return;
    }
    setSubmitting(true);
    try {
      const response = await fetch("/api/v1/public/subscribe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: trimmed }),
      });
      const data = (await response.json()) as {
        message?: string;
        detail?: unknown;
      };
      if (!response.ok) {
        const detail = data.detail;
        throw new Error(typeof detail === "string" ? detail : "订阅失败，请稍后重试");
      }
      setMessage(data.message ?? "确认邮件已发送，请查收邮箱完成订阅。");
      setEmail("");
    } catch (submitError) {
      setError((submitError as Error).message || "订阅失败，请稍后重试");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="subscribe-page">
      <div className="subscribe-header">
        <h1 className="subscribe-title">邮件订阅</h1>
        <p className="subscribe-desc">
          留下邮箱，有新文章发布时第一时间通知你。需要先点击确认邮件完成订阅。
        </p>
      </div>
      {statusInfo ? (
        <div
          className={`subscribe-banner subscribe-banner--${statusInfo.tone}`}
          role="status"
        >
          <strong>{statusInfo.title}</strong>
          <span>{statusInfo.text}</span>
        </div>
      ) : null}
      <form className="subscribe-form" onSubmit={handleSubmit}>
        <label htmlFor="subscribe-email" className="sr-only">
          邮箱地址
        </label>
        <input
          id="subscribe-email"
          className="subscribe-input"
          type="email"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          placeholder="你的邮箱地址"
          autoComplete="email"
          maxLength={255}
          required
        />
        <button
          type="submit"
          className="btn btn--primary subscribe-submit"
          disabled={submitting}
        >
          {submitting ? "提交中…" : "订阅"}
        </button>
      </form>
      {message ? (
        <div className="subscribe-banner subscribe-banner--ok" role="status">
          <span>{message}</span>
        </div>
      ) : null}
      {error ? (
        <div className="subscribe-banner subscribe-banner--error" role="alert">
          <span>{error}</span>
        </div>
      ) : null}
      <p className="subscribe-hint">
        我们只会用你的邮箱发送新文章通知，每封邮件都附带一键退订链接。
      </p>
    </div>
  );
}
