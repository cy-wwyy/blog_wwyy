"""Upload existing local media files to Aliyun OSS and rewrite stored URLs.

Usage (from the backend directory, with MEDIA_STORAGE=oss configured):
    uv run python -m scripts.migrate_media_to_oss                # dry run
    uv run python -m scripts.migrate_media_to_oss --apply
    uv run python -m scripts.migrate_media_to_oss --apply --delete-local

Uploads each Media original and 640px thumbnail to OSS, verifies the objects,
rewrites old ``/api/v1/media/files/<key>`` (and thumbnails) references in the
database to the new OSS URLs, and optionally deletes the local files.
"""

from __future__ import annotations

import argparse
import re
from concurrent.futures import ThreadPoolExecutor, as_completed
from typing import Any

from sqlmodel import Session, select

from app.core.config import settings
from app.core.db import engine
from app.core.media import (
    OSS_OBJECT_HEADERS,
    media_path,
    media_thumbnail_url,
    media_url,
    oss_bucket,
    oss_object_key,
    oss_thumbnail_object_key,
    thumbnail_path,
)
from app.models import (
    Comment,
    FriendLink,
    GuestbookMessage,
    Media,
    Memo,
    Page,
    Post,
    SiteSetting,
)


def build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(
        prog="migrate_media_to_oss",
        description="Upload existing local media files to OSS and rewrite URLs.",
    )
    parser.add_argument(
        "--apply",
        action="store_true",
        help="Upload files and rewrite database references (default: dry run).",
    )
    parser.add_argument(
        "--delete-local",
        action="store_true",
        help="Delete local files after all uploads are verified (requires --apply).",
    )
    parser.add_argument(
        "--workers",
        type=int,
        default=8,
        help="Concurrent upload workers (default: 8).",
    )
    return parser


def _replace_in_value(
    value: Any,
    replacements: list[tuple[re.Pattern[str], str]],
) -> tuple[Any, bool]:
    if isinstance(value, str):
        updated = value
        for pattern, replacement in replacements:
            updated = pattern.sub(replacement, updated)
        return updated, updated != value
    if isinstance(value, dict):
        changed = False
        result: dict[Any, Any] = {}
        for key, item in value.items():
            new_key = key
            if isinstance(key, str):
                new_key, key_changed = _replace_in_value(key, replacements)
                changed = changed or key_changed
            updated, item_changed = _replace_in_value(item, replacements)
            result[new_key] = updated
            changed = changed or item_changed
        return result, changed
    if isinstance(value, list):
        changed = False
        result_list: list[Any] = []
        for item in value:
            updated, item_changed = _replace_in_value(item, replacements)
            result_list.append(updated)
            changed = changed or item_changed
        return result_list, changed
    return value, False


def _replacement_patterns(storage_key: str) -> list[tuple[re.Pattern[str], str]]:
    original = media_url(storage_key)
    thumbnail = media_thumbnail_url(storage_key)
    if original is None or thumbnail is None:
        raise RuntimeError(f"Cannot build OSS URLs for {storage_key}")
    return [
        (
            re.compile(
                r"(?:https?://[^\s\"'<>)]+)?/api/v1/media/thumbnails/"
                + re.escape(storage_key)
            ),
            thumbnail,
        ),
        (
            re.compile(
                r"(?:https?://[^\s\"'<>)]+)?/api/v1/media/files/"
                + re.escape(storage_key)
            ),
            original,
        ),
    ]


def _rewrite_references(
    session: Session, keys: list[str]
) -> dict[str, int]:
    replacements: list[tuple[re.Pattern[str], str]] = []
    for key in keys:
        replacements.extend(_replacement_patterns(key))
    if not replacements:
        return {}
    changed: dict[str, int] = {}
    for label, model in (
        ("posts", Post),
        ("pages", Page),
        ("memos", Memo),
        ("comments", Comment),
        ("guestbook", GuestbookMessage),
    ):
        count = 0
        for row in session.exec(select(model)).all():
            content = getattr(row, "content", None)
            if not isinstance(content, str):
                continue
            updated, row_changed = _replace_in_value(content, replacements)
            if row_changed:
                row.content = updated
                session.add(row)
                count += 1
        if count:
            changed[label] = count
    links_count = 0
    for row in session.exec(select(FriendLink)).all():
        if not row.avatar_url:
            continue
        updated, row_changed = _replace_in_value(row.avatar_url, replacements)
        if row_changed:
            row.avatar_url = updated
            session.add(row)
            links_count += 1
    if links_count:
        changed["friend_links"] = links_count
    settings_count = 0
    for row in session.exec(select(SiteSetting)).all():
        updated, row_changed = _replace_in_value(row.value, replacements)
        if row_changed:
            row.value = updated
            session.add(row)
            settings_count += 1
    if settings_count:
        changed["site_settings"] = settings_count
    return changed


def _upload_one(item: dict[str, Any]) -> dict[str, Any]:
    bucket = oss_bucket()
    key = item["storage_key"]
    original_key = oss_object_key(key)
    thumb_key = oss_thumbnail_object_key(key)
    bucket.put_object(
        original_key, item["original_bytes"], headers=dict(OSS_OBJECT_HEADERS)
    )
    bucket.put_object(
        thumb_key, item["thumbnail_bytes"], headers=dict(OSS_OBJECT_HEADERS)
    )
    original_head = bucket.head_object(original_key)
    thumb_head = bucket.head_object(thumb_key)
    if original_head.content_length != item["original_size"]:
        raise RuntimeError(f"original size mismatch for {key}")
    if thumb_head.content_length != item["thumbnail_size"]:
        raise RuntimeError(f"thumbnail size mismatch for {key}")
    return item


def main() -> None:
    args = build_parser().parse_args()
    if settings.MEDIA_STORAGE != "oss":
        raise SystemExit("MEDIA_STORAGE must be set to 'oss' before running this script.")
    if args.delete_local and not args.apply:
        raise SystemExit("--delete-local requires --apply.")
    prepared: list[dict[str, Any]] = []
    failures: list[str] = []
    with Session(engine) as session:
        media_rows = session.exec(select(Media).order_by(Media.created_at)).all()
        for media in media_rows:
            key = media.storage_key
            original_file = media_path(key)
            thumb_file = thumbnail_path(key)
            if not original_file.exists():
                failures.append(f"缺少本地原图: {key}")
                continue
            if not thumb_file.exists():
                failures.append(f"缺少本地缩略图: {key}")
                continue
            original_bytes = original_file.read_bytes()
            thumb_bytes = thumb_file.read_bytes()
            prepared.append(
                {
                    "storage_key": key,
                    "original_bytes": original_bytes,
                    "thumbnail_bytes": thumb_bytes,
                    "original_size": len(original_bytes),
                    "thumbnail_size": len(thumb_bytes),
                }
            )
            if not args.apply:
                print(
                    f"{key} ({len(original_bytes) / 1024:.0f} KB + "
                    f"{len(thumb_bytes) / 1024:.0f} KB) -> "
                    f"{media_url(key)}"
                )
        if failures:
            print("预检查失败，未做任何修改：")
            for failure in failures:
                print(" -", failure)
            raise SystemExit(1)
        total_original = sum(item["original_size"] for item in prepared)
        total_thumb = sum(item["thumbnail_size"] for item in prepared)
        print(
            f"共 {len(prepared)} 条媒体：原图 {total_original / 1048576:.1f} MB + "
            f"缩略图 {total_thumb / 1048576:.1f} MB"
        )
        if not args.apply:
            print("预览（未修改）；加 --apply 执行上传与引用重写")
            return
        uploaded = 0
        with ThreadPoolExecutor(max_workers=max(1, args.workers)) as pool:
            futures = {pool.submit(_upload_one, item): item for item in prepared}
            for future in as_completed(futures):
                item = futures[future]
                try:
                    future.result()
                except Exception as exc:
                    failures.append(f"{item['storage_key']}: {exc}")
                    continue
                uploaded += 1
                print(f"[{uploaded}/{len(prepared)}] {item['storage_key']} 已上传并校验")
        if failures:
            print("上传过程中出现错误，未修改数据库/本地文件：")
            for failure in failures:
                print(" -", failure)
            raise SystemExit(1)
        changed = _rewrite_references(session, [item["storage_key"] for item in prepared])
        session.commit()
        print("数据库引用重写:", changed or "无")
    if args.delete_local:
        deleted = 0
        for item in prepared:
            key = item["storage_key"]
            for path in (media_path(key), thumbnail_path(key)):
                try:
                    path.unlink(missing_ok=True)
                    deleted += 1
                except OSError as exc:
                    print(f"删除本地文件失败 {path}: {exc}")
        print(f"已删除本地文件 {deleted} 个")
    mode = "已应用"
    print(
        f"{mode}: 上传 {len(prepared)} 张媒体（{len(prepared) * 2} 个对象），"
        f"共 {total_original / 1048576:.1f} MB + {total_thumb / 1048576:.1f} MB"
    )


if __name__ == "__main__":
    main()
