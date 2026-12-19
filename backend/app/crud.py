"""Database access functions."""

import uuid
from datetime import UTC, datetime

from sqlmodel import Session, select

from app.core.security import hash_session_token, verify_password
from app.models import AuthSession, User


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
