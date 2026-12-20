"""Local media storage helpers: validate images, save/delete files, build public URLs."""

from __future__ import annotations

import io
import re
import uuid
from pathlib import Path

from PIL import Image, UnidentifiedImageError

from app.core.config import settings

ALLOWED_IMAGE_FORMATS: dict[str, tuple[str, str]] = {
    "JPEG": ("jpg", "image/jpeg"),
    "PNG": ("png", "image/png"),
    "WEBP": ("webp", "image/webp"),
    "GIF": ("gif", "image/gif"),
}

STORAGE_KEY_PATTERN = re.compile(r"^[a-f0-9]{32}\.(jpg|png|webp|gif)$")


def upload_dir() -> Path:
    path = Path(settings.UPLOAD_DIR)
    if not path.is_absolute():
        path = Path.cwd() / path
    path.mkdir(parents=True, exist_ok=True)
    return path


def inspect_image(data: bytes) -> tuple[str, str, int, int]:
    """Validate image bytes with Pillow; return (ext, mime_type, width, height)."""
    try:
        with Image.open(io.BytesIO(data)) as image:
            image_format = (image.format or "").upper()
            if image_format not in ALLOWED_IMAGE_FORMATS:
                raise ValueError("仅支持 JPG、PNG、WebP、GIF 图片")
            width, height = image.size
            image.verify()
    except (UnidentifiedImageError, OSError, SyntaxError) as exc:
        raise ValueError("无法识别的图片文件") from exc
    ext, mime = ALLOWED_IMAGE_FORMATS[image_format]
    return ext, mime, width, height


def save_media_file(data: bytes, ext: str) -> str:
    storage_key = f"{uuid.uuid4().hex}.{ext}"
    path = upload_dir() / storage_key
    path.write_bytes(data)
    return storage_key


def media_path(storage_key: str) -> Path:
    if not STORAGE_KEY_PATTERN.match(storage_key):
        raise ValueError("Invalid storage key")
    return upload_dir() / storage_key


def delete_media_file(storage_key: str) -> None:
    try:
        media_path(storage_key).unlink(missing_ok=True)
    except ValueError:
        pass


def media_url(storage_key: str | None) -> str | None:
    if not storage_key:
        return None
    return f"/api/v1/media/files/{storage_key}"
