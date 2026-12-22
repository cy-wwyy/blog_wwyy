"""Local media storage helpers: validate images, save/delete files, build public URLs."""

from __future__ import annotations

import io
import logging
import re
import uuid
from pathlib import Path

from PIL import Image, ImageOps, UnidentifiedImageError

from app.core.config import settings

logger = logging.getLogger(__name__)

THUMBNAIL_MAX_SIZE = 640
THUMBNAIL_QUALITY = 80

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


def _save_thumbnail(image: Image.Image, storage_key: str) -> Path:
    thumb_path = thumbnail_path(storage_key)
    thumb_path.parent.mkdir(parents=True, exist_ok=True)
    if not getattr(image, "is_animated", False):
        image = ImageOps.exif_transpose(image)
    if image.mode == "P":
        image = image.convert("RGBA" if "transparency" in image.info else "RGB")
    elif image.mode not in {"RGB", "RGBA"}:
        image = image.convert("RGBA" if "A" in image.getbands() else "RGB")
    image.thumbnail((THUMBNAIL_MAX_SIZE, THUMBNAIL_MAX_SIZE), Image.Resampling.LANCZOS)
    buffer = io.BytesIO()
    image.save(buffer, format="WEBP", quality=THUMBNAIL_QUALITY, method=4)
    temp_path = thumb_path.with_name(f".{thumb_path.name}.{uuid.uuid4().hex}.tmp")
    temp_path.write_bytes(buffer.getvalue())
    temp_path.replace(thumb_path)
    return thumb_path


def create_thumbnail_from_bytes(data: bytes, storage_key: str) -> None:
    """Best-effort thumbnail generation right after upload."""
    try:
        with Image.open(io.BytesIO(data)) as image:
            _save_thumbnail(image, storage_key)
    except Exception:
        logger.warning("Failed to create thumbnail for %s", storage_key, exc_info=True)


def ensure_thumbnail(storage_key: str) -> Path:
    """Return the thumbnail path, generating it lazily for older media."""
    thumb_path = thumbnail_path(storage_key)
    if thumb_path.exists():
        return thumb_path
    source = media_path(storage_key)
    with Image.open(source) as image:
        return _save_thumbnail(image, storage_key)


def save_media_file(data: bytes, ext: str) -> str:
    storage_key = f"{uuid.uuid4().hex}.{ext}"
    path = upload_dir() / storage_key
    path.write_bytes(data)
    create_thumbnail_from_bytes(data, storage_key)
    return storage_key


def media_path(storage_key: str) -> Path:
    if not STORAGE_KEY_PATTERN.match(storage_key):
        raise ValueError("Invalid storage key")
    return upload_dir() / storage_key


def thumbnail_path(storage_key: str) -> Path:
    if not STORAGE_KEY_PATTERN.match(storage_key):
        raise ValueError("Invalid storage key")
    return upload_dir() / "thumbnails" / f"{Path(storage_key).stem}.webp"


def delete_media_file(storage_key: str) -> None:
    try:
        media_path(storage_key).unlink(missing_ok=True)
        thumbnail_path(storage_key).unlink(missing_ok=True)
    except ValueError:
        pass


def media_url(storage_key: str | None) -> str | None:
    if not storage_key:
        return None
    return f"/api/v1/media/files/{storage_key}"


def media_thumbnail_url(storage_key: str | None) -> str | None:
    if not storage_key:
        return None
    return f"/api/v1/media/thumbnails/{storage_key}"
