"""Admin version history for pages, memos, albums and shelf items."""

from __future__ import annotations

import uuid

from fastapi import APIRouter, HTTPException, status
from sqlmodel import col, select

from app.api.deps import CurrentUser, SessionDep
from app.core.revisions import (
    ENTITY_MODELS,
    prune_revisions,
    record_snapshot,
    restore_snapshot,
    snapshot_of,
)
from app.models import (
    ContentRevision,
    ContentRevisionListResponse,
    ContentRevisionPublic,
    RevisionRestoreResponse,
)

router = APIRouter(prefix="/revisions", tags=["admin-revisions"])


def _model_for(entity_type: str):
    model = ENTITY_MODELS.get(entity_type)
    if model is None:
        raise HTTPException(status_code=404, detail="不支持的版本历史类型")
    return model


def _to_public(revision: ContentRevision) -> ContentRevisionPublic:
    return ContentRevisionPublic(
        id=revision.id,
        entity_type=revision.entity_type,
        entity_id=revision.entity_id,
        snapshot=revision.snapshot,
        created_at=revision.created_at,
    )


@router.get("/{entity_type}/{entity_id}")
def list_revisions(
    entity_type: str,
    entity_id: uuid.UUID,
    _current_user: CurrentUser,
    session: SessionDep,
) -> ContentRevisionListResponse:
    model = _model_for(entity_type)
    if session.get(model, entity_id) is None:
        raise HTTPException(status_code=404, detail="内容不存在")
    rows = list(
        session.exec(
            select(ContentRevision)
            .where(
                col(ContentRevision.entity_type) == entity_type,
                col(ContentRevision.entity_id) == entity_id,
            )
            .order_by(
                col(ContentRevision.created_at).desc(),
                col(ContentRevision.id).desc(),
            )
        ).all()
    )
    return ContentRevisionListResponse(
        items=[_to_public(row) for row in rows], total=len(rows)
    )


@router.post("/{entity_type}/{entity_id}/{revision_id}/restore")
def restore_revision(
    entity_type: str,
    entity_id: uuid.UUID,
    revision_id: uuid.UUID,
    _current_user: CurrentUser,
    session: SessionDep,
) -> RevisionRestoreResponse:
    model = _model_for(entity_type)
    entity = session.get(model, entity_id)
    if entity is None:
        raise HTTPException(status_code=404, detail="内容不存在")
    revision = session.get(ContentRevision, revision_id)
    if (
        revision is None
        or revision.entity_type != entity_type
        or revision.entity_id != entity_id
    ):
        raise HTTPException(status_code=404, detail="历史版本不存在")
    before_snapshot = snapshot_of(session, entity_type, entity)
    try:
        restore_snapshot(session, entity_type, entity, revision.snapshot)
    except ValueError as exc:
        session.rollback()
        raise HTTPException(status_code=422, detail=str(exc)) from exc
    record_snapshot(session, entity_type, entity_id, before_snapshot)
    session.add(entity)
    session.commit()
    prune_revisions(session, entity_type, entity_id)
    return RevisionRestoreResponse(entity_type=entity_type, entity_id=entity_id)


@router.delete(
    "/{entity_type}/{entity_id}/{revision_id}",
    status_code=status.HTTP_204_NO_CONTENT,
)
def delete_revision(
    entity_type: str,
    entity_id: uuid.UUID,
    revision_id: uuid.UUID,
    _current_user: CurrentUser,
    session: SessionDep,
) -> None:
    revision = session.get(ContentRevision, revision_id)
    if (
        revision is None
        or revision.entity_type != entity_type
        or revision.entity_id != entity_id
    ):
        raise HTTPException(status_code=404, detail="历史版本不存在")
    session.delete(revision)
    session.commit()
