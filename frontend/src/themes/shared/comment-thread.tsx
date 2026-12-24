import type { ReactNode } from "react";

import { avatarColor } from "@/lib/avatar";
import { formatDateTime, relativeTime } from "@/lib/format";

export interface ThreadNode {
  id: string;
  author_name: string;
  author_website?: string | null;
  is_author: boolean;
  created_at: string;
}

export function CommentItem({
  node,
  depth = 0,
  actions,
  replyForm,
  replies,
  children,
}: {
  node: ThreadNode;
  depth?: number;
  actions?: ReactNode;
  replyForm?: ReactNode;
  replies?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className={`comment-item${depth > 0 ? " comment-item--reply" : ""}`}>
      <span
        className="comment-avatar"
        style={{ backgroundColor: avatarColor(node.author_name) }}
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
          {actions ? <span className="comment-actions">{actions}</span> : null}
        </div>
        {children}
        {replyForm}
        {replies ? <div className="comment-replies">{replies}</div> : null}
      </div>
    </div>
  );
}
