"""Admin CRUD for 301/302 redirect rules."""

from __future__ import annotations

import uuid
from typing import Annotated
from urllib.parse import urlsplit

from fastapi import APIRouter, HTTPException, Query, status
from sqlalchemy import func, or_
from sqlmodel import col, select

from app.api.deps import CurrentUser, SessionDep
from app.models import (
    RedirectAdminRead,
    RedirectCreate,
    RedirectListResponse,
    RedirectRule,
    RedirectUpdate,
)

router = APIRouter(prefix="/redirects", tags=["admin-redirects"])


def _normalize_source(value: str) -> str:
    path = value.strip()
    if not path:
        raise HTTPException(status_code=422, detail="源路径不能为空")
    if any(char.isspace() for char in path):
        raise HTTPException(status_code=422, detail="源路径不能包含空白字符")
    if "://" in path or not path.startswith("/"):
        raise HTTPException(status_code=422, detail="源路径必须以 / 开头")
    if len(path) > 500:
        raise HTTPException(status_code=422, detail="源路径过长")
    return path


def _validate_target(value: str) -> str:
    target = value.strip()
    if not target:
        raise HTTPException(status_code=422, detail="目标地址不能为空")
    if target.startswith("/"):
        return target
    parsed = urlsplit(target)
    if parsed.scheme not in {"http", "https"} or not parsed.netloc:
        raise HTTPException(status_code=422, detail="目标地址必须是站内路径或 http(s) 链接")
    if len(target) > 500:
        raise HTTPException(status_code=422, detail="目标地址过长")
    return target


def _ensure_source_free(
    session: SessionDep, source_path: str, *, exclude_id: uuid.UUID | None = None
) -> None:
    statement = select(RedirectRule).where(col(RedirectRule.source_path) == source_path)
    if exclude_id is not None:
        statement = statement.where(col(RedirectRule.id) != exclude_id)
    if session.exec(statement).first() is not None:
        raise HTTPException(status_code=409, detail="该源路径已存在重定向规则")


def _to_read(rule: RedirectRule) -> RedirectAdminRead:
    return RedirectAdminRead(
        id=rule.id,
        source_path=rule.source_path,
        target_url=rule.target_url,
        status_code=rule.status_code,
        hits=rule.hits,
        created_at=rule.created_at,
        updated_at=rule.updated_at,
    )


@router.get("")
def list_redirects(
    _current_user: CurrentUser,
    session: SessionDep,
    q: Annotated[str | None, Query(max_length=200)] = None,
    page: Annotated[int, Query(ge=1)] = 1,
    page_size: Annotated[int, Query(ge=1, le=100)] = 20,
) -> RedirectListResponse:
    conditions = []
    if q and q.strip():
        escaped = q.strip().replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_")
        pattern = f"%{escaped}%"
        conditions.append(
            or_(
                col(RedirectRule.source_path).ilike(pattern, escape="\\"),
                col(RedirectRule.target_url).ilike(pattern, escape="\\"),
            )
        )
    statement = select(RedirectRule)
    count_statement = select(func.count()).select_from(RedirectRule)
    for condition in conditions:
        statement = statement.where(condition)
        count_statement = count_statement.where(condition)
    total = int(session.exec(count_statement).one())
    rows = list(
        session.exec(
            statement.order_by(col(RedirectRule.created_at).desc(), col(RedirectRule.id).desc())
            .offset((page - 1) * page_size)
            .limit(page_size)
        ).all()
    )
    return RedirectListResponse(
        items=[_to_read(row) for row in rows],
        total=total,
        page=page,
        page_size=page_size,
        pages=max(1, -(-total // page_size)),
    )


@router.post("", status_code=status.HTTP_201_CREATED)
def create_redirect(
    payload: RedirectCreate,
    _current_user: CurrentUser,
    session: SessionDep,
) -> RedirectAdminRead:
    source_path = _normalize_source(payload.source_path)
    target_url = _validate_target(payload.target_url)
    _ensure_source_free(session, source_path)
    rule = RedirectRule(
        source_path=source_path,
        target_url=target_url,
        status_code=payload.status_code,
    )
    session.add(rule)
    session.commit()
    session.refresh(rule)
    return _to_read(rule)


@router.patch("/{redirect_id}")
def update_redirect(
    redirect_id: uuid.UUID,
    payload: RedirectUpdate,
    _current_user: CurrentUser,
    session: SessionDep,
) -> RedirectAdminRead:
    rule = session.get(RedirectRule, redirect_id)
    if rule is None:
        raise HTTPException(status_code=404, detail="重定向规则不存在")
    fields = payload.model_fields_set
    if "source_path" in fields and payload.source_path is not None:
        source_path = _normalize_source(payload.source_path)
        _ensure_source_free(session, source_path, exclude_id=redirect_id)
        rule.source_path = source_path
    if "target_url" in fields and payload.target_url is not None:
        rule.target_url = _validate_target(payload.target_url)
    if "status_code" in fields and payload.status_code is not None:
        rule.status_code = payload.status_code
    session.add(rule)
    session.commit()
    session.refresh(rule)
    return _to_read(rule)


@router.delete("/{redirect_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_redirect(
    redirect_id: uuid.UUID, _current_user: CurrentUser, session: SessionDep
) -> None:
    rule = session.get(RedirectRule, redirect_id)
    if rule is None:
        raise HTTPException(status_code=404, detail="重定向规则不存在")
    session.delete(rule)
    session.commit()
