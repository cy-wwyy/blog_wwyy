"""Admin management of email subscribers."""

from __future__ import annotations

import uuid
from typing import Annotated

from fastapi import APIRouter, HTTPException, Query, status
from sqlalchemy import func
from sqlmodel import col, select

from app.api.deps import CurrentUser, SessionDep
from app.models import (
    Subscriber,
    SubscriberAdminRead,
    SubscriberListResponse,
    SubscriberStatus,
)

router = APIRouter(prefix="/subscribers", tags=["admin-subscribers"])


@router.get("")
def list_subscribers(
    _current_user: CurrentUser,
    session: SessionDep,
    status_filter: Annotated[SubscriberStatus | None, Query(alias="status")] = None,
    q: Annotated[str | None, Query(max_length=100)] = None,
    page: Annotated[int, Query(ge=1)] = 1,
    page_size: Annotated[int, Query(ge=1, le=100)] = 20,
) -> SubscriberListResponse:
    conditions = []
    if status_filter is not None:
        conditions.append(col(Subscriber.status) == status_filter.value)
    if q and q.strip():
        escaped = q.strip().replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_")
        conditions.append(col(Subscriber.email).ilike(f"%{escaped}%", escape="\\"))
    statement = select(Subscriber)
    count_statement = select(func.count()).select_from(Subscriber)
    for condition in conditions:
        statement = statement.where(condition)
        count_statement = count_statement.where(condition)
    total = int(session.exec(count_statement).one())
    rows = list(
        session.exec(
            statement.order_by(col(Subscriber.created_at).desc(), col(Subscriber.id).desc())
            .offset((page - 1) * page_size)
            .limit(page_size)
        ).all()
    )
    return SubscriberListResponse(
        items=[
            SubscriberAdminRead(
                id=row.id,
                email=row.email,
                status=SubscriberStatus(row.status),
                created_at=row.created_at,
                confirmed_at=row.confirmed_at,
            )
            for row in rows
        ],
        total=total,
        page=page,
        page_size=page_size,
        pages=max(1, -(-total // page_size)),
    )


@router.delete("/{subscriber_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_subscriber(
    subscriber_id: uuid.UUID, _current_user: CurrentUser, session: SessionDep
) -> None:
    subscriber = session.get(Subscriber, subscriber_id)
    if subscriber is None:
        raise HTTPException(status_code=404, detail="订阅者不存在")
    session.delete(subscriber)
    session.commit()
