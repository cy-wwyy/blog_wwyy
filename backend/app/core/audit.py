"""Persist admin/auth action audit logs."""

from __future__ import annotations

import logging
import uuid

from sqlmodel import Session

from app.core.db import engine
from app.models import AuditLog

logger = logging.getLogger(__name__)


def _truncate(value: str | None, limit: int) -> str | None:
    if not value:
        return None
    return value[:limit]


def record_audit(
    *,
    user_id: uuid.UUID | None,
    username: str | None,
    method: str,
    path: str,
    query: str | None,
    status_code: int,
    ip: str | None,
    user_agent: str | None,
) -> None:
    try:
        with Session(engine) as session:
            session.add(
                AuditLog(
                    user_id=user_id,
                    username=_truncate(username, 100),
                    method=_truncate(method, 10) or "UNKNOWN",
                    path=_truncate(path, 500) or "/",
                    query=_truncate(query, 500),
                    status_code=status_code,
                    ip=_truncate(ip, 100),
                    user_agent=_truncate(user_agent, 500),
                )
            )
            session.commit()
    except Exception:
        logger.warning("Failed to record audit log for %s %s", method, path, exc_info=True)
