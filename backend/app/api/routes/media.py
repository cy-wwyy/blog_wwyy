"""Media library: upload, list, delete (admin) and public file serving."""

from __future__ import annotations

import uuid
from pathlib import Path
from typing import Annotated

from fastapi import APIRouter, File, HTTPException, Query, UploadFile, status
from fastapi.responses import FileResponse
from sqlalchemy import func
from sqlmodel import col, select

from app.api.deps import CurrentUser, SessionDep
from app.core.config import settings
from app.core.media import (
    delete_media_file,
    inspect_image,
    media_path,
    media_url,
    save_media_file,
)
from app.models import Media, MediaListResponse, MediaPublic

router = APIRouter(prefix="/media", tags=["media"])


def to_media_public(media: Media) -> MediaPublic:
    return MediaPublic(
        id=media.id,
        url=media_url(media.storage_key) or "",
        original_name=media.original_name,
        mime_type=media.mime_type,
        size_bytes=media.size_bytes,
        width=media.width,
        height=media.height,
        created_at=media.created_at,
    )


@router.get("/files/{storage_key}")
def get_media_file(storage_key: str) -> FileResponse:
    try:
        path = media_path(storage_key)
    except ValueError as exc:
        raise HTTPException(status_code=404, detail="File not found") from exc
    if not path.exists():
        raise HTTPException(status_code=404, detail="File not found")
    media_type = {
        ".jpg": "image/jpeg",
        ".png": "image/png",
        ".webp": "image/webp",
        ".gif": "image/gif",
    }.get(path.suffix.lower(), "application/octet-stream")
    return FileResponse(
        path,
        media_type=media_type,
        headers={"Cache-Control": "public, max-age=31536000, immutable"},
    )


@router.get("")
def list_media(
    _current_user: CurrentUser,
    session: SessionDep,
    page: Annotated[int, Query(ge=1)] = 1,
    page_size: Annotated[int, Query(ge=1, le=100)] = 24,
) -> MediaListResponse:
    total = int(session.exec(select(func.count()).select_from(Media)).one())
    items = session.exec(
        select(Media)
        .order_by(col(Media.created_at).desc(), col(Media.id).desc())
        .offset((page - 1) * page_size)
        .limit(page_size)
    ).all()
    return MediaListResponse(
        items=[to_media_public(item) for item in items],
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
        ext, mime_type, width, height = inspect_image(data)
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc
    storage_key = save_media_file(data, ext)
    original_name = Path(file.filename or f"image.{ext}").name[:255]
    media = Media(
        uploader_id=current_user.id,
        original_name=original_name,
        storage_key=storage_key,
        mime_type=mime_type,
        size_bytes=len(data),
        width=width,
        height=height,
    )
    session.add(media)
    session.commit()
    session.refresh(media)
    return to_media_public(media)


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
