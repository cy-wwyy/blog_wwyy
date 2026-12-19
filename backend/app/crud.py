"""Database access functions."""

import uuid
from datetime import UTC, datetime
from typing import Any

from sqlalchemy import func
from sqlmodel import Session, col, select

from app.core.security import hash_session_token, verify_password
from app.models import AuthSession, Notification, User


def get_user_by_username(session: Session, username: str) -> User | None:
    return session.exec(select(User).where(User.username == username)).first()


def authenticate(session: Session, *, username: str, password: str) -> User | None:
    user = get_user_by_username(session, username)
    if user is None or not verify_password(password, user.password_hash):
        return None
    return user


def create_session(
    session: Session, *, user_id: uuid.UUID, token: str, expires_at: datetime
) -> AuthSession:
    auth_session = AuthSession(
        user_id=user_id,
        token_hash=hash_session_token(token),
        expires_at=expires_at,
    )
    session.add(auth_session)
    session.commit()
    session.refresh(auth_session)
    return auth_session


def get_user_by_session_token(session: Session, token: str) -> User | None:
    token_hash = hash_session_token(token)
    auth_session = session.exec(
        select(AuthSession).where(AuthSession.token_hash == token_hash)
    ).first()
    if auth_session is None:
        return None
    if auth_session.expires_at <= datetime.now(UTC):
        session.delete(auth_session)
        session.commit()
        return None
    user = session.get(User, auth_session.user_id)
    if user is None or not user.is_active:
        return None
    return user


def delete_session_by_token(session: Session, token: str) -> None:
    token_hash = hash_session_token(token)
    auth_session = session.exec(
        select(AuthSession).where(AuthSession.token_hash == token_hash)
    ).first()
    if auth_session is not None:
        session.delete(auth_session)
        session.commit()


def create_notification(
    session: Session,
    *,
    type: str,
    title: str,
    content: str,
    link: str | None = None,
    details: dict[str, Any] | None = None,
) -> Notification:
    notification = Notification(
        type=type,
        title=title,
        content=content,
        link=link,
        details=details or {},
    )
    session.add(notification)
    session.commit()
    session.refresh(notification)
    return notification


def list_notifications(
    session: Session, *, unread_only: bool = False, limit: int = 20, offset: int = 0
) -> tuple[list[Notification], int]:
    statement = select(Notification)
    count_statement = select(func.count()).select_from(Notification)
    if unread_only:
        unread = col(Notification.is_read).is_(False)
        statement = statement.where(unread)
        count_statement = count_statement.where(unread)
    items = session.exec(
        statement.order_by(
            col(Notification.created_at).desc(), col(Notification.id).desc()
        ).offset(offset).limit(limit)
    ).all()
    total = int(session.exec(count_statement).one())
    return list(items), total


def get_unread_notification_count(session: Session) -> int:
    statement = (
        select(func.count())
        .select_from(Notification)
        .where(col(Notification.is_read).is_(False))
    )
    return int(session.exec(statement).one())


def mark_notification_read(
    session: Session, notification_id: uuid.UUID
) -> Notification | None:
    notification = session.get(Notification, notification_id)
    if notification is None:
        return None
    if not notification.is_read:
        notification.is_read = True
        notification.read_at = datetime.now(UTC)
        session.add(notification)
        session.commit()
        session.refresh(notification)
    return notification


def mark_all_notifications_read(session: Session) -> int:
    notifications = session.exec(
        select(Notification).where(col(Notification.is_read).is_(False))
    ).all()
    now = datetime.now(UTC)
    for notification in notifications:
        notification.is_read = True
        notification.read_at = now
        session.add(notification)
    if notifications:
        session.commit()
    return len(notifications)


def delete_notification(session: Session, notification_id: uuid.UUID) -> bool:
    notification = session.get(Notification, notification_id)
    if notification is None:
        return False
    session.delete(notification)
    session.commit()
    return True
