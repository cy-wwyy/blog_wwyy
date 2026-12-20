"""Admin comment moderation: list, approve/reject, reply as author, delete."""

from __future__ import annotations

import uuid
from typing import Annotated

from fastapi import APIRouter, HTTPException, Query, status
from sqlalchemy import delete as sa_delete
from sqlalchemy import func
from sqlmodel import col, select

from app import crud
from app.api.deps import CurrentUser, SessionDep
from app.models import (
    Comment,
    CommentAdminListResponse,
    CommentAdminRead,
    CommentModerateRequest,
    CommentReplyRequest,
    CommentStatus,
)

router = APIRouter(prefix="/comments", tags=["admin-comments"])


@router.get("")
def list_comments(
    _current_user: CurrentUser,
    session: SessionDep,
    status_filter: Annotated[CommentStatus | None, Query(alias="status")] = None,
    post_id: uuid.UUID | None = None,
    page: Annotated[int, Query(ge=1)] = 1,
    page_size: int = Query(default=20, ge=1, le=100),
) -> CommentAdminListResponse:
    conditions = []
    if status_filter is not None:
        conditions.append(col(Comment.status) == status_filter.value)
    if post_id is not None:
        conditions.append(col(Comment.post_id) == post_id)
    statement = select(Comment)
    count_statement = select(func.count()).select_from(Comment)
    for condition in conditions:
        statement = statement.where(condition)
        count_statement = count_statement.where(condition)
    total = int(session.exec(count_statement).one())
    comments = list(
        session.exec(
            statement.order_by(col(Comment.created_at).desc(), col(Comment.id).desc())
            .offset((page - 1) * page_size)
            .limit(page_size)
        ).all()
    )
    pending_count = int(
        session.exec(
            select(func.count())
            .select_from(Comment)
            .where(col(Comment.status) == CommentStatus.PENDING.value)
        ).one()
    )
    approved_count = int(
        session.exec(
            select(func.count())
            .select_from(Comment)
            .where(col(Comment.status) == CommentStatus.APPROVED.value)
        ).one()
    )
    return CommentAdminListResponse(
        items=crud.build_admin_comments(session, comments),
        total=total,
        pending_count=pending_count,
        approved_count=approved_count,
    )


@router.patch("/{comment_id}")
def moderate_comment(
    comment_id: uuid.UUID,
    payload: CommentModerateRequest,
    _current_user: CurrentUser,
    session: SessionDep,
) -> CommentAdminRead:
    comment = session.get(Comment, comment_id)
    if comment is None:
        raise HTTPException(status_code=404, detail="评论不存在")
    comment.status = payload.status.value
    session.add(comment)
    session.commit()
    session.refresh(comment)
    return crud.build_admin_comments(session, [comment])[0]


@router.post("/{comment_id}/reply", status_code=status.HTTP_201_CREATED)
def reply_to_comment(
    comment_id: uuid.UUID,
    payload: CommentReplyRequest,
    current_user: CurrentUser,
    session: SessionDep,
) -> CommentAdminRead:
    parent = session.get(Comment, comment_id)
    if parent is None:
        raise HTTPException(status_code=404, detail="评论不存在")
    content = payload.content.strip()
    if not content:
        raise HTTPException(status_code=422, detail="回复内容不能为空")
    reply = Comment(
        post_id=parent.post_id,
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
    return crud.build_admin_comments(session, [reply])[0]


@router.delete("/{comment_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_comment(
    comment_id: uuid.UUID, _current_user: CurrentUser, session: SessionDep
) -> None:
    comment = session.get(Comment, comment_id)
    if comment is None:
        raise HTTPException(status_code=404, detail="评论不存在")
    session.exec(sa_delete(Comment).where(col(Comment.parent_id) == comment_id))
    session.delete(comment)
    session.commit()
