"""Backup export/import helpers and scheduled snapshot generation."""

from __future__ import annotations

import json
import logging
import threading
import uuid
from datetime import UTC, date, datetime
from typing import Any

from fastapi.encoders import jsonable_encoder
from sqlalchemy import Date, DateTime, Uuid
from sqlmodel import Session, col, delete, select

from app.core.config import settings
from app.core.db import engine
from app.models import (
    Album,
    AlbumPhoto,
    BackupSnapshot,
    Category,
    Comment,
    Footprint,
    FootprintPhoto,
    GuestbookMessage,
    Journey,
    Media,
    Memo,
    Page,
    Post,
    PostRevision,
    PostTag,
    ShelfItem,
    SiteSetting,
    Subscriber,
    Tag,
    User,
    utc_now,
)

logger = logging.getLogger(__name__)


def _row_dict(obj: Any, *, exclude: set[str] | None = None) -> dict[str, Any]:
    excluded = exclude or set()
    table = obj.__table__
    return {
        column.name: getattr(obj, column.name)
        for column in table.columns
        if column.name not in excluded
    }


def build_backup_data(session: Session) -> dict[str, Any]:
    settings_rows = session.exec(select(SiteSetting)).all()
    return {
        "exported_at": datetime.now(UTC).isoformat(),
        "site_settings": {row.key: row.value for row in settings_rows},
        "categories": [_row_dict(item) for item in session.exec(select(Category)).all()],
        "tags": [_row_dict(item) for item in session.exec(select(Tag)).all()],
        "posts": [
            _row_dict(post, exclude={"password_hash"})
            for post in session.exec(
                select(Post).order_by(col(Post.published_at).nulls_last())
            ).all()
        ],
        "post_tags": [_row_dict(item) for item in session.exec(select(PostTag)).all()],
        "post_revisions": [
            _row_dict(item) for item in session.exec(select(PostRevision)).all()
        ],
        "pages": [_row_dict(item) for item in session.exec(select(Page)).all()],
        "memos": [_row_dict(item) for item in session.exec(select(Memo)).all()],
        "shelf_items": [
            _row_dict(item) for item in session.exec(select(ShelfItem)).all()
        ],
        "comments": [_row_dict(item) for item in session.exec(select(Comment)).all()],
        "guestbook_messages": [
            _row_dict(item) for item in session.exec(select(GuestbookMessage)).all()
        ],
        "media": [_row_dict(item) for item in session.exec(select(Media)).all()],
        "albums": [_row_dict(item) for item in session.exec(select(Album)).all()],
        "album_photos": [
            _row_dict(item) for item in session.exec(select(AlbumPhoto)).all()
        ],
        "journeys": [_row_dict(item) for item in session.exec(select(Journey)).all()],
        "footprints": [_row_dict(item) for item in session.exec(select(Footprint)).all()],
        "footprint_photos": [
            _row_dict(item) for item in session.exec(select(FootprintPhoto)).all()
        ],
        "subscribers": [_row_dict(item) for item in session.exec(select(Subscriber)).all()],
    }


def _coerce_value(column_type: Any, value: Any) -> Any:
    if value is None:
        return None
    if isinstance(column_type, Uuid):
        return uuid.UUID(str(value))
    if isinstance(column_type, DateTime):
        parsed = str(value)
        if parsed.endswith("Z"):
            parsed = parsed[:-1] + "+00:00"
        return datetime.fromisoformat(parsed)
    if isinstance(column_type, Date):
        return date.fromisoformat(str(value)[:10])
    return value


def _row_to_model(
    model: type,
    row: dict[str, Any],
    *,
    overrides: dict[str, Any] | None = None,
) -> Any:
    model_any: Any = model
    table = model_any.__table__
    override_map = overrides or {}
    values: dict[str, Any] = {}
    for column in table.columns:
        if column.name in override_map:
            values[column.name] = override_map[column.name]
            continue
        if column.name not in row:
            continue
        values[column.name] = _coerce_value(column.type, row[column.name])
    return model(**values)


def _sorted_categories(rows: list[dict[str, Any]]) -> list[dict[str, Any]]:
    by_id = {str(row.get("id")): row for row in rows}
    ordered: list[dict[str, Any]] = []
    seen: set[str] = set()

    def visit(row: dict[str, Any]) -> None:
        row_id = str(row.get("id"))
        if row_id in seen:
            return
        parent_id = row.get("parent_id")
        if parent_id and str(parent_id) in by_id:
            visit(by_id[str(parent_id)])
        seen.add(row_id)
        ordered.append(row)

    for row in rows:
        visit(row)
    return ordered


def _sorted_comments(rows: list[dict[str, Any]]) -> list[dict[str, Any]]:
    by_id = {str(row.get("id")): row for row in rows}
    ordered: list[dict[str, Any]] = []
    seen: set[str] = set()

    def visit(row: dict[str, Any]) -> None:
        row_id = str(row.get("id"))
        if row_id in seen:
            return
        parent_id = row.get("parent_id")
        if parent_id and str(parent_id) in by_id:
            visit(by_id[str(parent_id)])
        seen.add(row_id)
        ordered.append(row)

    for row in rows:
        visit(row)
    return ordered


REPLACE_DELETE_MODELS: list[type] = [
    FootprintPhoto,
    Footprint,
    Journey,
    AlbumPhoto,
    Album,
    PostRevision,
    PostTag,
    Comment,
    GuestbookMessage,
    ShelfItem,
    Memo,
    Page,
    Post,
    Category,
    Tag,
    Media,
    Subscriber,
    SiteSetting,
]


def import_backup_data(
    session: Session,
    data: dict[str, Any],
    *,
    mode: str,
    current_user_id: uuid.UUID | None = None,
) -> dict[str, int]:
    if not isinstance(data, dict):
        raise ValueError("备份文件格式不正确")
    if mode not in {"merge", "replace"}:
        raise ValueError("不支持的导入模式")
    if not any(key in data for key in ("posts", "pages", "memos", "categories", "tags")):
        raise ValueError("备份文件缺少内容数据")

    user_ids = {str(value) for value in session.exec(select(User.id)).all()}
    fallback_user = str(current_user_id) if current_user_id else None
    if fallback_user is None and user_ids:
        fallback_user = next(iter(user_ids))

    def resolve_user(value: Any) -> uuid.UUID:
        text = str(value) if value is not None else ""
        if text and text in user_ids:
            return uuid.UUID(text)
        if fallback_user is None:
            raise ValueError("没有可用的用户来关联数据")
        return uuid.UUID(fallback_user)

    try:
        if mode == "replace":
            for model in REPLACE_DELETE_MODELS:
                session.exec(delete(model))
            session.flush()

        counts: dict[str, int] = {}

        # Categories/tags/media first because posts reference them.
        category_rows = _sorted_categories(list(data.get("categories") or []))
        if category_rows:
            for row in category_rows:
                session.merge(_row_to_model(Category, row))
            counts["categories"] = len(category_rows)

        for key, model in (("tags", Tag), ("media", Media)):
            rows = list(data.get(key) or [])
            for row in rows:
                overrides = {}
                if model is Media:
                    overrides["uploader_id"] = resolve_user(row.get("uploader_id"))
                session.merge(_row_to_model(model, row, overrides=overrides))
            if key in data:
                counts[key] = len(rows)

        for key, model in (("pages", Page), ("memos", Memo)):
            rows = list(data.get(key) or [])
            for row in rows:
                session.merge(_row_to_model(model, row))
            if key in data:
                counts[key] = len(rows)

        shelf_rows = list(data.get("shelf_items") or [])
        for row in shelf_rows:
            session.merge(_row_to_model(ShelfItem, row))
        if "shelf_items" in data:
            counts["shelf_items"] = len(shelf_rows)

        post_rows = list(data.get("posts") or [])
        for row in post_rows:
            overrides: dict[str, Any] = {"author_id": resolve_user(row.get("author_id"))}
            data_for_model = dict(row)
            if mode == "merge" and "password_hash" not in data_for_model:
                existing = session.get(Post, uuid.UUID(str(row.get("id"))))
                if existing is not None and existing.password_hash:
                    overrides["password_hash"] = existing.password_hash
            session.merge(_row_to_model(Post, data_for_model, overrides=overrides))
        if "posts" in data:
            counts["posts"] = len(post_rows)

        for key, model in (
            ("post_tags", PostTag),
            ("post_revisions", PostRevision),
        ):
            rows = list(data.get(key) or [])
            for row in rows:
                session.merge(_row_to_model(model, row))
            if key in data:
                counts[key] = len(rows)

        comment_rows = _sorted_comments(list(data.get("comments") or []))
        for row in comment_rows:
            session.merge(_row_to_model(Comment, row))
        if "comments" in data:
            counts["comments"] = len(comment_rows)

        guestbook_rows = list(data.get("guestbook_messages") or [])
        for row in guestbook_rows:
            session.merge(_row_to_model(GuestbookMessage, row))
        if "guestbook_messages" in data:
            counts["guestbook_messages"] = len(guestbook_rows)

        for key, model in (("albums", Album), ("album_photos", AlbumPhoto)):
            rows = list(data.get(key) or [])
            for row in rows:
                session.merge(_row_to_model(model, row))
            if key in data:
                counts[key] = len(rows)

        for key, model in (("journeys", Journey), ("footprints", Footprint)):
            rows = list(data.get(key) or [])
            for row in rows:
                session.merge(_row_to_model(model, row))
            if key in data:
                counts[key] = len(rows)

        footprint_photo_rows = list(data.get("footprint_photos") or [])
        for row in footprint_photo_rows:
            session.merge(_row_to_model(FootprintPhoto, row))
        if "footprint_photos" in data:
            counts["footprint_photos"] = len(footprint_photo_rows)

        subscriber_rows = list(data.get("subscribers") or [])
        for row in subscriber_rows:
            session.merge(_row_to_model(Subscriber, row))
        if "subscribers" in data:
            counts["subscribers"] = len(subscriber_rows)

        settings_map = data.get("site_settings")
        if isinstance(settings_map, dict):
            for key, value in settings_map.items():
                existing = session.get(SiteSetting, str(key))
                if existing is not None:
                    existing.value = value
                    if current_user_id is not None:
                        existing.updated_by = current_user_id
                    session.add(existing)
                else:
                    session.add(
                        SiteSetting(
                            key=str(key),
                            value=value,
                            updated_by=current_user_id,
                        )
                    )
            counts["site_settings"] = len(settings_map)

        session.commit()
        return counts
    except Exception:
        session.rollback()
        raise


def create_backup_snapshot(
    session: Session, *, trigger: str = "manual", keep: int | None = None
) -> BackupSnapshot:
    data = jsonable_encoder(build_backup_data(session))
    serialized = json.dumps(data, ensure_ascii=False)
    filename = f"blog-wwyy-snapshot-{datetime.now(UTC).strftime('%Y%m%d-%H%M%S')}.json"
    snapshot = BackupSnapshot(
        filename=filename,
        size_bytes=len(serialized.encode("utf-8")),
        trigger=trigger,
        content=data,
    )
    session.add(snapshot)
    session.commit()
    session.refresh(snapshot)
    keep_count = max(1, keep if keep is not None else settings.AUTO_BACKUP_KEEP)
    stale = session.exec(
        select(BackupSnapshot)
        .order_by(col(BackupSnapshot.created_at).desc(), col(BackupSnapshot.id).desc())
        .offset(keep_count)
    ).all()
    for old in stale:
        session.delete(old)
    if stale:
        session.commit()
    return snapshot


def _auto_backup_loop(stop_event: threading.Event) -> None:
    interval_seconds = max(0.01, float(settings.AUTO_BACKUP_INTERVAL_HOURS)) * 3600
    while not stop_event.wait(min(60.0, interval_seconds)):
        try:
            with Session(engine) as session:
                latest = session.exec(
                    select(BackupSnapshot)
                    .order_by(col(BackupSnapshot.created_at).desc())
                    .limit(1)
                ).first()
                latest_at = None
                if latest is not None:
                    latest_at = latest.created_at
                    if latest_at.tzinfo is None:
                        latest_at = latest_at.replace(tzinfo=UTC)
                due = latest_at is None or (
                    (utc_now() - latest_at).total_seconds() >= interval_seconds
                )
                if due:
                    create_backup_snapshot(session, trigger="auto")
        except Exception:
            logger.warning("Automatic backup snapshot failed", exc_info=True)


def start_backup_scheduler() -> threading.Event:
    stop_event = threading.Event()
    thread = threading.Thread(
        target=_auto_backup_loop, args=(stop_event,), daemon=True, name="auto-backup"
    )
    thread.start()
    return stop_event
