"""Admin site settings and dashboard overview."""

from __future__ import annotations

from fastapi import APIRouter, HTTPException, status
from pydantic import ValidationError
from sqlalchemy import func
from sqlmodel import Session, col, select

from app import crud
from app.api.deps import CurrentUser, SessionDep
from app.models import (
    Category,
    Comment,
    CommentStatus,
    FriendLink,
    Media,
    Memo,
    Notification,
    OverviewResponse,
    Page,
    Post,
    PostStatus,
    SettingsKeyUpdate,
    ShelfItem,
    SiteConfigPublic,
    Tag,
)

router = APIRouter(tags=["admin-settings"])


@router.get("/settings")
def get_settings(_current_user: CurrentUser, session: SessionDep) -> SiteConfigPublic:
    return crud.get_site_config(session)


@router.put("/settings/{key}")
def update_settings(
    key: str,
    payload: SettingsKeyUpdate,
    current_user: CurrentUser,
    session: SessionDep,
) -> SiteConfigPublic:
    if key not in crud.SETTING_MODELS:
        raise HTTPException(status_code=404, detail="未知的设置项")
    try:
        return crud.update_site_setting(
            session, key=key, value=payload.value, user_id=current_user.id
        )
    except ValidationError as exc:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail=[
                {"loc": list(error["loc"]), "msg": error["msg"], "type": error["type"]}
                for error in exc.errors()
            ],
        ) from exc


def _count(session: Session, model: type, *conditions) -> int:
    statement = select(func.count()).select_from(model)
    for condition in conditions:
        statement = statement.where(condition)
    return int(session.exec(statement).one())


@router.get("/overview")
def get_overview(_current_user: CurrentUser, session: SessionDep) -> OverviewResponse:
    total_views = int(
        session.exec(select(func.coalesce(func.sum(Post.views), 0))).one()
    )
    recent_posts = list(
        session.exec(
            select(Post).order_by(col(Post.updated_at).desc()).limit(5)
        ).all()
    )
    unread_notifications = int(
        session.exec(
            select(func.count())
            .select_from(Notification)
            .where(col(Notification.is_read).is_(False))
        ).one()
    )
    return OverviewResponse(
        posts_total=_count(session, Post),
        posts_published=_count(
            session, Post, col(Post.status) == PostStatus.PUBLISHED.value
        ),
        posts_draft=_count(
            session, Post, col(Post.status) == PostStatus.DRAFT.value
        ),
        categories=_count(session, Category),
        tags=_count(session, Tag),
        media=_count(session, Media),
        comments_pending=_count(
            session, Comment, col(Comment.status) == CommentStatus.PENDING.value
        ),
        comments_approved=_count(
            session, Comment, col(Comment.status) == CommentStatus.APPROVED.value
        ),
        pages=_count(session, Page),
        memos=_count(session, Memo),
        shelf_items=_count(session, ShelfItem),
        friend_links=_count(session, FriendLink),
        total_views=total_views,
        unread_notifications=unread_notifications,
        recent_posts=crud.build_admin_post_items(session, recent_posts),
    )
