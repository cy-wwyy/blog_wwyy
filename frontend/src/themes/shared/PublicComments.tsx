"use client";

import { useCallback, useEffect, useState } from "react";

import type { components } from "@/lib/api/schema";
import {
  loadCommentTokens,
  storeCommentTokens,
} from "@/lib/comment-storage";

import { CommentForm, type CommentSubmitInfo } from "./comment-form";
import { CommentItem } from "./comment-thread";

type CommentNode = components["schemas"]["CommentPublic"];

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

  function rememberCommentToken(info?: CommentSubmitInfo) {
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
    return (
      <CommentItem
        key={node.id}
        node={node}
        depth={depth}
        actions={
          <>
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
          </>
        }
        replyForm={
          replyTo?.id === node.id ? (
            <div className="comment-reply-form">
              <CommentForm
                endpoint={`/api/v1/public/posts/${postSlug}/comments`}
                parentId={node.parent_id ?? node.id}
                replyToName={node.author_name}
                withEmoji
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
          ) : undefined
        }
        replies={
          node.replies.length > 0
            ? node.replies.map((reply) => renderComment(reply, depth + 1))
            : undefined
        }
      >
        <div
          className="comment-content"
          dangerouslySetInnerHTML={{
            __html: node.content_html || node.content,
          }}
        />
      </CommentItem>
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
            endpoint={`/api/v1/public/posts/${postSlug}/comments`}
            withEmoji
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
