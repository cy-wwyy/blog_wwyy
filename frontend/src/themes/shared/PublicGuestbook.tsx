"use client";

import { useCallback, useEffect, useState } from "react";

import type { components } from "@/lib/api/schema";

import { CommentForm } from "./comment-form";
import { CommentItem } from "./comment-thread";

type GuestbookNode = components["schemas"]["GuestbookMessagePublic"];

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
    return (
      <CommentItem
        key={node.id}
        node={node}
        depth={depth}
        actions={
          commentsEnabled ? (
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
          ) : undefined
        }
        replyForm={
          replyTo?.id === node.id ? (
            <div className="comment-reply-form">
              <CommentForm
                endpoint="/api/v1/public/guestbook"
                parentId={node.parent_id ?? node.id}
                replyToName={node.author_name}
                contentLabel="留言内容"
                contentPlaceholder="写下你的留言…"
                contentRequiredMessage="请填写留言内容"
                submitLabel="发表留言"
                hint="留言经审核后显示"
                defaultSuccessMessage="留言已提交，审核通过后会显示在这里。"
                onCancel={() => setReplyTo(null)}
                onSubmitted={(message) => {
                  setReplyTo(null);
                  setNotice(message);
                  refresh();
                }}
              />
            </div>
          ) : undefined
        }
        replies={
          node.replies.length > 0
            ? node.replies.map((reply) => renderMessage(reply, depth + 1))
            : undefined
        }
      >
        <div className="comment-content">{node.content}</div>
      </CommentItem>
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
          <CommentForm
            endpoint="/api/v1/public/guestbook"
            contentLabel="留言内容"
            contentPlaceholder="写下你的留言…"
            contentRequiredMessage="请填写留言内容"
            submitLabel="发表留言"
            hint="留言经审核后显示"
            defaultSuccessMessage="留言已提交，审核通过后会显示在这里。"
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
