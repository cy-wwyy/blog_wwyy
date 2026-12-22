from collections.abc import Generator
from typing import Annotated

from fastapi import Cookie, Depends, HTTPException, Request, status
from sqlmodel import Session

from app import crud
from app.core.config import settings
from app.core.db import engine
from app.models import User


def get_db() -> Generator[Session]:
    with Session(engine) as session:
        yield session


SessionDep = Annotated[Session, Depends(get_db)]
SessionTokenDep = Annotated[str | None, Cookie(alias=settings.SESSION_COOKIE_NAME)]


def get_optional_user(
    session: SessionDep, session_token: SessionTokenDep = None
) -> User | None:
    if not session_token:
        return None
    return crud.get_user_by_session_token(session, session_token)


def get_current_user(
    request: Request, user: Annotated[User | None, Depends(get_optional_user)]
) -> User:
    if user is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Not authenticated",
        )
    request.state.audit_user_id = user.id
    request.state.audit_username = user.username
    return user


CurrentUser = Annotated[User, Depends(get_current_user)]
OptionalUser = Annotated[User | None, Depends(get_optional_user)]
