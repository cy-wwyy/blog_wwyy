"""Admin site settings and dashboard overview."""

from __future__ import annotations

from datetime import timedelta

from fastapi import APIRouter, HTTPException, status
from pydantic import ValidationError
from sqlalchemy import distinct, func
from sqlmodel import Session, col, select

from app import crud
from app.api.deps import CurrentUser, SessionDep
from app.core.time import shanghai_today
from app.models import (
    AdminSettingsPublic,
    Category,
    Comment,
    CommentStatus,
    DailyViewStat,
    Media,
    Memo,
    Notification,
    OverviewResponse,
    Page,
    Post,
    PostStatus,
    PostView,
    SettingsKeyUpdate,
    ShelfItem,
    Tag,
)

router = APIRouter(tags=["admin-settings"])


@router.get("/settings")
def get_settings(_current_user: CurrentUser, session: SessionDep) -> AdminSettingsPublic:
    return crud.get_admin_site_config(session)


@router.put("/settings/{key}")
def update_settings(
    key: str,
    payload: SettingsKeyUpdate,
    current_user: CurrentUser,
    session: SessionDep,
) -> AdminSettingsPublic:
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
            select(Post)
            .where(col(Post.deleted_at).is_(None))
            .order_by(col(Post.updated_at).desc())
            .limit(5)
        ).all()
    )
    unread_notifications = int(
        session.exec(
            select(func.count())
            .select_from(Notification)
            .where(col(Notification.is_read).is_(False))
        ).one()
    )
    today = shanghai_today()
    since_14 = today - timedelta(days=13)
    since_7 = today - timedelta(days=6)
    daily_rows = session.exec(
        select(
            col(PostView.viewed_on),
            func.count(),
            func.count(distinct(col(PostView.visitor_hash))),
        )
        .where(col(PostView.viewed_on) >= since_14)
        .group_by(col(PostView.viewed_on))
    ).all()
    daily_map = {
        day: (int(views), int(visitors)) for day, views, visitors in daily_rows
    }
    daily_views = [
        DailyViewStat(
            day=today - timedelta(days=offset),
            views=daily_map.get(today - timedelta(days=offset), (0, 0))[0],
            visitors=daily_map.get(today - timedelta(days=offset), (0, 0))[1],
        )
        for offset in range(13, -1, -1)
    ]
    visitors_7d = int(
        session.exec(
            select(func.count(distinct(col(PostView.visitor_hash)))).where(
                col(PostView.viewed_on) >= since_7
            )
        ).one()
    )
    return OverviewResponse(
        posts_total=_count(session, Post, col(Post.deleted_at).is_(None)),
        posts_published=_count(
            session,
            Post,
            col(Post.status) == PostStatus.PUBLISHED.value,
            col(Post.deleted_at).is_(None),
        ),
        posts_draft=_count(
            session,
            Post,
            col(Post.status) == PostStatus.DRAFT.value,
            col(Post.deleted_at).is_(None),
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
        total_views=total_views,
        views_today=daily_map.get(today, (0, 0))[0],
        visitors_today=daily_map.get(today, (0, 0))[1],
        views_7d=sum(
            daily_map.get(today - timedelta(days=offset), (0, 0))[0]
            for offset in range(7)
        ),
        visitors_7d=visitors_7d,
        daily_views=daily_views,
        unread_notifications=unread_notifications,
        recent_posts=crud.build_admin_post_items(session, recent_posts),
    )
