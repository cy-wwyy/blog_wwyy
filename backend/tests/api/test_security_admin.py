import pytest
from fastapi.testclient import TestClient
from sqlmodel import Session

from tests.factories import DEFAULT_PASSWORD, make_user

pytestmark = pytest.mark.integration


def test_login_lockout_sessions_and_audit_logs(
    client: TestClient, db_session: Session, monkeypatch: pytest.MonkeyPatch
) -> None:
    from app.api.routes import auth as auth_module
    from app.core.config import settings

    make_user(db_session, username="testadmin", email="admin@example.com")
    auth_module._login_failures.clear()
    monkeypatch.setattr(settings, "LOGIN_MAX_FAILURES", 3)
    monkeypatch.setattr(settings, "LOGIN_WINDOW_MINUTES", 15)

    ip = {"X-Forwarded-For": "198.51.100.20"}
    for _ in range(3):
        wrong = client.post(
            "/api/v1/auth/login",
            headers={**ip, "User-Agent": "LockTest/1"},
            json={"username": "testadmin", "password": "wrong-password"},
        )
        assert wrong.status_code == 401
    locked = client.post(
        "/api/v1/auth/login",
        headers={**ip, "User-Agent": "LockTest/1"},
        json={"username": "testadmin", "password": DEFAULT_PASSWORD},
    )
    assert locked.status_code == 429
    assert "retry-after" in {key.lower() for key in locked.headers}
    # Another IP is unaffected.
    other_ip = {"X-Forwarded-For": "198.51.100.21", "User-Agent": "TestAgent/2"}
    first_login = client.post(
        "/api/v1/auth/login",
        headers=other_ip,
        json={"username": "testadmin", "password": DEFAULT_PASSWORD},
    )
    assert first_login.status_code == 200

    sessions = client.get("/api/v1/auth/sessions").json()["items"]
    assert len(sessions) == 1
    assert sessions[0]["is_current"] is True
    assert sessions[0]["user_agent"] == "TestAgent/2"
    assert sessions[0]["ip"] == "198.51.100.21"

    # A second login from another device adds a session; current switches.
    client.post(
        "/api/v1/auth/login",
        headers={"X-Forwarded-For": "198.51.100.22", "User-Agent": "TestAgent/3"},
        json={"username": "testadmin", "password": DEFAULT_PASSWORD},
    )
    sessions = client.get("/api/v1/auth/sessions").json()["items"]
    assert len(sessions) == 2
    current = next(item for item in sessions if item["is_current"])
    assert current["user_agent"] == "TestAgent/3"
    older = next(item for item in sessions if not item["is_current"])
    assert older["user_agent"] == "TestAgent/2"

    # Revoke the older device.
    assert client.delete(f"/api/v1/auth/sessions/{older['id']}").status_code == 204
    assert len(client.get("/api/v1/auth/sessions").json()["items"]) == 1

    # Another device logs in, then revoke all others from the current device.
    client.post(
        "/api/v1/auth/login",
        headers={"X-Forwarded-For": "198.51.100.23", "User-Agent": "TestAgent/4"},
        json={"username": "testadmin", "password": DEFAULT_PASSWORD},
    )
    revoke = client.post("/api/v1/auth/sessions/revoke-others")
    assert revoke.status_code == 200
    assert revoke.json()["revoked"] == 1
    remaining = client.get("/api/v1/auth/sessions").json()["items"]
    assert len(remaining) == 1
    assert remaining[0]["is_current"] is True

    # Audit log captured admin mutations and logins.
    audit = client.get("/api/v1/audit", params={"page_size": 100})
    assert audit.status_code == 200
    items = audit.json()["items"]
    assert any(item["path"] == "/api/v1/auth/sessions/revoke-others" for item in items)
    assert any(item["path"] == "/api/v1/auth/login" for item in items)
    revoke_entry = next(
        item for item in items if item["path"] == "/api/v1/auth/sessions/revoke-others"
    )
    assert revoke_entry["username"] == "testadmin"
    assert revoke_entry["method"] == "POST"
    filtered = client.get("/api/v1/audit", params={"q": "revoke-others"}).json()
    assert filtered["total"] >= 1
    client.cookies.clear()
    assert client.get("/api/v1/audit").status_code == 401
