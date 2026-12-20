"""Admin CRUD for posts and Markdown preview."""

from __future__ import annotations

import uuid
from datetime import UTC, datetime
from typing import Annotated, Literal

from fastapi import APIRouter, HTTPException, Query, status
from sqlalchemy import func, or_
from sqlmodel import col, delete, select

from app import crud
from app.api.deps import CurrentUser, SessionDep
from app.core.markdown import render_markdown
from app.core.security import hash_password
from app.core.slugs import normalize_slug, slug_exists, unique_slug
from app.models import (
    Category,
    Media,
    Post,
    PostAdminDetail,
    PostAdminListResponse,
    PostBatchRequest,
    PostBatchResponse,
    PostCreate,
    PostPreviewRequest,
    PostPreviewResponse,
    PostRevision,
    PostRevisionListResponse,
    PostRevisionPublic,
    PostStatus,
    PostTag,
    PostUpdate,
    PostVisibility,
    Series,
    Tag,
    utc_now,
)

MAX_REVISIONS_PER_POST = 20

router = APIRouter(prefix="/posts", tags=["admin-posts"])


def _normalize_dt(value: datetime | None) -> datetime | None:
    if value is None:
        return None
    if value.tzinfo is None:
        return value.replace(tzinfo=UTC)
    return value.astimezone(UTC)


def _validate_category(session: SessionDep, category_id: uuid.UUID | None) -> None:
    if category_id is not None and session.get(Category, category_id) is None:
        raise HTTPException(status_code=404, detail="分类不存在")


def _validate_cover(session: SessionDep, media_id: uuid.UUID | None) -> None:
    if media_id is not None and session.get(Media, media_id) is None:
        raise HTTPException(status_code=404, detail="封面图片不存在")


def _validate_series(session: SessionDep, series_id: uuid.UUID | None) -> None:
    if series_id is not None and session.get(Series, series_id) is None:
        raise HTTPException(status_code=404, detail="系列不存在")


def _prune_revisions(session: SessionDep, post_id: uuid.UUID) -> None:
    stale = session.exec(
        select(PostRevision)
        .where(col(PostRevision.post_id) == post_id)
        .order_by(col(PostRevision.created_at).desc(), col(PostRevision.id).desc())
        .offset(MAX_REVISIONS_PER_POST)
    ).all()
    if not stale:
        return
    for revision in stale:
        session.delete(revision)
    session.commit()


def _to_revision_public(revision: PostRevision) -> PostRevisionPublic:
    return PostRevisionPublic(
        id=revision.id,
        post_id=revision.post_id,
        title=revision.title,
        summary=revision.summary,
        content=revision.content,
        created_at=revision.created_at,
    )


def _validate_tags(session: SessionDep, tag_ids: list[uuid.UUID]) -> list[uuid.UUID]:
    unique_ids = list(dict.fromkeys(tag_ids))
    if unique_ids:
        found = session.exec(select(Tag.id).where(col(Tag.id).in_(unique_ids))).all()
        missing = set(unique_ids) - set(found)
        if missing:
            raise HTTPException(status_code=422, detail="包含不存在的标签")
    return unique_ids


def _set_tags(session: SessionDep, post_id: uuid.UUID, tag_ids: list[uuid.UUID]) -> None:
    session.exec(delete(PostTag).where(col(PostTag.post_id) == post_id))
    for tag_id in tag_ids:
        session.add(PostTag(post_id=post_id, tag_id=tag_id))


def _resolve_post_slug(
    session: SessionDep,
    *,
    provided: str | None,
    title: str,
    exclude_id: uuid.UUID | None = None,
) -> str:
    if provided is None or not provided.strip():
        return unique_slug(
            session, Post, title, fallback_prefix="post", exclude_id=exclude_id
        )
    slug = normalize_slug(provided)
    if not slug or len(slug) > 200:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Slug 只能包含小写字母、数字和连字符",
        )
    if slug_exists(session, Post, slug, exclude_id=exclude_id):
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Slug 已被使用")
    return slug


@router.get("")
def list_posts(
    _current_user: CurrentUser,
    session: SessionDep,
    page: Annotated[int, Query(ge=1)] = 1,
    page_size: Annotated[int, Query(ge=1, le=50)] = 10,
    status_filter: Annotated[PostStatus | None, Query(alias="status")] = None,
    visibility: PostVisibility | None = None,
    category_id: uuid.UUID | None = None,
    tag_id: uuid.UUID | None = None,
    q: Annotated[str | None, Query(max_length=100)] = None,
    pinned: bool | None = None,
    sort: Annotated[
        Literal["updated", "published", "created", "views"], Query()
    ] = "updated",
) -> PostAdminListResponse:
    conditions = []
    if status_filter is not None:
        conditions.append(col(Post.status) == status_filter.value)
    if visibility is not None:
        conditions.append(col(Post.visibility) == visibility.value)
    if category_id is not None:
        conditions.append(col(Post.category_id) == category_id)
    if tag_id is not None:
        conditions.append(
            col(Post.id).in_(select(PostTag.post_id).where(PostTag.tag_id == tag_id))
        )
    if pinned is not None:
        conditions.append(col(Post.is_pinned).is_(pinned))
    if q and q.strip():
        escaped = q.strip().replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_")
        pattern = f"%{escaped}%"
        conditions.append(
            or_(
                col(Post.title).ilike(pattern, escape="\\"),
                col(Post.summary).ilike(pattern, escape="\\"),
            )
        )
    statement = select(Post)
    count_statement = select(func.count()).select_from(Post)
    for condition in conditions:
        statement = statement.where(condition)
        count_statement = count_statement.where(condition)
    total = int(session.exec(count_statement).one())
    order_by = {
        "updated": (col(Post.updated_at).desc(), col(Post.id).desc()),
        "published": (col(Post.published_at).desc().nulls_last(), col(Post.id).desc()),
        "created": (col(Post.created_at).desc(), col(Post.id).desc()),
        "views": (col(Post.views).desc(), col(Post.id).desc()),
    }[sort]
    posts = list(
        session.exec(
            statement.order_by(*order_by)
            .offset((page - 1) * page_size)
            .limit(page_size)
        ).all()
    )
    pages = max(1, -(-total // page_size))
    return PostAdminListResponse(
        items=crud.build_admin_post_items(session, posts),
        total=total,
        page=page,
        page_size=page_size,
        pages=pages,
    )


@router.post("/preview")
def preview_post(
    payload: PostPreviewRequest, _current_user: CurrentUser
) -> PostPreviewResponse:
    return PostPreviewResponse(html=render_markdown(payload.content))


@router.post("/batch")
def batch_posts(
    payload: PostBatchRequest, _current_user: CurrentUser, session: SessionDep
) -> PostBatchResponse:
    unique_ids = list(dict.fromkeys(payload.ids))
    posts = list(session.exec(select(Post).where(col(Post.id).in_(unique_ids))).all())
    now = utc_now()
    if payload.action == "delete":
        for post in posts:
            session.delete(post)
    elif payload.action == "publish":
        for post in posts:
            post.status = PostStatus.PUBLISHED.value
            if post.published_at is None:
                post.published_at = now
            session.add(post)
    else:
        for post in posts:
            post.status = PostStatus.DRAFT.value
            session.add(post)
    session.commit()
    return PostBatchResponse(updated=len(posts))


@router.post("", status_code=status.HTTP_201_CREATED)
def create_post(
    payload: PostCreate, current_user: CurrentUser, session: SessionDep
) -> PostAdminDetail:
    title = payload.title.strip()
    if not title:
        raise HTTPException(status_code=422, detail="标题不能为空")
    _validate_category(session, payload.category_id)
    _validate_series(session, payload.series_id)
    _validate_cover(session, payload.cover_media_id)
    tag_ids = _validate_tags(session, payload.tag_ids)
    slug = _resolve_post_slug(session, provided=payload.slug, title=title)
    published_at = _normalize_dt(payload.published_at)
    if payload.status == PostStatus.PUBLISHED and published_at is None:
        published_at = utc_now()
    password_hash = (
        hash_password(payload.password)
        if payload.password and payload.password.strip()
        else None
    )
    post = Post(
        author_id=current_user.id,
        category_id=payload.category_id,
        series_id=payload.series_id,
        series_order=payload.series_order,
        cover_media_id=payload.cover_media_id,
        title=title,
        slug=slug,
        summary=(payload.summary.strip() or None) if payload.summary else payload.summary,
        content=payload.content,
        password_hash=password_hash,
        status=payload.status.value,
        visibility=payload.visibility.value,
        is_pinned=payload.is_pinned,
        published_at=published_at,
    )
    session.add(post)
    session.commit()
    session.refresh(post)
    _set_tags(session, post.id, tag_ids)
    session.commit()
    return crud.build_admin_post_detail(session, post)


@router.get("/{post_id}")
def get_post(
    post_id: uuid.UUID, _current_user: CurrentUser, session: SessionDep
) -> PostAdminDetail:
    post = session.get(Post, post_id)
    if post is None:
        raise HTTPException(status_code=404, detail="文章不存在")
    return crud.build_admin_post_detail(session, post)


@router.patch("/{post_id}")
def update_post(
    post_id: uuid.UUID,
    payload: PostUpdate,
    _current_user: CurrentUser,
    session: SessionDep,
) -> PostAdminDetail:
    post = session.get(Post, post_id)
    if post is None:
        raise HTTPException(status_code=404, detail="文章不存在")
    fields = payload.model_fields_set
    old_title, old_summary, old_content = post.title, post.summary, post.content
    old_status = post.status
    if "title" in fields and payload.title is not None:
        title = payload.title.strip()
        if not title:
            raise HTTPException(status_code=422, detail="标题不能为空")
        post.title = title
    if "slug" in fields and payload.slug is not None:
        post.slug = _resolve_post_slug(
            session, provided=payload.slug, title=post.title, exclude_id=post_id
        )
    if "summary" in fields:
        summary = payload.summary
        if summary is not None:
            summary = summary.strip() or None
        post.summary = summary
    if "content" in fields and payload.content is not None:
        post.content = payload.content
    if "visibility" in fields and payload.visibility is not None:
        post.visibility = payload.visibility.value
    if "is_pinned" in fields and payload.is_pinned is not None:
        post.is_pinned = payload.is_pinned
    if "category_id" in fields:
        _validate_category(session, payload.category_id)
        post.category_id = payload.category_id
    if "series_id" in fields:
        _validate_series(session, payload.series_id)
        post.series_id = payload.series_id
    if "series_order" in fields and payload.series_order is not None:
        post.series_order = payload.series_order
    if "cover_media_id" in fields:
        _validate_cover(session, payload.cover_media_id)
        post.cover_media_id = payload.cover_media_id
    if "published_at" in fields:
        post.published_at = _normalize_dt(payload.published_at)
    if "status" in fields and payload.status is not None:
        post.status = payload.status.value
    if "password" in fields:
        password = payload.password
        post.password_hash = (
            hash_password(password)
            if password and password.strip()
            else None
        )
    if post.status == PostStatus.PUBLISHED.value and post.published_at is None:
        post.published_at = utc_now()
    session.add(post)
    if "tag_ids" in fields and payload.tag_ids is not None:
        tag_ids = _validate_tags(session, payload.tag_ids)
        _set_tags(session, post.id, tag_ids)
    should_snapshot = (
        old_status == PostStatus.PUBLISHED.value
        or post.status == PostStatus.PUBLISHED.value
    ) and (post.title, post.summary, post.content) != (
        old_title,
        old_summary,
        old_content,
    )
    if should_snapshot:
        session.add(
            PostRevision(
                post_id=post.id,
                title=old_title,
                summary=old_summary,
                content=old_content,
            )
        )
    session.commit()
    session.refresh(post)
    if should_snapshot:
        _prune_revisions(session, post.id)
    return crud.build_admin_post_detail(session, post)


@router.get("/{post_id}/revisions")
def list_post_revisions(
    post_id: uuid.UUID, _current_user: CurrentUser, session: SessionDep
) -> PostRevisionListResponse:
    post = session.get(Post, post_id)
    if post is None:
        raise HTTPException(status_code=404, detail="文章不存在")
    revisions = list(
        session.exec(
            select(PostRevision)
            .where(col(PostRevision.post_id) == post_id)
            .order_by(col(PostRevision.created_at).desc(), col(PostRevision.id).desc())
        ).all()
    )
    return PostRevisionListResponse(
        items=[_to_revision_public(item) for item in revisions],
        total=len(revisions),
    )


@router.post("/{post_id}/revisions/{revision_id}/restore")
def restore_post_revision(
    post_id: uuid.UUID,
    revision_id: uuid.UUID,
    _current_user: CurrentUser,
    session: SessionDep,
) -> PostAdminDetail:
    post = session.get(Post, post_id)
    if post is None:
        raise HTTPException(status_code=404, detail="文章不存在")
    revision = session.get(PostRevision, revision_id)
    if revision is None or revision.post_id != post_id:
        raise HTTPException(status_code=404, detail="历史版本不存在")
    if (post.title, post.summary, post.content) != (
        revision.title,
        revision.summary,
        revision.content,
    ):
        session.add(
            PostRevision(
                post_id=post.id,
                title=post.title,
                summary=post.summary,
                content=post.content,
            )
        )
        post.title = revision.title
        post.summary = revision.summary
        post.content = revision.content
        session.add(post)
        session.commit()
        session.refresh(post)
        _prune_revisions(session, post.id)
    return crud.build_admin_post_detail(session, post)


@router.delete(
    "/{post_id}/revisions/{revision_id}", status_code=status.HTTP_204_NO_CONTENT
)
def delete_post_revision(
    post_id: uuid.UUID,
    revision_id: uuid.UUID,
    _current_user: CurrentUser,
    session: SessionDep,
) -> None:
    revision = session.get(PostRevision, revision_id)
    if revision is None or revision.post_id != post_id:
        raise HTTPException(status_code=404, detail="历史版本不存在")
    session.delete(revision)
    session.commit()


@router.delete("/{post_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_post(
    post_id: uuid.UUID, _current_user: CurrentUser, session: SessionDep
) -> None:
    post = session.get(Post, post_id)
    if post is None:
        raise HTTPException(status_code=404, detail="文章不存在")
    session.delete(post)
    session.commit()

