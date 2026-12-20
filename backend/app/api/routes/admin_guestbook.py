"""Admin guestbook moderation: list, approve/reject, reply as author, delete."""

from __future__ import annotations

import uuid
from typing import Annotated

from fastapi import APIRouter, HTTPException, Query, status
from sqlalchemy import delete as sa_delete
from sqlalchemy import func, or_
from sqlmodel import col, select

from app import crud
from app.api.deps import CurrentUser, SessionDep
from app.models import (
    CommentBatchRequest,
    CommentBatchResponse,
    CommentModerateRequest,
    CommentReplyRequest,
    CommentStatus,
    GuestbookAdminListResponse,
    GuestbookAdminRead,
    GuestbookMessage,
)

router = APIRouter(prefix="/guestbook", tags=["admin-guestbook"])


@router.get("")
def list_guestbook_admin(
    _current_user: CurrentUser,
    session: SessionDep,
    status_filter: Annotated[CommentStatus | None, Query(alias="status")] = None,
    q: Annotated[str | None, Query(max_length=100)] = None,
    page: Annotated[int, Query(ge=1)] = 1,
    page_size: int = Query(default=20, ge=1, le=100),
) -> GuestbookAdminListResponse:
    conditions = []
    if status_filter is not None:
        conditions.append(col(GuestbookMessage.status) == status_filter.value)
    if q and q.strip():
        escaped = q.strip().replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_")
        pattern = f"%{escaped}%"
        conditions.append(
            or_(
                col(GuestbookMessage.author_name).ilike(pattern, escape="\\"),
                col(GuestbookMessage.author_email).ilike(pattern, escape="\\"),
                col(GuestbookMessage.content).ilike(pattern, escape="\\"),
            )
        )
    statement = select(GuestbookMessage)
    count_statement = select(func.count()).select_from(GuestbookMessage)
    for condition in conditions:
        statement = statement.where(condition)
        count_statement = count_statement.where(condition)
    total = int(session.exec(count_statement).one())
    messages = list(
        session.exec(
            statement.order_by(
                col(GuestbookMessage.created_at).desc(),
                col(GuestbookMessage.id).desc(),
            )
            .offset((page - 1) * page_size)
            .limit(page_size)
        ).all()
    )
    pending_count = int(
        session.exec(
            select(func.count())
            .select_from(GuestbookMessage)
            .where(col(GuestbookMessage.status) == CommentStatus.PENDING.value)
        ).one()
    )
    approved_count = int(
        session.exec(
            select(func.count())
            .select_from(GuestbookMessage)
            .where(col(GuestbookMessage.status) == CommentStatus.APPROVED.value)
        ).one()
    )
    return GuestbookAdminListResponse(
        items=crud.build_admin_guestbook(session, messages),
        total=total,
        pending_count=pending_count,
        approved_count=approved_count,
    )


@router.post("/batch")
def batch_guestbook(
    payload: CommentBatchRequest, _current_user: CurrentUser, session: SessionDep
) -> CommentBatchResponse:
    unique_ids = list(dict.fromkeys(payload.ids))
    messages = list(
        session.exec(
            select(GuestbookMessage).where(col(GuestbookMessage.id).in_(unique_ids))
        ).all()
    )
    if payload.action == "delete":
        if messages:
            selected_ids = [message.id for message in messages]
            session.exec(
                sa_delete(GuestbookMessage).where(
                    col(GuestbookMessage.parent_id).in_(selected_ids)
                )
            )
            session.exec(
                sa_delete(GuestbookMessage).where(
                    col(GuestbookMessage.id).in_(selected_ids)
                )
            )
    else:
        next_status = (
            CommentStatus.APPROVED.value
            if payload.action == "approve"
            else CommentStatus.REJECTED.value
        )
        for message in messages:
            message.status = next_status
            session.add(message)
    session.commit()
    return CommentBatchResponse(updated=len(messages))


@router.patch("/{message_id}")
def moderate_guestbook_message(
    message_id: uuid.UUID,
    payload: CommentModerateRequest,
    _current_user: CurrentUser,
    session: SessionDep,
) -> GuestbookAdminRead:
    message = session.get(GuestbookMessage, message_id)
    if message is None:
        raise HTTPException(status_code=404, detail="留言不存在")
    message.status = payload.status.value
    session.add(message)
    session.commit()
    session.refresh(message)
    return crud.build_admin_guestbook(session, [message])[0]


@router.post("/{message_id}/reply", status_code=status.HTTP_201_CREATED)
def reply_to_guestbook_message(
    message_id: uuid.UUID,
    payload: CommentReplyRequest,
    current_user: CurrentUser,
    session: SessionDep,
) -> GuestbookAdminRead:
    parent = session.get(GuestbookMessage, message_id)
    if parent is None:
        raise HTTPException(status_code=404, detail="留言不存在")
    content = payload.content.strip()
    if not content:
        raise HTTPException(status_code=422, detail="回复内容不能为空")
    reply = GuestbookMessage(
        parent_id=parent.parent_id or parent.id,
        author_name=current_user.display_name,
        author_email=current_user.email,
        author_website=None,
        content=content,
        status=CommentStatus.APPROVED.value,
        is_author=True,
    )
    session.add(reply)
    session.commit()
    session.refresh(reply)
    return crud.build_admin_guestbook(session, [reply])[0]


@router.delete("/{message_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_guestbook_message(
    message_id: uuid.UUID, _current_user: CurrentUser, session: SessionDep
) -> None:
    message = session.get(GuestbookMessage, message_id)
    if message is None:
        raise HTTPException(status_code=404, detail="留言不存在")
    session.exec(
        sa_delete(GuestbookMessage).where(col(GuestbookMessage.parent_id) == message_id)
    )
    session.delete(message)
    session.commit()
