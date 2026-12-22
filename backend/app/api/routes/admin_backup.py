"""Admin data export: JSON backup and Markdown archive."""

from __future__ import annotations

import io
import json
import re
import uuid
import zipfile
from typing import Any

from fastapi import APIRouter, HTTPException, Response, status
from fastapi.encoders import jsonable_encoder
from sqlmodel import col, select

from app.api.deps import CurrentUser, SessionDep
from app.core.backup import (
    build_backup_data,
    create_backup_snapshot,
    import_backup_data,
)
from app.core.time import shanghai_today
from app.models import (
    BackupImportRequest,
    BackupImportResponse,
    BackupSnapshot,
    BackupSnapshotListResponse,
    BackupSnapshotPublic,
    Category,
    Memo,
    Page,
    Post,
    PostTag,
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


def _snapshot_public(snapshot: BackupSnapshot) -> BackupSnapshotPublic:
    return BackupSnapshotPublic(
        id=snapshot.id,
        filename=snapshot.filename,
        size_bytes=snapshot.size_bytes,
        trigger=snapshot.trigger,
        created_at=snapshot.created_at,
    )


@router.get("/export.json")
def export_json(_current_user: CurrentUser, session: SessionDep) -> Response:
    data = build_backup_data(session)
    filename = f"blog-wwyy-backup-{shanghai_today().strftime('%Y%m%d')}.json"
    return Response(
        content=json.dumps(jsonable_encoder(data), ensure_ascii=False, indent=2),
        media_type="application/json; charset=utf-8",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )


@router.post("/import")
def import_backup(
    payload: BackupImportRequest,
    current_user: CurrentUser,
    session: SessionDep,
) -> BackupImportResponse:
    try:
        imported = import_backup_data(
            session,
            payload.data,
            mode=payload.mode,
            current_user_id=current_user.id,
        )
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc
    except Exception as exc:
        raise HTTPException(
            status_code=422, detail="导入失败，备份文件可能损坏或与当前版本不兼容"
        ) from exc
    return BackupImportResponse(mode=payload.mode, imported=imported)


@router.get("/snapshots")
def list_backup_snapshots(
    _current_user: CurrentUser, session: SessionDep
) -> BackupSnapshotListResponse:
    rows = list(
        session.exec(
            select(BackupSnapshot).order_by(
                col(BackupSnapshot.created_at).desc(),
                col(BackupSnapshot.id).desc(),
            )
        ).all()
    )
    return BackupSnapshotListResponse(
        items=[_snapshot_public(row) for row in rows], total=len(rows)
    )


@router.post("/snapshots", status_code=status.HTTP_201_CREATED)
def create_snapshot_route(
    _current_user: CurrentUser, session: SessionDep
) -> BackupSnapshotPublic:
    snapshot = create_backup_snapshot(session, trigger="manual")
    return _snapshot_public(snapshot)


@router.get("/snapshots/{snapshot_id}/download")
def download_backup_snapshot(
    snapshot_id: uuid.UUID, _current_user: CurrentUser, session: SessionDep
) -> Response:
    snapshot = session.get(BackupSnapshot, snapshot_id)
    if snapshot is None:
        raise HTTPException(status_code=404, detail="备份快照不存在")
    content = json.dumps(snapshot.content, ensure_ascii=False, indent=2)
    return Response(
        content=content,
        media_type="application/json; charset=utf-8",
        headers={
            "Content-Disposition": f'attachment; filename="{snapshot.filename}"'
        },
    )


@router.delete("/snapshots/{snapshot_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_backup_snapshot(
    snapshot_id: uuid.UUID, _current_user: CurrentUser, session: SessionDep
) -> None:
    snapshot = session.get(BackupSnapshot, snapshot_id)
    if snapshot is None:
        raise HTTPException(status_code=404, detail="备份快照不存在")
    session.delete(snapshot)
    session.commit()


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
