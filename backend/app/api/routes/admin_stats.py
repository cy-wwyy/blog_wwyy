"""Admin reading statistics: per-post trend, referrers and popular posts."""

from __future__ import annotations

import uuid
from datetime import timedelta
from typing import Annotated, Literal
from urllib.parse import urlsplit

from fastapi import APIRouter, HTTPException, Query
from sqlalchemy import func
from sqlmodel import col, select

from app import crud
from app.api.deps import CurrentUser, SessionDep
from app.core.time import shanghai_today
from app.models import (
    PopularPostsResponse,
    PopularPostStat,
    Post,
    PostStatsResponse,
    PostView,
    PostViewPoint,
    ReferrersResponse,
    ReferrerStat,
)

router = APIRouter(prefix="/stats", tags=["admin-stats"])


def _referrer_label(referrer: str | None) -> str:
    if not referrer:
        return "直接访问"
    parsed = urlsplit(referrer)
    host = parsed.netloc.lower()
    if host.startswith("www."):
        host = host[4:]
    return host or referrer


def _aggregate_referrers(
    rows: list[tuple[str | None, str]],
) -> list[ReferrerStat]:
    buckets: dict[str, tuple[int, set[str]]] = {}
    for referrer, visitor in rows:
        label = _referrer_label(referrer)
        views, visitors = buckets.get(label, (0, set()))
        views += 1
        visitors.add(visitor)
        buckets[label] = (views, visitors)
    stats = [
        ReferrerStat(referrer=label, views=views, visitors=len(visitors))
        for label, (views, visitors) in buckets.items()
    ]
    stats.sort(key=lambda item: (-item.views, -item.visitors, item.referrer))
    return stats


@router.get("/post/{post_id}")
def get_post_stats(
    post_id: uuid.UUID,
    _current_user: CurrentUser,
    session: SessionDep,
    days: Annotated[int, Query(ge=1, le=365)] = 30,
) -> PostStatsResponse:
    post = session.get(Post, post_id)
    if post is None:
        raise HTTPException(status_code=404, detail="文章不存在")
    today = shanghai_today()
    since = today - timedelta(days=days - 1)
    daily_rows = session.exec(
        select(
            col(PostView.viewed_on),
            func.count(),
            func.count(func.distinct(col(PostView.visitor_hash))),
        )
        .where(
            col(PostView.post_id) == post_id,
            col(PostView.viewed_on) >= since,
        )
        .group_by(col(PostView.viewed_on))
    ).all()
    daily_map = {day: (int(views), int(visitors)) for day, views, visitors in daily_rows}
    points = [
        PostViewPoint(
            day=today - timedelta(days=offset),
            views=daily_map.get(today - timedelta(days=offset), (0, 0))[0],
            visitors=daily_map.get(today - timedelta(days=offset), (0, 0))[1],
        )
        for offset in range(days - 1, -1, -1)
    ]
    referrer_rows = list(
        session.exec(
            select(col(PostView.referrer), col(PostView.visitor_hash)).where(
                col(PostView.post_id) == post_id,
                col(PostView.viewed_on) >= since,
            )
        ).all()
    )
    referrers = _aggregate_referrers(referrer_rows)[:10]
    return PostStatsResponse(
        post_id=post.id,
        title=post.title,
        slug=post.slug,
        total_views=post.views,
        like_count=crud.post_like_count(session, post.id),
        days=days,
        points=points,
        referrers=referrers,
    )


@router.get("/popular")
def get_popular_posts(
    _current_user: CurrentUser,
    session: SessionDep,
    period: Literal["7", "30", "all"] = "30",
    limit: Annotated[int, Query(ge=1, le=20)] = 5,
) -> PopularPostsResponse:
    today = shanghai_today()
    if period == "all":
        posts = list(
            session.exec(
                select(Post)
                .where(
                    col(Post.deleted_at).is_(None),
                    col(Post.status) == "published",
                )
                .order_by(col(Post.views).desc(), col(Post.published_at).desc())
                .limit(limit)
            ).all()
        )
        items = [
            PopularPostStat(
                id=post.id,
                title=post.title,
                slug=post.slug,
                views=post.views,
                total_views=post.views,
            )
            for post in posts
            if post.views > 0
        ]
        return PopularPostsResponse(period=period, items=items)
    window = int(period)
    since = today - timedelta(days=window - 1)
    rows = session.exec(
        select(col(PostView.post_id), func.count())
        .where(col(PostView.viewed_on) >= since)
        .group_by(col(PostView.post_id))
        .order_by(func.count().desc(), col(PostView.post_id).asc())
        .limit(limit)
    ).all()
    post_ids = [post_id for post_id, _ in rows]
    posts_by_id = {
        post.id: post
        for post in session.exec(
            select(Post).where(
                col(Post.id).in_(post_ids),
                col(Post.deleted_at).is_(None),
            )
        ).all()
    }
    items = [
        PopularPostStat(
            id=post.id,
            title=post.title,
            slug=post.slug,
            views=int(count),
            total_views=post.views,
        )
        for post_id, count in rows
        if (post := posts_by_id.get(post_id)) is not None
    ]
    return PopularPostsResponse(period=period, items=items)


@router.get("/referrers")
def get_referrers(
    _current_user: CurrentUser,
    session: SessionDep,
    days: Annotated[int, Query(ge=1, le=365)] = 30,
    limit: Annotated[int, Query(ge=1, le=50)] = 10,
) -> ReferrersResponse:
    since = shanghai_today() - timedelta(days=days - 1)
    rows = list(
        session.exec(
            select(col(PostView.referrer), col(PostView.visitor_hash)).where(
                col(PostView.viewed_on) >= since
            )
        ).all()
    )
    return ReferrersResponse(days=days, items=_aggregate_referrers(rows)[:limit])
