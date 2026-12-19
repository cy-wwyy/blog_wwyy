from datetime import UTC, datetime, timedelta

import pytest
from fastapi.testclient import TestClient
from sqlmodel import Session, select

from app.core.config import settings
from app.core.security import hash_session_token
from app.models import AuthSession
from tests.factories import DEFAULT_PASSWORD, make_user

pytestmark = pytest.mark.integration


def _login(
    client: TestClient,
    *,
    username: str,
    password: str,
    remember: bool = False,
    headers: dict[str, str] | None = None,
):
    return client.post(
        "/api/v1/auth/login",
        json={"username": username, "password": password, "remember": remember},
        headers=headers or {},
    )


def test_login_sets_httponly_cookie_and_hashes_session_token(
    client: TestClient, db_session: Session
) -> None:
    user = make_user(
        db_session,
        username="testadmin",
        email="admin@example.com",
        display_name="Test Admin",
        bio="hello",
    )

    response = _login(
        client, username="testadmin", password=DEFAULT_PASSWORD
    )

    assert response.status_code == 200
    body = response.json()
    assert body == {
        "id": str(user.id),
        "username": "testadmin",
        "email": "admin@example.com",
        "display_name": "Test Admin",
        "bio": "hello",
    }
    assert "password_hash" not in body

    set_cookie = response.headers["set-cookie"]
    assert f"{settings.SESSION_COOKIE_NAME}=" in set_cookie
    assert "HttpOnly" in set_cookie
    assert "SameSite=lax" in set_cookie
    assert f"Max-Age={settings.SESSION_EXPIRE_DAYS * 24 * 60 * 60}" in set_cookie

    raw_token = response.cookies.get(settings.SESSION_COOKIE_NAME)
    assert raw_token

    sessions = db_session.exec(select(AuthSession)).all()
    assert len(sessions) == 1
    auth_session = sessions[0]
    assert auth_session.user_id == user.id
    assert auth_session.token_hash == hash_session_token(raw_token)
    assert auth_session.token_hash != raw_token
    remaining = auth_session.expires_at - datetime.now(UTC)
    assert timedelta(days=settings.SESSION_EXPIRE_DAYS - 1) < remaining <= timedelta(
        days=settings.SESSION_EXPIRE_DAYS
    )


def test_login_remember_me_uses_30_day_session(
    client: TestClient, db_session: Session
) -> None:
    make_user(db_session, username="testadmin")

    response = _login(
        client,
        username="testadmin",
        password=DEFAULT_PASSWORD,
        remember=True,
    )

    assert response.status_code == 200
    assert (
        f"Max-Age={settings.REMEMBER_ME_DAYS * 24 * 60 * 60}"
        in response.headers["set-cookie"]
    )
    auth_session = db_session.exec(select(AuthSession)).one()
    remaining = auth_session.expires_at - datetime.now(UTC)
    assert timedelta(days=settings.REMEMBER_ME_DAYS - 1) < remaining <= timedelta(
        days=settings.REMEMBER_ME_DAYS
    )


def test_login_rejects_wrong_password(
    client: TestClient, db_session: Session
) -> None:
    make_user(db_session, username="testadmin")

    response = _login(client, username="testadmin", password="wrongpass")

    assert response.status_code == 401
    assert response.json() == {"detail": "Incorrect username or password"}
    assert db_session.exec(select(AuthSession)).all() == []


def test_login_rejects_unknown_username(
    client: TestClient, db_session: Session
) -> None:
    response = _login(client, username="nobody", password=DEFAULT_PASSWORD)

    assert response.status_code == 401
    assert db_session.exec(select(AuthSession)).all() == []


def test_login_rejects_inactive_user(
    client: TestClient, db_session: Session
) -> None:
    make_user(db_session, username="testadmin", is_active=False)

    response = _login(client, username="testadmin", password=DEFAULT_PASSWORD)

    assert response.status_code == 401
    assert db_session.exec(select(AuthSession)).all() == []


@pytest.mark.parametrize(
    ("username", "password"),
    [
        ("abc", "123456"),
        ("abcd", "123"),
        ("a" * 51, "123456"),
        ("abcd", "1" * 21),
    ],
)
def test_login_validation_bounds(
    client: TestClient, username: str, password: str
) -> None:
    response = client.post(
        "/api/v1/auth/login",
        json={"username": username, "password": password},
    )
    assert response.status_code == 422


def test_login_accepts_min_length_credentials(
    client: TestClient, db_session: Session
) -> None:
    make_user(db_session, username="abcd", password="pass")

    response = _login(client, username="abcd", password="pass")

    assert response.status_code == 200


def test_login_accepts_max_length_credentials(
    client: TestClient, db_session: Session
) -> None:
    username = "u" * 50
    password = "p" * 20
    make_user(db_session, username=username, password=password)

    response = _login(client, username=username, password=password)

    assert response.status_code == 200


def test_me_requires_session(client: TestClient) -> None:
    response = client.get("/api/v1/auth/me")

    assert response.status_code == 401
    assert response.json() == {"detail": "Not authenticated"}


def test_me_rejects_unknown_token(client: TestClient) -> None:
    response = client.get(
        "/api/v1/auth/me",
        headers={"Cookie": f"{settings.SESSION_COOKIE_NAME}=not-a-real-token"},
    )

    assert response.status_code == 401


def test_me_returns_current_user_after_login(
    client: TestClient, db_session: Session
) -> None:
    user = make_user(
        db_session,
        username="testadmin",
        email="admin@example.com",
        display_name="Test Admin",
    )
    assert (
        _login(client, username="testadmin", password=DEFAULT_PASSWORD).status_code
        == 200
    )

    response = client.get("/api/v1/auth/me")

    assert response.status_code == 200
    assert response.json() == {
        "id": str(user.id),
        "username": "testadmin",
        "email": "admin@example.com",
        "display_name": "Test Admin",
        "bio": None,
    }


def test_expired_session_is_rejected_and_deleted(
    client: TestClient, db_session: Session
) -> None:
    make_user(db_session, username="testadmin")
    assert (
        _login(client, username="testadmin", password=DEFAULT_PASSWORD).status_code
        == 200
    )

    auth_session = db_session.exec(select(AuthSession)).one()
    auth_session.expires_at = datetime.now(UTC) - timedelta(seconds=1)
    db_session.add(auth_session)
    db_session.commit()

    response = client.get("/api/v1/auth/me")

    assert response.status_code == 401
    assert db_session.exec(select(AuthSession)).all() == []


def test_logout_deletes_session_and_clears_cookie(
    client: TestClient, db_session: Session
) -> None:
    make_user(db_session, username="testadmin")
    login_response = _login(
        client, username="testadmin", password=DEFAULT_PASSWORD
    )
    assert login_response.status_code == 200
    token = login_response.cookies.get(settings.SESSION_COOKIE_NAME)
    assert token

    response = client.post("/api/v1/auth/logout")

    assert response.status_code == 204
    set_cookie = response.headers.get("set-cookie", "")
    assert f"{settings.SESSION_COOKIE_NAME}=" in set_cookie
    assert "Max-Age=0" in set_cookie
    assert db_session.exec(select(AuthSession)).all() == []

    me_response = client.get(
        "/api/v1/auth/me",
        headers={"Cookie": f"{settings.SESSION_COOKIE_NAME}={token}"},
    )
    assert me_response.status_code == 401


def test_logout_without_session_is_idempotent(client: TestClient) -> None:
    response = client.post("/api/v1/auth/logout")
    assert response.status_code == 204


def test_cross_origin_login_is_rejected(
    client: TestClient, db_session: Session
) -> None:
    make_user(db_session, username="testadmin")

    response = _login(
        client,
        username="testadmin",
        password=DEFAULT_PASSWORD,
        headers={"Origin": "http://evil.example"},
    )

    assert response.status_code == 403
    assert db_session.exec(select(AuthSession)).all() == []
