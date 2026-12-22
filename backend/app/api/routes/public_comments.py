"""Public comment endpoints: list approved comments, submit for moderation, like."""

from __future__ import annotations

import re
import uuid
from datetime import UTC, datetime
from typing import Annotated
from urllib.parse import urlsplit

from fastapi import APIRouter, HTTPException, Query, Request, status
from sqlalchemy import func, or_
from sqlmodel import col, delete, select

from app import crud
from app.api.deps import OptionalUser, SessionDep
from app.api.request_utils import visitor_hash
from app.api.routes.public import _ensure_can_view, _find_published_post
from app.core.config import settings
from app.core.markdown import make_excerpt
from app.core.notify import notify_new_message
from app.core.security import comment_delete_token, verify_comment_delete_token
from app.models import (
    Comment,
    CommentCreate,
    CommentLike,
    CommentListResponse,
    CommentStatus,
    CommentSubmitResponse,
    LikeResponse,
    NotificationType,
    Post,
    PostStatus,
    PostVisibility,
)

router = APIRouter(prefix="/public", tags=["public-comments"])

RATE_LIMIT_SECONDS = 20


def _validate_email(email: str) -> str:
    email = email.strip()
    local, _, domain = email.partition("@")
    if not local or "." not in domain or " " in email:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="请输入有效的邮箱地址",
        )
    return email


def _validate_website(website: str | None) -> str | None:
    if website is None:
        return None
    website = website.strip()
    if not website:
        return None
    if not website.startswith(("http://", "https://")):
        website = f"https://{website}"
    parsed = urlsplit(website)
    if parsed.scheme not in {"http", "https"} or not parsed.netloc:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="网站地址格式不正确",
        )
    if len(website) > 500:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="网站地址过长",
        )
    return website


@router.get("/posts/{slug}/comments")
def list_comments(
    slug: str,
    request: Request,
    session: SessionDep,
    current_user: OptionalUser,
    page: Annotated[int, Query(ge=1)] = 1,
    page_size: Annotated[int, Query(ge=1, le=100)] = 20,
) -> CommentListResponse:
    post = _find_published_post(session, slug)
    _ensure_can_view(post, current_user)
    approved = (
        col(Comment.post_id) == post.id,
        col(Comment.status) == CommentStatus.APPROVED.value,
    )
    total = int(
        session.exec(
            select(func.count()).select_from(Comment).where(*approved)
        ).one()
    )
    root_total = int(
        session.exec(
            select(func.count())
            .select_from(Comment)
            .where(*approved, col(Comment.parent_id).is_(None))
        ).one()
    )
    root_ids = list(
        session.exec(
            select(Comment.id)
            .where(*approved, col(Comment.parent_id).is_(None))
            .order_by(col(Comment.created_at).desc(), col(Comment.id).desc())
            .offset((page - 1) * page_size)
            .limit(page_size)
        ).all()
    )
    comments: list[Comment] = []
    if root_ids:
        comments = list(
            session.exec(
                select(Comment)
                .where(
                    *approved,
                    or_(
                        col(Comment.id).in_(root_ids),
                        col(Comment.parent_id).in_(root_ids),
                    ),
                )
                .order_by(col(Comment.created_at).desc())
            ).all()
        )
    tree = crud.build_comment_tree(
        session, comments, visitor_hash=visitor_hash(request)
    )
    pages = max(1, -(-root_total // page_size))
    return CommentListResponse(
        items=tree,
        total=total,
        page=page,
        page_size=page_size,
        pages=pages,
    )


@router.post("/posts/{slug}/comments")
def create_comment(
    slug: str,
    payload: CommentCreate,
    request: Request,
    session: SessionDep,
    current_user: OptionalUser,
) -> CommentSubmitResponse:
    post = _find_published_post(session, slug)
    _ensure_can_view(post, current_user)
    if post.visibility == PostVisibility.PRIVATE.value:
        raise HTTPException(status_code=404, detail="Post not found")
    site_config = crud.get_site_config(session).site
    if not site_config.comments_enabled:
        raise HTTPException(status_code=403, detail="评论已关闭")
    if payload.honeypot.strip():
        raise HTTPException(status_code=400, detail="提交失败，请重试")

    author_name = payload.author_name.strip()
    content = payload.content.strip()
    if not author_name or not content:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail="请填写昵称和评论内容"
        )
    author_email = _validate_email(payload.author_email)
    website = _validate_website(payload.author_website)
    scan_text = f"{author_name}\n{content}\n{website or ''}".lower()
    for keyword in site_config.comment_blocked_keywords:
        cleaned_keyword = keyword.strip().lower()
        if cleaned_keyword and cleaned_keyword in scan_text:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                detail="评论包含不允许的内容",
            )
    max_links = site_config.comment_max_links
    if max_links >= 0:
        link_count = len(re.findall(r"https?://|www\.", content, flags=re.IGNORECASE))
        if link_count > max_links:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                detail=f"评论中的链接不能超过 {max_links} 个",
            )
    visitor = visitor_hash(request)

    rate_limit = site_config.comment_rate_limit_seconds
    if rate_limit > 0:
        recent = session.exec(
            select(Comment)
            .where(col(Comment.visitor_hash) == visitor)
            .order_by(col(Comment.created_at).desc())
            .limit(1)
        ).first()
        if recent is not None:
            created_at = recent.created_at
            if created_at.tzinfo is None:
                created_at = created_at.replace(tzinfo=UTC)
            elapsed = (datetime.now(UTC) - created_at).total_seconds()
            if elapsed < rate_limit:
                raise HTTPException(
                    status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                    detail="评论太频繁了，请稍等片刻",
                )

    parent: Comment | None = None
    parent_id = payload.parent_id
    if parent_id is not None:
        parent = session.get(Comment, parent_id)
        if (
            parent is None
            or parent.post_id != post.id
            or parent.status != CommentStatus.APPROVED.value
        ):
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND, detail="回复的评论不存在"
            )
        # Keep replies one level deep: reply to a reply attaches to its root comment.
        if parent.parent_id is not None:
            parent_id = parent.parent_id

    comment = Comment(
        post_id=post.id,
        parent_id=parent_id,
        author_name=author_name[:50],
        author_email=author_email,
        author_website=website,
        content=content,
        status=CommentStatus.PENDING.value,
        is_author=False,
        visitor_hash=visitor,
    )
    session.add(comment)
    session.commit()
    session.refresh(comment)

    notification_title = "新回复" if parent_id else "新评论"
    summary = make_excerpt(content, 80)
    crud.create_notification(
        session,
        type=(
            NotificationType.REPLY.value if parent_id else NotificationType.COMMENT.value
        ),
        title=notification_title,
        content=(
            f"{comment.author_name} 在《{post.title}》下"
            f"{'回复了评论' if parent_id else '发表了评论'}：{summary}"
        ),
        link="/admin/comments",
        details={
            "post_id": str(post.id),
            "post_slug": post.slug,
            "comment_id": str(comment.id),
            "parent_id": str(parent_id) if parent_id else None,
            "author_name": comment.author_name,
        },
    )
    notify_new_message(
        crud.get_admin_site_config(session).notifications,
        event="comment.created",
        title=notification_title,
        content=(
            f"{comment.author_name} 在《{post.title}》下"
            f"{'回复了评论' if parent_id else '发表了评论'}：{content}"
        ),
        author=comment.author_name,
        url=f"{settings.SITE_BASE_URL.rstrip('/')}/post/{post.slug}",
    )
    return CommentSubmitResponse(
        status=comment.status,
        message="评论已提交，审核通过后会显示在这里。",
        id=comment.id,
        delete_token=comment_delete_token(comment.id),
    )


@router.delete("/comments/{comment_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_own_comment(
    comment_id: uuid.UUID, token: str, session: SessionDep
) -> None:
    if not verify_comment_delete_token(comment_id, token):
        raise HTTPException(status_code=404, detail="Comment not found")
    comment = session.get(Comment, comment_id)
    if comment is None:
        raise HTTPException(status_code=404, detail="Comment not found")
    session.exec(delete(Comment).where(col(Comment.parent_id) == comment_id))
    session.delete(comment)
    session.commit()


@router.post("/comments/{comment_id}/like")
def toggle_comment_like(
    comment_id: uuid.UUID,
    request: Request,
    session: SessionDep,
    current_user: OptionalUser,
) -> LikeResponse:
    comment = session.get(Comment, comment_id)
    if comment is None or comment.status != CommentStatus.APPROVED.value:
        raise HTTPException(status_code=404, detail="Comment not found")
    post = session.get(Post, comment.post_id)
    if (
        post is None
        or post.status != PostStatus.PUBLISHED.value
        or post.deleted_at is not None
        or post.visibility == PostVisibility.PRIVATE.value
    ):
        raise HTTPException(status_code=404, detail="Comment not found")
    _ensure_can_view(post, current_user)
    visitor = visitor_hash(request)
    existing = session.exec(
        select(CommentLike).where(
            CommentLike.comment_id == comment_id, CommentLike.visitor_hash == visitor
        )
    ).first()
    if existing is not None:
        session.delete(existing)
        session.commit()
        liked = False
    else:
        session.add(CommentLike(comment_id=comment_id, visitor_hash=visitor))
        session.commit()
        liked = True
    like_count = len(
        session.exec(
            select(CommentLike).where(col(CommentLike.comment_id) == comment_id)
        ).all()
    )
    return LikeResponse(liked=liked, like_count=like_count)
