import uuid
from typing import Annotated

from fastapi import APIRouter, HTTPException, Query, status

from app import crud
from app.api.deps import CurrentUser, SessionDep
from app.models import (
    Notification,
    NotificationListResponse,
    NotificationPublic,
    ReadAllResponse,
    UnreadCountResponse,
)

router = APIRouter(prefix="/notifications", tags=["notifications"])


def _to_public(notification: Notification) -> NotificationPublic:
    return NotificationPublic(
        id=notification.id,
        type=notification.type,
        title=notification.title,
        content=notification.content,
        link=notification.link,
        details=notification.details,
        is_read=notification.is_read,
        read_at=notification.read_at,
        created_at=notification.created_at,
    )


@router.get("")
def list_notifications(
    _current_user: CurrentUser,
    session: SessionDep,
    unread_only: bool = False,
    limit: Annotated[int, Query(ge=1, le=100)] = 20,
    offset: Annotated[int, Query(ge=0)] = 0,
) -> NotificationListResponse:
    items, total = crud.list_notifications(
        session, unread_only=unread_only, limit=limit, offset=offset
    )
    return NotificationListResponse(
        items=[_to_public(item) for item in items],
        total=total,
        unread_count=crud.get_unread_notification_count(session),
    )


@router.get("/unread-count")
def get_unread_count(
    _current_user: CurrentUser, session: SessionDep
) -> UnreadCountResponse:
    return UnreadCountResponse(count=crud.get_unread_notification_count(session))


@router.post("/read-all")
def read_all_notifications(
    _current_user: CurrentUser, session: SessionDep
) -> ReadAllResponse:
    return ReadAllResponse(updated=crud.mark_all_notifications_read(session))


@router.post("/{notification_id}/read")
def read_notification(
    notification_id: uuid.UUID, _current_user: CurrentUser, session: SessionDep
) -> NotificationPublic:
    notification = crud.mark_notification_read(session, notification_id)
    if notification is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="Notification not found"
        )
    return _to_public(notification)


@router.delete("/{notification_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_notification(
    notification_id: uuid.UUID, _current_user: CurrentUser, session: SessionDep
) -> None:
    if not crud.delete_notification(session, notification_id):
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="Notification not found"
        )
