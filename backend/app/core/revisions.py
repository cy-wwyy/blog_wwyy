"""Generic version history for pages, memos, albums and shelf items."""

from __future__ import annotations

import uuid
from datetime import date
from typing import Any

from sqlmodel import Session, col, delete, select

from app.models import (
    Album,
    AlbumPhoto,
    ContentRevision,
    Media,
    Memo,
    Page,
    ShelfItem,
)

MAX_REVISIONS = 20

ENTITY_MODELS: dict[str, type] = {
    "page": Page,
    "memo": Memo,
    "album": Album,
    "shelf": ShelfItem,
}


def _uuid_or_none(value: Any) -> str | None:
    return str(value) if value is not None else None


def _album_photos_snapshot(session: Session, album_id: uuid.UUID) -> list[dict[str, Any]]:
    rows = session.exec(
        select(AlbumPhoto)
        .where(col(AlbumPhoto.album_id) == album_id)
        .order_by(
            col(AlbumPhoto.sort_order).asc(),
            col(AlbumPhoto.created_at).asc(),
            col(AlbumPhoto.id).asc(),
        )
    ).all()
    return [
        {
            "media_id": str(photo.media_id),
            "caption": photo.caption,
            "sort_order": photo.sort_order,
        }
        for photo in rows
    ]


def snapshot_of(session: Session, entity_type: str, entity: Any) -> dict[str, Any]:
    if entity_type == "page":
        return {
            "title": entity.title,
            "slug": entity.slug,
            "content": entity.content,
            "is_published": entity.is_published,
            "seo_title": entity.seo_title,
            "seo_description": entity.seo_description,
            "canonical_url": entity.canonical_url,
            "noindex": entity.noindex,
        }
    if entity_type == "memo":
        return {
            "content": entity.content,
            "is_published": entity.is_published,
        }
    if entity_type == "album":
        return {
            "title": entity.title,
            "slug": entity.slug,
            "description": entity.description,
            "cover_media_id": _uuid_or_none(entity.cover_media_id),
            "photos": _album_photos_snapshot(session, entity.id),
        }
    if entity_type == "shelf":
        return {
            "kind": entity.kind,
            "title": entity.title,
            "creator": entity.creator,
            "cover_media_id": _uuid_or_none(entity.cover_media_id),
            "rating": entity.rating,
            "status": entity.status,
            "review": entity.review,
            "finished_at": entity.finished_at.isoformat()
            if entity.finished_at
            else None,
        }
    raise ValueError("不支持的实体类型")


def record_snapshot(
    session: Session,
    entity_type: str,
    entity_id: uuid.UUID,
    snapshot: dict[str, Any],
) -> ContentRevision:
    revision = ContentRevision(
        entity_type=entity_type,
        entity_id=entity_id,
        snapshot=snapshot,
    )
    session.add(revision)
    return revision


def record_revision_if_changed(
    session: Session,
    entity_type: str,
    entity: Any,
    before_snapshot: dict[str, Any],
) -> bool:
    after_snapshot = snapshot_of(session, entity_type, entity)
    if after_snapshot == before_snapshot:
        return False
    record_snapshot(session, entity_type, entity.id, before_snapshot)
    return True


def prune_revisions(
    session: Session, entity_type: str, entity_id: uuid.UUID
) -> None:
    stale = session.exec(
        select(ContentRevision)
        .where(
            col(ContentRevision.entity_type) == entity_type,
            col(ContentRevision.entity_id) == entity_id,
        )
        .order_by(
            col(ContentRevision.created_at).desc(),
            col(ContentRevision.id).desc(),
        )
        .offset(MAX_REVISIONS)
    ).all()
    if not stale:
        return
    for revision in stale:
        session.delete(revision)
    session.commit()


def delete_revisions(
    session: Session, entity_type: str, entity_id: uuid.UUID
) -> None:
    session.exec(
        delete(ContentRevision).where(
            col(ContentRevision.entity_type) == entity_type,
            col(ContentRevision.entity_id) == entity_id,
        )
    )


def _ensure_unique_slug(
    session: Session,
    model: type,
    slug: str,
    *,
    exclude_id: uuid.UUID,
) -> None:
    model_any: Any = model
    existing = session.exec(
        select(model).where(
            col(model_any.slug) == slug,
            col(model_any.id) != exclude_id,
        )
    ).first()
    if existing is not None:
        raise ValueError("Slug 已被其他内容使用，无法恢复此版本")


def restore_snapshot(
    session: Session,
    entity_type: str,
    entity: Any,
    snapshot: dict[str, Any],
) -> None:
    if entity_type == "page":
        slug = str(snapshot.get("slug") or "").strip()
        title = str(snapshot.get("title") or "").strip()
        if not title or not slug:
            raise ValueError("历史版本数据不完整")
        _ensure_unique_slug(session, Page, slug, exclude_id=entity.id)
        entity.title = title
        entity.slug = slug
        entity.content = str(snapshot.get("content") or "")
        entity.is_published = bool(snapshot.get("is_published", True))
        entity.seo_title = snapshot.get("seo_title")
        entity.seo_description = snapshot.get("seo_description")
        entity.canonical_url = snapshot.get("canonical_url")
        entity.noindex = bool(snapshot.get("noindex", False))
        return
    if entity_type == "memo":
        content = str(snapshot.get("content") or "").strip()
        if not content:
            raise ValueError("历史版本数据不完整")
        entity.content = content
        entity.is_published = bool(snapshot.get("is_published", True))
        return
    if entity_type == "album":
        title = str(snapshot.get("title") or "").strip()
        slug = str(snapshot.get("slug") or "").strip()
        if not title or not slug:
            raise ValueError("历史版本数据不完整")
        _ensure_unique_slug(session, Album, slug, exclude_id=entity.id)
        duplicate_title = session.exec(
            select(Album).where(
                col(Album.title) == title, col(Album.id) != entity.id
            )
        ).first()
        if duplicate_title is not None:
            raise ValueError("相册名称已被其他相册使用，无法恢复此版本")
        entity.title = title
        entity.slug = slug
        entity.description = snapshot.get("description")
        cover_id = snapshot.get("cover_media_id")
        entity.cover_media_id = (
            uuid.UUID(str(cover_id))
            if cover_id and session.get(Media, uuid.UUID(str(cover_id))) is not None
            else None
        )
        photos = snapshot.get("photos")
        if isinstance(photos, list):
            session.exec(
                delete(AlbumPhoto).where(col(AlbumPhoto.album_id) == entity.id)
            )
            seen_media: set[uuid.UUID] = set()
            for index, photo in enumerate(photos):
                if not isinstance(photo, dict):
                    continue
                raw_media_id = photo.get("media_id")
                if not raw_media_id:
                    continue
                try:
                    media_id = uuid.UUID(str(raw_media_id))
                except ValueError:
                    continue
                if media_id in seen_media or session.get(Media, media_id) is None:
                    continue
                seen_media.add(media_id)
                session.add(
                    AlbumPhoto(
                        album_id=entity.id,
                        media_id=media_id,
                        caption=photo.get("caption"),
                        sort_order=int(photo.get("sort_order") or index),
                    )
                )
        return
    if entity_type == "shelf":
        title = str(snapshot.get("title") or "").strip()
        if not title:
            raise ValueError("历史版本数据不完整")
        entity.kind = str(snapshot.get("kind") or "book")
        entity.title = title
        entity.creator = snapshot.get("creator")
        cover_id = snapshot.get("cover_media_id")
        entity.cover_media_id = (
            uuid.UUID(str(cover_id))
            if cover_id and session.get(Media, uuid.UUID(str(cover_id))) is not None
            else None
        )
        entity.rating = snapshot.get("rating")
        entity.status = str(snapshot.get("status") or "done")
        entity.review = snapshot.get("review")
        finished = snapshot.get("finished_at")
        entity.finished_at = (
            date.fromisoformat(str(finished)[:10]) if finished else None
        )
        return
    raise ValueError("不支持的实体类型")
