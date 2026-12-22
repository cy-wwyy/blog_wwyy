"""Admin CRUD for photo albums (相册)."""

from __future__ import annotations

import uuid

from fastapi import APIRouter, HTTPException, status
from sqlalchemy import func
from sqlmodel import Session, col, select

from app.api.deps import CurrentUser, SessionDep
from app.core.media import media_thumbnail_url, media_url
from app.core.revisions import (
    delete_revisions,
    prune_revisions,
    record_revision_if_changed,
    snapshot_of,
)
from app.core.slugs import normalize_slug, slug_exists, unique_slug
from app.models import (
    Album,
    AlbumAdminDetail,
    AlbumAdminRead,
    AlbumCreate,
    AlbumListResponse,
    AlbumPhoto,
    AlbumPhotoAdminRead,
    AlbumPhotoOrder,
    AlbumPhotosAdd,
    AlbumPhotoUpdate,
    AlbumUpdate,
    Media,
    utc_now,
)

router = APIRouter(prefix="/albums", tags=["admin-albums"])


def _photo_order() -> tuple:
    return (
        col(AlbumPhoto.sort_order).asc(),
        col(AlbumPhoto.created_at).asc(),
        col(AlbumPhoto.id).asc(),
    )


def _to_photo_admin(photo: AlbumPhoto, media: Media) -> AlbumPhotoAdminRead:
    return AlbumPhotoAdminRead(
        id=photo.id,
        album_id=photo.album_id,
        media_id=photo.media_id,
        url=media_url(media.storage_key) or "",
        thumbnail_url=media_thumbnail_url(media.storage_key),
        original_name=media.original_name,
        width=media.width,
        height=media.height,
        caption=photo.caption,
        sort_order=photo.sort_order,
        created_at=photo.created_at,
    )


def _album_photos(session: Session, album_id: uuid.UUID) -> list[AlbumPhotoAdminRead]:
    rows = session.exec(
        select(AlbumPhoto, Media)
        .join(Media, col(AlbumPhoto.media_id) == col(Media.id))
        .where(col(AlbumPhoto.album_id) == album_id)
        .order_by(*_photo_order())
    ).all()
    return [_to_photo_admin(photo, media) for photo, media in rows]


def _album_cover_urls(
    session: Session, album: Album, photos: list[AlbumPhotoAdminRead]
) -> tuple[str | None, str | None]:
    if album.cover_media_id:
        cover = session.get(Media, album.cover_media_id)
        if cover is not None:
            return (
                media_url(cover.storage_key),
                media_thumbnail_url(cover.storage_key),
            )
    if photos:
        return photos[0].url, photos[0].thumbnail_url
    return None, None


def _to_album_admin(
    session: Session, album: Album, photos: list[AlbumPhotoAdminRead] | None = None
) -> AlbumAdminRead:
    items = _album_photos(session, album.id) if photos is None else photos
    cover_url, cover_thumbnail_url = _album_cover_urls(session, album, items)
    return AlbumAdminRead(
        id=album.id,
        title=album.title,
        slug=album.slug,
        description=album.description,
        cover_url=cover_url,
        cover_thumbnail_url=cover_thumbnail_url,
        photo_count=len(items),
        cover_media_id=album.cover_media_id,
        created_at=album.created_at,
        updated_at=album.updated_at,
    )


def _to_album_detail(session: Session, album: Album) -> AlbumAdminDetail:
    photos = _album_photos(session, album.id)
    admin = _to_album_admin(session, album, photos)
    return AlbumAdminDetail(**admin.model_dump(), photos=photos)


def _resolve_album_slug(
    session: Session,
    *,
    provided: str | None,
    title: str,
    exclude_id: uuid.UUID | None = None,
) -> str:
    if provided is None or not provided.strip():
        return unique_slug(
            session,
            Album,
            title,
            fallback_prefix="album",
            max_length=100,
            exclude_id=exclude_id,
        )
    slug = normalize_slug(provided)
    if not slug or len(slug) > 100:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Slug 只能包含小写字母、数字和连字符",
        )
    if slug_exists(session, Album, slug, exclude_id=exclude_id):
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Slug 已被使用")
    return slug


def _ensure_title_free(
    session: Session, title: str, exclude_id: uuid.UUID | None = None
) -> None:
    existing = session.exec(select(Album).where(col(Album.title) == title)).first()
    if existing is not None and existing.id != exclude_id:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="相册名称已存在")


def _validate_cover(session: Session, media_id: uuid.UUID | None) -> None:
    if media_id is not None and session.get(Media, media_id) is None:
        raise HTTPException(status_code=404, detail="封面图片不存在")


def _get_album_or_404(session: Session, album_id: uuid.UUID) -> Album:
    album = session.get(Album, album_id)
    if album is None:
        raise HTTPException(status_code=404, detail="相册不存在")
    return album


@router.get("")
def list_albums(_current_user: CurrentUser, session: SessionDep) -> AlbumListResponse:
    albums = session.exec(
        select(Album).order_by(col(Album.created_at).desc(), col(Album.id).desc())
    ).all()
    return AlbumListResponse(items=[_to_album_admin(session, album) for album in albums])


@router.post("", status_code=status.HTTP_201_CREATED)
def create_album(
    payload: AlbumCreate, _current_user: CurrentUser, session: SessionDep
) -> AlbumAdminRead:
    title = payload.title.strip()
    if not title:
        raise HTTPException(status_code=422, detail="名称不能为空")
    _ensure_title_free(session, title)
    slug = _resolve_album_slug(session, provided=payload.slug, title=title)
    _validate_cover(session, payload.cover_media_id)
    description = payload.description.strip() if payload.description else None
    album = Album(
        title=title,
        slug=slug,
        description=description or None,
        cover_media_id=payload.cover_media_id,
    )
    session.add(album)
    session.commit()
    session.refresh(album)
    return _to_album_admin(session, album)


@router.get("/{album_id}")
def get_album(
    album_id: uuid.UUID, _current_user: CurrentUser, session: SessionDep
) -> AlbumAdminDetail:
    album = _get_album_or_404(session, album_id)
    return _to_album_detail(session, album)


@router.patch("/{album_id}")
def update_album(
    album_id: uuid.UUID,
    payload: AlbumUpdate,
    _current_user: CurrentUser,
    session: SessionDep,
) -> AlbumAdminRead:
    album = _get_album_or_404(session, album_id)
    before_snapshot = snapshot_of(session, "album", album)
    fields = payload.model_fields_set
    if "title" in fields and payload.title is not None:
        title = payload.title.strip()
        if not title:
            raise HTTPException(status_code=422, detail="名称不能为空")
        _ensure_title_free(session, title, exclude_id=album_id)
        album.title = title
    if "slug" in fields and payload.slug is not None:
        album.slug = _resolve_album_slug(
            session, provided=payload.slug, title=album.title, exclude_id=album_id
        )
    if "description" in fields:
        description = payload.description.strip() if payload.description else None
        album.description = description or None
    if "cover_media_id" in fields:
        _validate_cover(session, payload.cover_media_id)
        album.cover_media_id = payload.cover_media_id
    recorded = record_revision_if_changed(session, "album", album, before_snapshot)
    session.add(album)
    session.commit()
    session.refresh(album)
    if recorded:
        prune_revisions(session, "album", album_id)
    return _to_album_admin(session, album)


@router.delete("/{album_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_album(
    album_id: uuid.UUID, _current_user: CurrentUser, session: SessionDep
) -> None:
    album = _get_album_or_404(session, album_id)
    delete_revisions(session, "album", album_id)
    session.delete(album)
    session.commit()


@router.post("/{album_id}/photos")
def add_album_photos(
    album_id: uuid.UUID,
    payload: AlbumPhotosAdd,
    _current_user: CurrentUser,
    session: SessionDep,
) -> AlbumAdminDetail:
    album = _get_album_or_404(session, album_id)
    before_snapshot = snapshot_of(session, "album", album)
    unique_ids = list(dict.fromkeys(payload.media_ids))
    found = set(
        session.exec(select(Media.id).where(col(Media.id).in_(unique_ids))).all()
    )
    if any(media_id not in found for media_id in unique_ids):
        raise HTTPException(status_code=404, detail="包含不存在的媒体")
    existing = set(
        session.exec(
            select(AlbumPhoto.media_id).where(col(AlbumPhoto.album_id) == album_id)
        ).all()
    )
    max_order = session.exec(
        select(func.max(AlbumPhoto.sort_order)).where(col(AlbumPhoto.album_id) == album_id)
    ).one()
    next_order = int(max_order) + 1 if max_order is not None else 0
    added = 0
    for media_id in unique_ids:
        if media_id in existing:
            continue
        session.add(
            AlbumPhoto(album_id=album_id, media_id=media_id, sort_order=next_order)
        )
        existing.add(media_id)
        next_order += 1
        added += 1
    if added:
        album.updated_at = utc_now()
        session.add(album)
    recorded = record_revision_if_changed(session, "album", album, before_snapshot)
    session.commit()
    session.refresh(album)
    if recorded:
        prune_revisions(session, "album", album_id)
    return _to_album_detail(session, album)


@router.put("/{album_id}/photos/order")
def reorder_album_photos(
    album_id: uuid.UUID,
    payload: AlbumPhotoOrder,
    _current_user: CurrentUser,
    session: SessionDep,
) -> AlbumAdminDetail:
    album = _get_album_or_404(session, album_id)
    before_snapshot = snapshot_of(session, "album", album)
    photos = list(
        session.exec(select(AlbumPhoto).where(col(AlbumPhoto.album_id) == album_id)).all()
    )
    by_id = {photo.id: photo for photo in photos}
    if len(payload.photo_ids) != len(by_id) or set(payload.photo_ids) != set(by_id):
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="照片列表与相册内容不一致",
        )
    for index, photo_id in enumerate(payload.photo_ids):
        photo = by_id[photo_id]
        if photo.sort_order != index:
            photo.sort_order = index
            session.add(photo)
    album.updated_at = utc_now()
    session.add(album)
    recorded = record_revision_if_changed(session, "album", album, before_snapshot)
    session.commit()
    session.refresh(album)
    if recorded:
        prune_revisions(session, "album", album_id)
    return _to_album_detail(session, album)


@router.patch("/{album_id}/photos/{photo_id}")
def update_album_photo(
    album_id: uuid.UUID,
    photo_id: uuid.UUID,
    payload: AlbumPhotoUpdate,
    _current_user: CurrentUser,
    session: SessionDep,
) -> AlbumPhotoAdminRead:
    album = _get_album_or_404(session, album_id)
    photo = session.get(AlbumPhoto, photo_id)
    if photo is None or photo.album_id != album_id:
        raise HTTPException(status_code=404, detail="照片不存在")
    media = session.get(Media, photo.media_id)
    if media is None:
        raise HTTPException(status_code=404, detail="照片不存在")
    before_snapshot = snapshot_of(session, "album", album)
    if "caption" in payload.model_fields_set:
        caption = payload.caption.strip() if payload.caption else None
        photo.caption = caption or None
        album.updated_at = utc_now()
        session.add(photo)
        session.add(album)
        recorded = record_revision_if_changed(
            session, "album", album, before_snapshot
        )
        session.commit()
        session.refresh(photo)
        if recorded:
            prune_revisions(session, "album", album_id)
    return _to_photo_admin(photo, media)


@router.delete("/{album_id}/photos/{photo_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_album_photo(
    album_id: uuid.UUID,
    photo_id: uuid.UUID,
    _current_user: CurrentUser,
    session: SessionDep,
) -> None:
    album = _get_album_or_404(session, album_id)
    photo = session.get(AlbumPhoto, photo_id)
    if photo is None or photo.album_id != album_id:
        raise HTTPException(status_code=404, detail="照片不存在")
    before_snapshot = snapshot_of(session, "album", album)
    session.delete(photo)
    album.updated_at = utc_now()
    session.add(album)
    recorded = record_revision_if_changed(session, "album", album, before_snapshot)
    session.commit()
    if recorded:
        prune_revisions(session, "album", album_id)
