"""Admin audit log listing."""

from __future__ import annotations

from typing import Annotated

from fastapi import APIRouter, Query
from sqlalchemy import func, or_
from sqlmodel import col, select

from app.api.deps import CurrentUser, SessionDep
from app.models import AuditLog, AuditLogListResponse, AuditLogPublic

router = APIRouter(prefix="/audit", tags=["admin-audit"])


@router.get("")
def list_audit_logs(
    _current_user: CurrentUser,
    session: SessionDep,
    q: Annotated[str | None, Query(max_length=200)] = None,
    method: Annotated[str | None, Query(max_length=10)] = None,
    page: Annotated[int, Query(ge=1)] = 1,
    page_size: Annotated[int, Query(ge=1, le=100)] = 20,
) -> AuditLogListResponse:
    conditions = []
    if method and method.strip():
        conditions.append(col(AuditLog.method) == method.strip().upper())
    if q and q.strip():
        escaped = q.strip().replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_")
        pattern = f"%{escaped}%"
        conditions.append(
            or_(
                col(AuditLog.username).ilike(pattern, escape="\\"),
                col(AuditLog.path).ilike(pattern, escape="\\"),
                col(AuditLog.ip).ilike(pattern, escape="\\"),
                col(AuditLog.user_agent).ilike(pattern, escape="\\"),
            )
        )
    statement = select(AuditLog)
    count_statement = select(func.count()).select_from(AuditLog)
    for condition in conditions:
        statement = statement.where(condition)
        count_statement = count_statement.where(condition)
    total = int(session.exec(count_statement).one())
    rows = list(
        session.exec(
            statement.order_by(col(AuditLog.created_at).desc(), col(AuditLog.id).desc())
            .offset((page - 1) * page_size)
            .limit(page_size)
        ).all()
    )
    return AuditLogListResponse(
        items=[
            AuditLogPublic(
                id=row.id,
                user_id=row.user_id,
                username=row.username,
                method=row.method,
                path=row.path,
                query=row.query,
                status_code=row.status_code,
                ip=row.ip,
                user_agent=row.user_agent,
                created_at=row.created_at,
            )
            for row in rows
        ],
        total=total,
        page=page,
        page_size=page_size,
        pages=max(1, -(-total // page_size)),
    )
