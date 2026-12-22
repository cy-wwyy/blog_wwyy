"""Local/Aliyun OSS media storage helpers: validate, save, delete, build URLs."""

from __future__ import annotations

import io
import logging
import re
import uuid
from dataclasses import dataclass
from pathlib import Path
from urllib.parse import urlsplit

import oss2
from PIL import Image, ImageOps, UnidentifiedImageError

from app.core.config import settings

logger = logging.getLogger(__name__)

ORIGINAL_MAX_SIZE = 2560
ORIGINAL_WEBP_QUALITY = 80
THUMBNAIL_MAX_SIZE = 640
THUMBNAIL_QUALITY = 80
AVIF_QUALITY = 65
VARIANT_WIDTHS = (320, 640, 1280)
VARIANT_FORMATS = ("webp", "avif")
VARIANT_MIME_TYPES = {"webp": "image/webp", "avif": "image/avif"}

ALLOWED_IMAGE_FORMATS: dict[str, tuple[str, str]] = {
    "JPEG": ("jpg", "image/jpeg"),
    "PNG": ("png", "image/png"),
    "WEBP": ("webp", "image/webp"),
    "GIF": ("gif", "image/gif"),
}

STORAGE_KEY_PATTERN = re.compile(r"^[a-f0-9]{32}\.(jpg|png|webp|gif)$")

OSS_OBJECT_HEADERS = {
    "Content-Type": "image/webp",
    "Cache-Control": "public, max-age=31536000, immutable",
}


@dataclass(frozen=True)
class SavedMedia:
    storage_key: str
    width: int
    height: int
    size_bytes: int
    mime_type: str = "image/webp"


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


def _prepare_image(image: Image.Image) -> Image.Image:
    if not getattr(image, "is_animated", False):
        image = ImageOps.exif_transpose(image)
    if image.mode == "P":
        image = image.convert("RGBA" if "transparency" in image.info else "RGB")
    elif image.mode not in {"RGB", "RGBA"}:
        image = image.convert("RGBA" if "A" in image.getbands() else "RGB")
    return image


def encode_webp(
    data: bytes,
    *,
    max_size: int = ORIGINAL_MAX_SIZE,
    quality: int = ORIGINAL_WEBP_QUALITY,
) -> tuple[bytes, int, int]:
    """Decode an image, strip metadata, resize and encode it as WebP."""
    try:
        with Image.open(io.BytesIO(data)) as source:
            source_format = (source.format or "").upper()
            if source_format not in ALLOWED_IMAGE_FORMATS:
                raise ValueError("仅支持 JPG、PNG、WebP、GIF 图片")
            if getattr(source, "is_animated", False):
                frames: list[Image.Image] = []
                durations: list[int] = []
                for frame_index in range(getattr(source, "n_frames", 1)):
                    source.seek(frame_index)
                    frame = _prepare_image(source)
                    frame.thumbnail(
                        (max_size, max_size), Image.Resampling.LANCZOS
                    )
                    frames.append(frame)
                    durations.append(int(source.info.get("duration", 100)))
                if not frames:
                    raise ValueError("图片不包含可用帧")
                width, height = frames[0].size
                buffer = io.BytesIO()
                frames[0].save(
                    buffer,
                    format="WEBP",
                    save_all=True,
                    append_images=frames[1:],
                    duration=durations,
                    loop=int(source.info.get("loop", 0)),
                    quality=quality,
                    method=4,
                )
                return buffer.getvalue(), width, height
            image = _prepare_image(source)
            image.thumbnail((max_size, max_size), Image.Resampling.LANCZOS)
            width, height = image.size
            buffer = io.BytesIO()
            image.save(buffer, format="WEBP", quality=quality, method=4)
            return buffer.getvalue(), width, height
    except ValueError:
        raise
    except Exception as exc:
        raise ValueError("无法处理图片文件") from exc


def encode_thumbnail(data: bytes) -> bytes:
    """Build a 640px WebP thumbnail from encoded image bytes."""
    return encode_variant(data, THUMBNAIL_MAX_SIZE, "webp")


def encode_variant(
    data: bytes,
    width: int = THUMBNAIL_MAX_SIZE,
    image_format: str = "webp",
) -> bytes:
    """Resize an image to fit within ``width`` and encode as WebP or AVIF."""
    if image_format not in VARIANT_MIME_TYPES:
        raise ValueError("Unsupported image variant format")
    with Image.open(io.BytesIO(data)) as image:
        prepared = _prepare_image(image)
        prepared.thumbnail((width, width), Image.Resampling.LANCZOS)
        buffer = io.BytesIO()
        if image_format == "avif":
            prepared.save(buffer, format="AVIF", quality=AVIF_QUALITY)
        else:
            prepared.save(
                buffer, format="WEBP", quality=THUMBNAIL_QUALITY, method=4
            )
        return buffer.getvalue()


def encode_variants(data: bytes) -> dict[tuple[int, str], bytes]:
    """Encode all responsive variants (WebP + AVIF) from image bytes."""
    results: dict[tuple[int, str], bytes] = {}
    with Image.open(io.BytesIO(data)) as source:
        base = _prepare_image(source)
        for width in VARIANT_WIDTHS:
            resized = base.copy()
            resized.thumbnail((width, width), Image.Resampling.LANCZOS)
            for image_format in VARIANT_FORMATS:
                buffer = io.BytesIO()
                if image_format == "avif":
                    resized.save(buffer, format="AVIF", quality=AVIF_QUALITY)
                else:
                    resized.save(
                        buffer, format="WEBP", quality=THUMBNAIL_QUALITY, method=4
                    )
                results[(width, image_format)] = buffer.getvalue()
    return results


def thumbnail_path(storage_key: str) -> Path:
    if not STORAGE_KEY_PATTERN.match(storage_key):
        raise ValueError("Invalid storage key")
    return upload_dir() / "thumbnails" / f"{Path(storage_key).stem}.webp"


def variant_path(
    storage_key: str, width: int = THUMBNAIL_MAX_SIZE, image_format: str = "webp"
) -> Path:
    if width == THUMBNAIL_MAX_SIZE and image_format == "webp":
        return thumbnail_path(storage_key)
    if image_format not in VARIANT_MIME_TYPES:
        raise ValueError("Unsupported image variant format")
    if not STORAGE_KEY_PATTERN.match(storage_key):
        raise ValueError("Invalid storage key")
    return upload_dir() / "thumbnails" / f"{Path(storage_key).stem}-{width}.{image_format}"


def _write_variant_bytes(data: bytes, path: Path) -> Path:
    path.parent.mkdir(parents=True, exist_ok=True)
    temp_path = path.with_name(f".{path.name}.{uuid.uuid4().hex}.tmp")
    temp_path.write_bytes(data)
    temp_path.replace(path)
    return path


def _write_thumbnail_bytes(data: bytes, storage_key: str) -> Path:
    return _write_variant_bytes(data, thumbnail_path(storage_key))


def write_thumbnail_from_bytes(data: bytes, storage_key: str) -> None:
    _write_thumbnail_bytes(encode_thumbnail(data), storage_key)


def ensure_variant(
    storage_key: str,
    width: int = THUMBNAIL_MAX_SIZE,
    image_format: str = "webp",
) -> Path:
    """Return the local variant path, generating it lazily for older media."""
    path = variant_path(storage_key, width, image_format)
    if path.exists():
        return path
    source = media_path(storage_key)
    return _write_variant_bytes(
        encode_variant(source.read_bytes(), width, image_format), path
    )


def ensure_thumbnail(storage_key: str) -> Path:
    """Return the local thumbnail path, generating it lazily for older media."""
    return ensure_variant(storage_key)


def media_path(storage_key: str) -> Path:
    if not STORAGE_KEY_PATTERN.match(storage_key):
        raise ValueError("Invalid storage key")
    return upload_dir() / storage_key


_LEGACY_IMAGE_SUFFIXES = {".jpg", ".png", ".gif"}


def canonical_storage_key(storage_key: str) -> str:
    """Validate a storage key and map legacy image extensions to WebP keys."""
    if not STORAGE_KEY_PATTERN.match(storage_key):
        raise ValueError("Invalid storage key")
    suffix = Path(storage_key).suffix.lower()
    if suffix in _LEGACY_IMAGE_SUFFIXES:
        return f"{storage_key[: -len(suffix)]}.webp"
    return storage_key


def _is_oss() -> bool:
    return settings.MEDIA_STORAGE == "oss"


def oss_prefix() -> str:
    return settings.OSS_MEDIA_PREFIX.strip("/") or "media"


def oss_object_key(storage_key: str) -> str:
    if not STORAGE_KEY_PATTERN.match(storage_key):
        raise ValueError("Invalid storage key")
    return f"{oss_prefix()}/{storage_key}"


def oss_thumbnail_object_key(storage_key: str) -> str:
    if not STORAGE_KEY_PATTERN.match(storage_key):
        raise ValueError("Invalid storage key")
    return f"{oss_prefix()}/thumbnails/{storage_key}"


def oss_variant_object_key(
    storage_key: str, width: int = THUMBNAIL_MAX_SIZE, image_format: str = "webp"
) -> str:
    if width == THUMBNAIL_MAX_SIZE and image_format == "webp":
        return oss_thumbnail_object_key(storage_key)
    if image_format not in VARIANT_MIME_TYPES:
        raise ValueError("Unsupported image variant format")
    if not STORAGE_KEY_PATTERN.match(storage_key):
        raise ValueError("Invalid storage key")
    return f"{oss_prefix()}/thumbnails/{Path(storage_key).stem}-{width}.{image_format}"


def _oss_variant_headers(image_format: str) -> dict[str, str]:
    headers = dict(OSS_OBJECT_HEADERS)
    headers["Content-Type"] = VARIANT_MIME_TYPES[image_format]
    return headers


def oss_bucket() -> oss2.Bucket:
    if not settings.OSS_ENDPOINT or not settings.OSS_BUCKET:
        raise RuntimeError("OSS storage is not configured")
    auth = oss2.Auth(settings.OSS_ACCESS_KEY_ID, settings.OSS_ACCESS_KEY_SECRET)
    return oss2.Bucket(auth, settings.OSS_ENDPOINT, settings.OSS_BUCKET)


def oss_public_base_url() -> str:
    if settings.OSS_PUBLIC_BASE_URL:
        return settings.OSS_PUBLIC_BASE_URL.rstrip("/")
    endpoint = settings.OSS_ENDPOINT.strip()
    if "://" not in endpoint:
        endpoint = f"https://{endpoint}"
    parsed = urlsplit(endpoint)
    return f"{parsed.scheme}://{settings.OSS_BUCKET}.{parsed.netloc}"


def upload_media_to_oss(
    original_bytes: bytes,
    variants: dict[tuple[int, str], bytes],
    storage_key: str,
) -> None:
    bucket = oss_bucket()
    bucket.put_object(
        oss_object_key(storage_key),
        original_bytes,
        headers=dict(OSS_OBJECT_HEADERS),
    )
    for (width, image_format), data in variants.items():
        bucket.put_object(
            oss_variant_object_key(storage_key, width, image_format),
            data,
            headers=_oss_variant_headers(image_format),
        )


def ensure_oss_variant(
    storage_key: str,
    width: int = THUMBNAIL_MAX_SIZE,
    image_format: str = "webp",
) -> str:
    """Ensure a variant object exists on OSS and return its public URL."""
    bucket = oss_bucket()
    key = oss_variant_object_key(storage_key, width, image_format)
    exists = True
    try:
        bucket.head_object(key)
    except Exception:
        exists = False
    if not exists:
        original = bucket.get_object(oss_object_key(storage_key)).read()
        data = encode_variant(original, width, image_format)
        bucket.put_object(key, data, headers=_oss_variant_headers(image_format))
    return f"{oss_public_base_url()}/{key}"


def save_media_file(data: bytes) -> SavedMedia:
    webp_bytes, width, height = encode_webp(data)
    variants = encode_variants(webp_bytes)
    storage_key = f"{uuid.uuid4().hex}.webp"
    if _is_oss():
        upload_media_to_oss(webp_bytes, variants, storage_key)
    else:
        path = upload_dir() / storage_key
        path.write_bytes(webp_bytes)
        for (variant_width, image_format), variant_bytes in variants.items():
            try:
                _write_variant_bytes(
                    variant_bytes,
                    variant_path(storage_key, variant_width, image_format),
                )
            except Exception:
                logger.warning(
                    "Failed to write %s variant for %s",
                    image_format,
                    storage_key,
                    exc_info=True,
                )
    return SavedMedia(
        storage_key=storage_key,
        width=width,
        height=height,
        size_bytes=len(webp_bytes),
    )


def delete_media_file(storage_key: str) -> None:
    if _is_oss():
        try:
            bucket = oss_bucket()
            keys = [oss_object_key(storage_key)]
            for width in VARIANT_WIDTHS:
                for image_format in VARIANT_FORMATS:
                    keys.append(oss_variant_object_key(storage_key, width, image_format))
            for key in dict.fromkeys(keys):
                bucket.delete_object(key)
        except Exception:
            logger.warning(
                "Failed to delete OSS objects for %s", storage_key, exc_info=True
            )
        return
    try:
        media_path(storage_key).unlink(missing_ok=True)
        for width in VARIANT_WIDTHS:
            for image_format in VARIANT_FORMATS:
                variant_path(storage_key, width, image_format).unlink(missing_ok=True)
    except ValueError:
        pass
    except OSError:
        logger.warning("Failed to delete local files for %s", storage_key, exc_info=True)


def media_url(storage_key: str | None) -> str | None:
    if not storage_key:
        return None
    if _is_oss():
        return f"{oss_public_base_url()}/{oss_object_key(storage_key)}"
    return f"/api/v1/media/files/{storage_key}"


def media_thumbnail_url(storage_key: str | None) -> str | None:
    if not storage_key:
        return None
    if _is_oss():
        return f"{oss_public_base_url()}/{oss_thumbnail_object_key(storage_key)}"
    return f"/api/v1/media/thumbnails/{storage_key}"


def media_variant_url(
    storage_key: str | None,
    width: int = THUMBNAIL_MAX_SIZE,
    image_format: str = "webp",
) -> str | None:
    if not storage_key:
        return None
    if width == THUMBNAIL_MAX_SIZE and image_format == "webp":
        return media_thumbnail_url(storage_key)
    if image_format not in VARIANT_MIME_TYPES:
        raise ValueError("Unsupported image variant format")
    return f"/api/v1/media/thumbnails/{storage_key}?w={width}&format={image_format}"


def media_srcset(storage_key: str, image_format: str = "webp") -> str:
    return ", ".join(
        f"{media_variant_url(storage_key, width, image_format)} {width}w"
        for width in VARIANT_WIDTHS
    )


_MEDIA_URL_KEY_RE = re.compile(r"/([a-f0-9]{32}\.(?:jpg|png|webp|gif))$")


def storage_key_from_media_url(url: str) -> str | None:
    if not url:
        return None
    path = urlsplit(url).path
    if "/api/v1/media/" not in path and "/media/" not in path:
        return None
    match = _MEDIA_URL_KEY_RE.search(path)
    return match.group(1) if match else None
