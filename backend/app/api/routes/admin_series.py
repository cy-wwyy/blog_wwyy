"""Admin CRUD for article series (专栏/系列)."""

from __future__ import annotations

import uuid

from fastapi import APIRouter, HTTPException, status
from sqlalchemy import func
from sqlmodel import Session, col, select

from app.api.deps import CurrentUser, SessionDep
from app.core.slugs import normalize_slug, slug_exists, unique_slug
from app.models import (
    Post,
    Series,
    SeriesAdminRead,
    SeriesCreate,
    SeriesListResponse,
    SeriesUpdate,
)

router = APIRouter(prefix="/series", tags=["admin-series"])


def _series_counts(session: Session) -> dict:
    rows = session.exec(
        select(col(Post.series_id), func.count())
        .where(col(Post.series_id).is_not(None))
        .group_by(col(Post.series_id))
    ).all()
    return {series_id: int(count) for series_id, count in rows}


def _to_series_admin(series: Series, post_count: int) -> SeriesAdminRead:
    return SeriesAdminRead(
        id=series.id,
        name=series.name,
        slug=series.slug,
        description=series.description,
        post_count=post_count,
        created_at=series.created_at,
        updated_at=series.updated_at,
    )


def _resolve_series_slug(
    session: Session,
    *,
    provided: str | None,
    name: str,
    exclude_id: uuid.UUID | None = None,
) -> str:
    if provided is None or not provided.strip():
        return unique_slug(
            session, Series, name, fallback_prefix="series", exclude_id=exclude_id
        )
    slug = normalize_slug(provided)
    if not slug or len(slug) > 100:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Slug 只能包含小写字母、数字和连字符",
        )
    if slug_exists(session, Series, slug, exclude_id=exclude_id):
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Slug 已被使用")
    return slug


def _ensure_name_free(
    session: Session, name: str, exclude_id: uuid.UUID | None = None
) -> None:
    existing = session.exec(select(Series).where(col(Series.name) == name)).first()
    if existing is not None and existing.id != exclude_id:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="系列名称已存在")


@router.get("")
def list_series(_current_user: CurrentUser, session: SessionDep) -> SeriesListResponse:
    rows = session.exec(select(Series).order_by(col(Series.name))).all()
    counts = _series_counts(session)
    return SeriesListResponse(
        items=[_to_series_admin(item, counts.get(item.id, 0)) for item in rows]
    )


@router.post("", status_code=status.HTTP_201_CREATED)
def create_series(
    payload: SeriesCreate, _current_user: CurrentUser, session: SessionDep
) -> SeriesAdminRead:
    name = payload.name.strip()
    if not name:
        raise HTTPException(status_code=422, detail="名称不能为空")
    _ensure_name_free(session, name)
    slug = _resolve_series_slug(session, provided=payload.slug, name=name)
    series = Series(
        name=name,
        slug=slug,
        description=payload.description.strip() or None if payload.description else None,
    )
    session.add(series)
    session.commit()
    session.refresh(series)
    return _to_series_admin(series, 0)


@router.patch("/{series_id}")
def update_series(
    series_id: uuid.UUID,
    payload: SeriesUpdate,
    _current_user: CurrentUser,
    session: SessionDep,
) -> SeriesAdminRead:
    series = session.get(Series, series_id)
    if series is None:
        raise HTTPException(status_code=404, detail="系列不存在")
    fields = payload.model_fields_set
    if "name" in fields and payload.name is not None:
        name = payload.name.strip()
        if not name:
            raise HTTPException(status_code=422, detail="名称不能为空")
        _ensure_name_free(session, name, exclude_id=series_id)
        series.name = name
    if "slug" in fields and payload.slug is not None:
        series.slug = _resolve_series_slug(
            session, provided=payload.slug, name=series.name, exclude_id=series_id
        )
    if "description" in fields:
        series.description = (
            payload.description.strip() or None
            if payload.description
            else None
        )
    session.add(series)
    session.commit()
    session.refresh(series)
    count = int(
        session.exec(
            select(func.count()).select_from(Post).where(col(Post.series_id) == series_id)
        ).one()
    )
    return _to_series_admin(series, count)


@router.delete("/{series_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_series(
    series_id: uuid.UUID, _current_user: CurrentUser, session: SessionDep
) -> None:
    series = session.get(Series, series_id)
    if series is None:
        raise HTTPException(status_code=404, detail="系列不存在")
    session.delete(series)
    session.commit()
