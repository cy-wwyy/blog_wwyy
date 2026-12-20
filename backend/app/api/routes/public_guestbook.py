"""Public guestbook endpoints: list approved messages and submit for moderation."""

from __future__ import annotations

from datetime import UTC, datetime

from fastapi import APIRouter, HTTPException, Request, status
from sqlmodel import col, select

from app import crud
from app.api.deps import OptionalUser, SessionDep
from app.api.request_utils import visitor_hash
from app.api.routes.public_comments import _validate_email, _validate_website
from app.core.config import settings
from app.core.markdown import make_excerpt
from app.core.notify import notify_new_message
from app.models import (
    CommentStatus,
    GuestbookCreate,
    GuestbookListResponse,
    GuestbookMessage,
    GuestbookSubmitResponse,
    NotificationType,
)

router = APIRouter(prefix="/public", tags=["public-guestbook"])

RATE_LIMIT_SECONDS = 20


@router.get("/guestbook")
def list_guestbook(session: SessionDep) -> GuestbookListResponse:
    messages = list(
        session.exec(
            select(GuestbookMessage)
            .where(col(GuestbookMessage.status) == CommentStatus.APPROVED.value)
            .order_by(col(GuestbookMessage.created_at).desc())
        ).all()
    )
    return GuestbookListResponse(
        items=crud.build_guestbook_tree(messages), total=len(messages)
    )


@router.post("/guestbook")
def create_guestbook_message(
    payload: GuestbookCreate,
    request: Request,
    session: SessionDep,
    _current_user: OptionalUser,
) -> GuestbookSubmitResponse:
    if payload.honeypot.strip():
        raise HTTPException(status_code=400, detail="提交失败，请重试")
    site = crud.get_site_config(session).site
    if not site.comments_enabled:
        raise HTTPException(status_code=403, detail="留言已关闭")

    author_name = payload.author_name.strip()
    content = payload.content.strip()
    if not author_name or not content:
        raise HTTPException(status_code=422, detail="请填写昵称和留言内容")
    author_email = _validate_email(payload.author_email)
    website = _validate_website(payload.author_website)
    visitor = visitor_hash(request)

    recent = session.exec(
        select(GuestbookMessage)
        .where(col(GuestbookMessage.visitor_hash) == visitor)
        .order_by(col(GuestbookMessage.created_at).desc())
        .limit(1)
    ).first()
    if recent is not None:
        created_at = recent.created_at
        if created_at.tzinfo is None:
            created_at = created_at.replace(tzinfo=UTC)
        if (datetime.now(UTC) - created_at).total_seconds() < RATE_LIMIT_SECONDS:
            raise HTTPException(
                status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                detail="留言太频繁了，请稍等片刻",
            )

    parent: GuestbookMessage | None = None
    parent_id = payload.parent_id
    if parent_id is not None:
        parent = session.get(GuestbookMessage, parent_id)
        if parent is None or parent.status != CommentStatus.APPROVED.value:
            raise HTTPException(status_code=404, detail="回复的留言不存在")
        if parent.parent_id is not None:
            parent_id = parent.parent_id

    message = GuestbookMessage(
        parent_id=parent_id,
        author_name=author_name[:50],
        author_email=author_email,
        author_website=website,
        content=content,
        status=CommentStatus.PENDING.value,
        is_author=False,
        visitor_hash=visitor,
    )
    session.add(message)
    session.commit()
    session.refresh(message)

    notification_title = "新回复" if parent_id else "新留言"
    crud.create_notification(
        session,
        type=(
            NotificationType.REPLY.value if parent_id else NotificationType.COMMENT.value
        ),
        title=notification_title,
        content=(
            f"{message.author_name} 在留言板"
            f"{'回复了留言' if parent_id else '留下了留言'}：{make_excerpt(content, 80)}"
        ),
        link="/admin/guestbook",
        details={
            "guestbook_id": str(message.id),
            "parent_id": str(parent_id) if parent_id else None,
            "author_name": message.author_name,
        },
    )
    notify_new_message(
        crud.get_admin_site_config(session).notifications,
        event="guestbook.created",
        title=notification_title,
        content=(
            f"{message.author_name} 在留言板"
            f"{'回复了留言' if parent_id else '留下了留言'}：{content}"
        ),
        author=message.author_name,
        url=f"{settings.SITE_BASE_URL.rstrip('/')}/guestbook",
    )
    return GuestbookSubmitResponse(
        status=message.status, message="留言已提交，审核通过后会显示在这里。"
    )
