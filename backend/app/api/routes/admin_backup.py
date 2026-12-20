"""Admin data export: JSON backup and Markdown archive."""

from __future__ import annotations

import io
import json
import re
import uuid
import zipfile
from datetime import UTC, datetime
from typing import Any

from fastapi import APIRouter, Response
from fastapi.encoders import jsonable_encoder
from sqlmodel import col, select

from app.api.deps import CurrentUser, SessionDep
from app.core.time import shanghai_today
from app.models import (
    Album,
    AlbumPhoto,
    Category,
    Comment,
    Footprint,
    FootprintPhoto,
    FriendLink,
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
    Tag,
)

router = APIRouter(prefix="/backup", tags=["admin-backup"])


def _row_dict(obj: Any, *, exclude: set[str] | None = None) -> dict:
    excluded = exclude or set()
    table = obj.__table__
    return {
        column.name: getattr(obj, column.name)
        for column in table.columns
        if column.name not in excluded
    }


def _safe_filename(value: str) -> str:
    cleaned = re.sub(r"[^a-zA-Z0-9._-]+", "-", value).strip("-.")
    return cleaned or "untitled"


def _yaml_str(value: str | None) -> str:
    return json.dumps(value or "", ensure_ascii=False)


@router.get("/export.json")
def export_json(_current_user: CurrentUser, session: SessionDep) -> Response:
    settings_rows = session.exec(select(SiteSetting)).all()
    data = {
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
        "friend_links": [
            _row_dict(item) for item in session.exec(select(FriendLink)).all()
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
    }
    filename = f"blog-wwyy-backup-{shanghai_today().strftime('%Y%m%d')}.json"
    return Response(
        content=json.dumps(jsonable_encoder(data), ensure_ascii=False, indent=2),
        media_type="application/json; charset=utf-8",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )


@router.get("/markdown.zip")
def export_markdown(_current_user: CurrentUser, session: SessionDep) -> Response:
    categories = {item.id: item for item in session.exec(select(Category)).all()}
    tags_map = {item.id: item for item in session.exec(select(Tag)).all()}
    post_tags: dict[uuid.UUID, list[str]] = {}
    for link in session.exec(select(PostTag)).all():
        tag = tags_map.get(link.tag_id)
        if tag is not None:
            post_tags.setdefault(link.post_id, []).append(tag.name)

    buffer = io.BytesIO()
    with zipfile.ZipFile(buffer, "w", zipfile.ZIP_DEFLATED) as archive:
        posts = session.exec(select(Post).order_by(col(Post.created_at))).all()
        for post in posts:
            category = categories.get(post.category_id) if post.category_id else None
            published_iso = post.published_at.isoformat() if post.published_at else ""
            updated_iso = post.updated_at.isoformat() if post.updated_at else ""
            lines = [
                "---",
                f"title: {_yaml_str(post.title)}",
                f"slug: {_yaml_str(post.slug)}",
                f"status: {post.status}",
                f"visibility: {post.visibility}",
                f"published_at: {_yaml_str(published_iso)}",
                f"updated_at: {_yaml_str(updated_iso)}",
                f"category: {_yaml_str(category.name if category else '')}",
                f"tags: {json.dumps(post_tags.get(post.id, []), ensure_ascii=False)}",
                f"summary: {_yaml_str(post.summary or '')}",
                "---",
                "",
            ]
            content = "\n".join(lines) + (post.content or "")
            archive.writestr(
                f"posts/{_safe_filename(post.slug)}.md", content.encode("utf-8")
            )
        pages = session.exec(select(Page).order_by(col(Page.created_at))).all()
        for page in pages:
            lines = [
                "---",
                f"title: {_yaml_str(page.title)}",
                f"slug: {_yaml_str(page.slug)}",
                f"is_published: {str(page.is_published).lower()}",
                "---",
                "",
            ]
            archive.writestr(
                f"pages/{_safe_filename(page.slug)}.md",
                ("\n".join(lines) + (page.content or "")).encode("utf-8"),
            )
        memos = session.exec(select(Memo).order_by(col(Memo.created_at))).all()
        if memos:
            memo_text = "\n\n---\n\n".join(
                f"## {memo.created_at.isoformat()}\n\n{memo.content}" for memo in memos
            )
            archive.writestr("memos.md", memo_text.encode("utf-8"))
        archive.writestr(
            "README.txt",
            "blog_wwyy Markdown export\n\n"
            "posts/ and pages/ contain one Markdown file per entry with front matter;\n"
            "memos.md aggregates all memos. Images are not included — export JSON or\n"
            "copy the uploads directory separately.\n",
        )
    filename = f"blog-wwyy-markdown-{shanghai_today().strftime('%Y%m%d')}.zip"
    return Response(
        content=buffer.getvalue(),
        media_type="application/zip",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )
