"""Media library: upload, list, delete (admin) and public file serving."""

from __future__ import annotations

import logging
import uuid
from pathlib import Path
from typing import Annotated, Literal

from fastapi import APIRouter, File, HTTPException, Query, Response, UploadFile, status
from fastapi.responses import FileResponse, RedirectResponse
from sqlmodel import col, select

from app.api.deps import CurrentUser, SessionDep
from app.core.config import settings
from app.core.media import (
    VARIANT_MIME_TYPES,
    VARIANT_WIDTHS,
    canonical_storage_key,
    delete_media_file,
    ensure_oss_variant,
    ensure_variant,
    inspect_image,
    media_path,
    media_thumbnail_url,
    media_url,
    save_media_file,
    variant_path,
)
from app.models import (
    Album,
    AlbumPhoto,
    FootprintPhoto,
    Journey,
    Media,
    MediaBatchRequest,
    MediaDeleteResponse,
    MediaListResponse,
    MediaPublic,
    MediaUpdate,
    Memo,
    Page,
    Post,
    ShelfItem,
    SiteSetting,
)

router = APIRouter(prefix="/media", tags=["media"])
logger = logging.getLogger(__name__)

_MEDIA_TYPES = {
    ".jpg": "image/jpeg",
    ".png": "image/png",
    ".webp": "image/webp",
    ".gif": "image/gif",
}


def to_media_public(media: Media, *, is_used: bool = True) -> MediaPublic:
    return MediaPublic(
        id=media.id,
        url=media_url(media.storage_key) or "",
        thumbnail_url=media_thumbnail_url(media.storage_key) or "",
        original_name=media.original_name,
        mime_type=media.mime_type,
        size_bytes=media.size_bytes,
        width=media.width,
        height=media.height,
        alt_text=media.alt_text,
        caption=media.caption,
        is_used=is_used,
        created_at=media.created_at,
    )


def _media_usage(session: SessionDep) -> tuple[set[uuid.UUID], set[str]]:
    """Return (referenced media ids, referenced storage keys in text content)."""
    used_ids: set[uuid.UUID] = set()
    text_parts: list[str] = []
    for cover_id, content in session.exec(select(Post.cover_media_id, Post.content)).all():
        if cover_id:
            used_ids.add(cover_id)
        if content:
            text_parts.append(content)
    for cover_id in session.exec(select(ShelfItem.cover_media_id)).all():
        if cover_id:
            used_ids.add(cover_id)
    for cover_id in session.exec(select(Album.cover_media_id)).all():
        if cover_id:
            used_ids.add(cover_id)
    for media_id in session.exec(select(AlbumPhoto.media_id)).all():
        if media_id:
            used_ids.add(media_id)
    for cover_id in session.exec(select(Journey.cover_media_id)).all():
        if cover_id:
            used_ids.add(cover_id)
    for media_id in session.exec(select(FootprintPhoto.media_id)).all():
        if media_id:
            used_ids.add(media_id)
    for content in session.exec(select(Page.content)).all():
        if content:
            text_parts.append(content)
    for content in session.exec(select(Memo.content)).all():
        if content:
            text_parts.append(content)
    for value in session.exec(select(SiteSetting.value)).all():
        if value:
            text_parts.append(str(value))
    blob = "\n".join(text_parts)
    used_keys = {
        key for key in session.exec(select(Media.storage_key)).all() if key in blob
    }
    return used_ids, used_keys


def _media_cache_headers() -> dict[str, str]:
    return {"Cache-Control": "public, max-age=31536000, immutable"}


def _canonical_media_url(storage_key: str, *, thumbnail: bool = False) -> str:
    canonical = canonical_storage_key(storage_key)
    url = media_thumbnail_url(canonical) if thumbnail else media_url(canonical)
    if not url:
        raise ValueError("Invalid storage key")
    return url


@router.get("/files/{storage_key}")
def get_media_file(storage_key: str) -> Response:
    headers = _media_cache_headers()
    if settings.MEDIA_STORAGE == "oss":
        try:
            url = _canonical_media_url(storage_key)
        except ValueError as exc:
            raise HTTPException(status_code=404, detail="File not found") from exc
        return RedirectResponse(url, status_code=301, headers=headers)
    try:
        canonical = canonical_storage_key(storage_key)
        path = media_path(storage_key)
        if not path.exists() and canonical != storage_key:
            canonical_path = media_path(canonical)
            if canonical_path.exists():
                return RedirectResponse(
                    url=f"{settings.API_V1_STR}/media/files/{canonical}",
                    status_code=301,
                    headers=headers,
                )
    except ValueError as exc:
        raise HTTPException(status_code=404, detail="File not found") from exc
    if not path.exists():
        raise HTTPException(status_code=404, detail="File not found")
    media_type = _MEDIA_TYPES.get(path.suffix.lower(), "application/octet-stream")
    return FileResponse(path, media_type=media_type, headers=headers)


@router.get("/thumbnails/{storage_key}")
def get_media_thumbnail(
    storage_key: str,
    width: Annotated[int, Query(alias="w")] = 640,
    image_format: Annotated[Literal["webp", "avif"], Query(alias="format")] = "webp",
) -> Response:
    if width not in VARIANT_WIDTHS:
        raise HTTPException(status_code=404, detail="File not found")
    headers = _media_cache_headers()
    if settings.MEDIA_STORAGE == "oss":
        try:
            canonical = canonical_storage_key(storage_key)
        except ValueError as exc:
            raise HTTPException(status_code=404, detail="File not found") from exc
        try:
            url = ensure_oss_variant(canonical, width, image_format)
        except Exception as exc:
            logger.warning(
                "Failed to resolve OSS variant for %s", storage_key, exc_info=True
            )
            raise HTTPException(status_code=404, detail="File not found") from exc
        return RedirectResponse(url, status_code=301, headers=headers)
    try:
        canonical = canonical_storage_key(storage_key)
        original_path = media_path(storage_key)
        variant = variant_path(storage_key, width, image_format)
        if not original_path.exists() and canonical != storage_key:
            canonical_path = media_path(canonical)
            if canonical_path.exists():
                return RedirectResponse(
                    url=(
                        f"{settings.API_V1_STR}/media/thumbnails/{canonical}"
                        f"?w={width}&format={image_format}"
                    ),
                    status_code=301,
                    headers=headers,
                )
    except ValueError as exc:
        raise HTTPException(status_code=404, detail="File not found") from exc
    if not original_path.exists():
        raise HTTPException(status_code=404, detail="File not found")
    if not variant.exists():
        try:
            variant = ensure_variant(storage_key, width, image_format)
        except Exception:
            logger.warning(
                "Failed to create %s variant for %s",
                image_format,
                storage_key,
                exc_info=True,
            )
            media_type = _MEDIA_TYPES.get(
                original_path.suffix.lower(), "application/octet-stream"
            )
            return FileResponse(original_path, media_type=media_type, headers=headers)
    return FileResponse(
        variant, media_type=VARIANT_MIME_TYPES[image_format], headers=headers
    )


@router.get("")
def list_media(
    _current_user: CurrentUser,
    session: SessionDep,
    page: Annotated[int, Query(ge=1)] = 1,
    page_size: Annotated[int, Query(ge=1, le=100)] = 24,
    q: Annotated[str | None, Query(max_length=100)] = None,
    sort: Annotated[Literal["newest", "oldest", "name", "size"], Query()] = "newest",
    unused: bool = False,
) -> MediaListResponse:
    statement = select(Media)
    if q and q.strip():
        escaped = q.strip().replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_")
        statement = statement.where(
            col(Media.original_name).ilike(f"%{escaped}%", escape="\\")
        )
    rows = list(session.exec(statement).all())
    used_ids, used_keys = _media_usage(session)
    items_with_usage = [
        (
            item,
            item.id in used_ids or item.storage_key in used_keys,
        )
        for item in rows
    ]
    if unused:
        items_with_usage = [pair for pair in items_with_usage if not pair[1]]
    sort_keys = {
        "newest": lambda pair: pair[0].created_at,
        "oldest": lambda pair: pair[0].created_at,
        "name": lambda pair: pair[0].original_name.lower(),
        "size": lambda pair: pair[0].size_bytes,
    }
    items_with_usage.sort(key=sort_keys[sort], reverse=sort in {"newest", "size"})
    total = len(items_with_usage)
    start = (page - 1) * page_size
    page_items = items_with_usage[start : start + page_size]
    return MediaListResponse(
        items=[to_media_public(item, is_used=is_used) for item, is_used in page_items],
        total=total,
        page=page,
        page_size=page_size,
        pages=max(1, -(-total // page_size)),
    )


@router.post("", status_code=status.HTTP_201_CREATED)
async def upload_media(
    current_user: CurrentUser,
    session: SessionDep,
    file: Annotated[UploadFile, File()],
) -> MediaPublic:
    data = await file.read(settings.MAX_UPLOAD_BYTES + 1)
    if not data:
        raise HTTPException(status_code=422, detail="文件为空")
    if len(data) > settings.MAX_UPLOAD_BYTES:
        raise HTTPException(status_code=413, detail="图片不能超过 10MB")
    try:
        ext, _mime_type, _width, _height = inspect_image(data)
        saved = save_media_file(data)
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc
    original_name = Path(file.filename or f"image.{ext}").name[:255]
    media = Media(
        uploader_id=current_user.id,
        original_name=original_name,
        storage_key=saved.storage_key,
        mime_type=saved.mime_type,
        size_bytes=saved.size_bytes,
        width=saved.width,
        height=saved.height,
    )
    session.add(media)
    session.commit()
    session.refresh(media)
    return to_media_public(media)


@router.patch("/{media_id}")
def update_media(
    media_id: uuid.UUID,
    payload: MediaUpdate,
    _current_user: CurrentUser,
    session: SessionDep,
) -> MediaPublic:
    media = session.get(Media, media_id)
    if media is None:
        raise HTTPException(status_code=404, detail="媒体不存在")
    fields = payload.model_fields_set
    if "alt_text" in fields:
        media.alt_text = (payload.alt_text or "").strip() or None
    if "caption" in fields:
        media.caption = (payload.caption or "").strip() or None
    session.add(media)
    session.commit()
    session.refresh(media)
    used_ids, used_keys = _media_usage(session)
    return to_media_public(
        media, is_used=media.id in used_ids or media.storage_key in used_keys
    )


@router.post("/batch-delete")
def batch_delete_media(
    payload: MediaBatchRequest, _current_user: CurrentUser, session: SessionDep
) -> MediaDeleteResponse:
    unique_ids = list(dict.fromkeys(payload.ids))
    rows = list(session.exec(select(Media).where(col(Media.id).in_(unique_ids))).all())
    storage_keys = [row.storage_key for row in rows]
    for row in rows:
        session.delete(row)
    session.commit()
    for storage_key in storage_keys:
        delete_media_file(storage_key)
    return MediaDeleteResponse(deleted=len(rows))


@router.post("/cleanup-unused")
def cleanup_unused_media(
    _current_user: CurrentUser, session: SessionDep
) -> MediaDeleteResponse:
    used_ids, used_keys = _media_usage(session)
    rows = list(session.exec(select(Media)).all())
    unused = [
        row
        for row in rows
        if row.id not in used_ids and row.storage_key not in used_keys
    ]
    storage_keys = [row.storage_key for row in unused]
    for row in unused:
        session.delete(row)
    session.commit()
    for storage_key in storage_keys:
        delete_media_file(storage_key)
    return MediaDeleteResponse(deleted=len(unused))


@router.delete("/{media_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_media(
    media_id: uuid.UUID, _current_user: CurrentUser, session: SessionDep
) -> None:
    media = session.get(Media, media_id)
    if media is None:
        raise HTTPException(status_code=404, detail="媒体不存在")
    storage_key = media.storage_key
    session.delete(media)
    session.commit()
    delete_media_file(storage_key)
