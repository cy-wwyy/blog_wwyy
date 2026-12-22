"""Convert existing media originals to compressed WebP files.

Usage (from the backend directory):
    uv run python -m scripts.convert_media_to_webp          # dry run
    uv run python -m scripts.convert_media_to_webp --apply

Each stored original is replaced by a WebP file (max edge 2560, quality 80,
metadata stripped), its storage key is renamed to ``<hex>.webp``, the media
row is updated and stored references to the old file name are rewritten.
"""

from __future__ import annotations

import argparse
from pathlib import Path
from typing import Any

from sqlmodel import Session, select

from app.core.db import engine
from app.core.media import (
    encode_webp,
    media_path,
    write_thumbnail_from_bytes,
)
from app.models import FriendLink, Media, Memo, Page, Post, SiteSetting


def build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(
        prog="convert_media_to_webp",
        description="Convert existing media originals to compressed WebP files.",
    )
    parser.add_argument(
        "--apply",
        action="store_true",
        help="Write changes; without this flag the script only prints a preview.",
    )
    return parser


def _replace_in_value(value: Any, old: str, new: str) -> tuple[Any, bool]:
    if isinstance(value, str):
        if old in value:
            return value.replace(old, new), True
        return value, False
    if isinstance(value, dict):
        changed = False
        result: dict[Any, Any] = {}
        for key, item in value.items():
            new_key = key.replace(old, new) if isinstance(key, str) else key
            if new_key != key:
                changed = True
            updated, item_changed = _replace_in_value(item, old, new)
            result[new_key] = updated
            changed = changed or item_changed
        return result, changed
    if isinstance(value, list):
        changed = False
        result_list: list[Any] = []
        for item in value:
            updated, item_changed = _replace_in_value(item, old, new)
            result_list.append(updated)
            changed = changed or item_changed
        return result_list, changed
    return value, False


def _rewrite_references(session: Session, old_key: str, new_key: str) -> int:
    changed = 0
    for row in session.exec(select(Post)).all():
        if row.content and old_key in row.content:
            row.content = row.content.replace(old_key, new_key)
            session.add(row)
            changed += 1
    for row in session.exec(select(Page)).all():
        if row.content and old_key in row.content:
            row.content = row.content.replace(old_key, new_key)
            session.add(row)
            changed += 1
    for row in session.exec(select(Memo)).all():
        if row.content and old_key in row.content:
            row.content = row.content.replace(old_key, new_key)
            session.add(row)
            changed += 1
    for row in session.exec(select(FriendLink)).all():
        if row.avatar_url and old_key in row.avatar_url:
            row.avatar_url = row.avatar_url.replace(old_key, new_key)
            session.add(row)
            changed += 1
    for row in session.exec(select(SiteSetting)).all():
        updated, setting_changed = _replace_in_value(row.value, old_key, new_key)
        if setting_changed:
            row.value = updated
            session.add(row)
            changed += 1
    return changed


def main() -> None:
    args = build_parser().parse_args()
    total_before = 0
    total_after = 0
    converted = 0
    skipped = 0
    with Session(engine) as session:
        media_rows = session.exec(select(Media).order_by(Media.created_at)).all()
        for media in media_rows:
            old_key = media.storage_key
            old_path = media_path(old_key)
            if not old_path.exists():
                print(f"跳过（文件不存在）: {old_key}")
                skipped += 1
                continue
            if old_key.lower().endswith(".webp") and media.mime_type == "image/webp":
                print(f"跳过（已是 WebP）: {old_key}")
                skipped += 1
                continue
            before = old_path.stat().st_size
            try:
                webp_bytes, width, height = encode_webp(old_path.read_bytes())
            except ValueError as exc:
                print(f"跳过（转换失败: {exc}）: {old_key}")
                skipped += 1
                continue
            after = len(webp_bytes)
            new_key = f"{Path(old_key).stem}.webp"
            total_before += before
            total_after += after
            converted += 1
            print(
                f"{old_key} ({before / 1024:.0f} KB, "
                f"{media.width}x{media.height}) -> {new_key} "
                f"({after / 1024:.0f} KB, {width}x{height})"
            )
            if not args.apply:
                continue
            new_path = media_path(new_key)
            new_path.write_bytes(webp_bytes)
            try:
                write_thumbnail_from_bytes(webp_bytes, new_key)
            except Exception as exc:
                print(f"  缩略图生成失败: {exc}")
            media.storage_key = new_key
            media.mime_type = "image/webp"
            media.size_bytes = after
            media.width = width
            media.height = height
            session.add(media)
            refs = _rewrite_references(session, old_key, new_key)
            session.commit()
            if new_path != old_path:
                old_path.unlink(missing_ok=True)
            if refs:
                print(f"  已重写 {refs} 处引用")
    mode = "已应用" if args.apply else "预览（未修改，加 --apply 执行）"
    print(
        f"{mode}: 转换 {converted} 张，跳过 {skipped} 张，"
        f"{total_before / 1048576:.1f} MB -> {total_after / 1048576:.1f} MB"
    )


if __name__ == "__main__":
    main()
