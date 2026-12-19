from functools import lru_cache

from sqlmodel import Session

from app.core.security import hash_password
from app.models import User

DEFAULT_PASSWORD = "testpass123"


@lru_cache(maxsize=16)
def _hashed(password: str) -> str:
    return hash_password(password)


def make_user(
    session: Session,
    *,
    username: str = "testadmin",
    password: str = DEFAULT_PASSWORD,
    email: str | None = None,
    display_name: str | None = None,
    bio: str | None = None,
    is_active: bool = True,
) -> User:
    user = User(
        username=username,
        email=email,
        password_hash=_hashed(password),
        display_name=display_name or username,
        bio=bio,
        is_active=is_active,
    )
    session.add(user)
    session.commit()
    session.refresh(user)
    return user
