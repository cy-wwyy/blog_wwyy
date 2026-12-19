import uuid
from datetime import UTC, datetime, timedelta

import pytest
from fastapi.testclient import TestClient
from sqlmodel import Session

from app import crud
from app.models import NotificationType
from tests.factories import DEFAULT_PASSWORD, make_user

pytestmark = pytest.mark.integration


def _login(client: TestClient, *, headers: dict[str, str] | None = None) -> None:
    response = client.post(
        "/api/v1/auth/login",
        json={
            "username": "testadmin",
            "password": DEFAULT_PASSWORD,
            "remember": False,
        },
        headers=headers or {},
    )
    assert response.status_code == 200


def test_notification_endpoints_require_auth(client: TestClient) -> None:
    notification_id = uuid.uuid4()
    assert client.get("/api/v1/notifications").status_code == 401
    assert client.get("/api/v1/notifications/unread-count").status_code == 401
    assert client.post("/api/v1/notifications/read-all").status_code == 401
    assert (
        client.post(f"/api/v1/notifications/{notification_id}/read").status_code == 401
    )
    assert client.delete(f"/api/v1/notifications/{notification_id}").status_code == 401


def test_login_creates_login_notification(
    client: TestClient, db_session: Session
) -> None:
    make_user(db_session, username="testadmin")

    _login(
        client,
        headers={
            "X-Forwarded-For": "203.0.113.9, 10.0.0.1",
            "User-Agent": (
                "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) "
                "AppleWebKit/537.36 Chrome/120.0 Safari/537.36"
            ),
        },
    )

    response = client.get("/api/v1/notifications")
    assert response.status_code == 200
    body = response.json()
    assert body["total"] == 1
    assert body["unread_count"] == 1
    item = body["items"][0]
    assert item["type"] == "login"
    assert item["title"] == "新登录"
    assert "203.0.113.9" in item["content"]
    assert "macOS / Chrome" in item["content"]
    assert item["details"] == {
        "ip": "203.0.113.9",
        "user_agent": (
            "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) "
            "AppleWebKit/537.36 Chrome/120.0 Safari/537.36"
        ),
    }
    assert item["is_read"] is False
    assert item["read_at"] is None
    assert item["link"] is None


def test_login_notification_without_user_agent(
    client: TestClient, db_session: Session
) -> None:
    make_user(db_session, username="testadmin")

    client.post(
        "/api/v1/auth/login",
        json={
            "username": "testadmin",
            "password": DEFAULT_PASSWORD,
            "remember": False,
        },
        headers={"User-Agent": ""},
    )

    body = client.get("/api/v1/notifications").json()
    assert len(body["items"]) == 1
    assert "未知设备" in body["items"][0]["content"]


def test_list_notifications_orders_filters_and_paginates(
    client: TestClient, db_session: Session
) -> None:
    make_user(db_session, username="testadmin")
    _login(client)

    base = datetime.now(UTC)
    older = crud.create_notification(
        db_session,
        type=NotificationType.SYSTEM.value,
        title="旧通知",
        content="older",
    )
    older.created_at = base - timedelta(hours=2)
    newer = crud.create_notification(
        db_session,
        type=NotificationType.COMMENT.value,
        title="最新通知",
        content="newer",
    )
    newer.created_at = base + timedelta(hours=1)
    db_session.add(older)
    db_session.add(newer)
    db_session.commit()

    response = client.get("/api/v1/notifications")
    body = response.json()
    assert body["total"] == 3
    assert body["unread_count"] == 3
    assert [item["title"] for item in body["items"]] == [
        "最新通知",
        "新登录",
        "旧通知",
    ]

    page = client.get("/api/v1/notifications", params={"limit": 1, "offset": 1})
    page_body = page.json()
    assert page_body["total"] == 3
    assert [item["title"] for item in page_body["items"]] == ["新登录"]

    marked = client.post(f"/api/v1/notifications/{newer.id}/read")
    assert marked.status_code == 200

    unread = client.get("/api/v1/notifications", params={"unread_only": True})
    unread_body = unread.json()
    assert unread_body["total"] == 2
    assert unread_body["unread_count"] == 2
    assert "最新通知" not in [item["title"] for item in unread_body["items"]]


def test_notifications_require_valid_pagination(
    client: TestClient, db_session: Session
) -> None:
    make_user(db_session, username="testadmin")
    _login(client)

    assert (
        client.get("/api/v1/notifications", params={"limit": 0}).status_code == 422
    )
    assert (
        client.get("/api/v1/notifications", params={"limit": 101}).status_code == 422
    )
    assert (
        client.get("/api/v1/notifications", params={"offset": -1}).status_code == 422
    )


def test_unread_count_and_mark_read(
    client: TestClient, db_session: Session
) -> None:
    make_user(db_session, username="testadmin")
    _login(client)
    notification = crud.create_notification(
        db_session,
        type=NotificationType.SYSTEM.value,
        title="系统通知",
        content="hello",
        link="/admin/posts",
    )

    count = client.get("/api/v1/notifications/unread-count")
    assert count.status_code == 200
    assert count.json() == {"count": 2}

    first_read = client.post(f"/api/v1/notifications/{notification.id}/read")
    assert first_read.status_code == 200
    body = first_read.json()
    assert body["is_read"] is True
    assert body["read_at"] is not None
    assert body["link"] == "/admin/posts"

    read_at = body["read_at"]
    second_read = client.post(f"/api/v1/notifications/{notification.id}/read")
    assert second_read.status_code == 200
    assert second_read.json()["read_at"] == read_at

    assert client.get("/api/v1/notifications/unread-count").json() == {"count": 1}

    missing = client.post(f"/api/v1/notifications/{uuid.uuid4()}/read")
    assert missing.status_code == 404


def test_read_all_notifications(client: TestClient, db_session: Session) -> None:
    make_user(db_session, username="testadmin")
    _login(client)
    crud.create_notification(
        db_session,
        type=NotificationType.LIKE.value,
        title="新点赞",
        content="liked",
    )
    crud.create_notification(
        db_session,
        type=NotificationType.COMMENT.value,
        title="新评论",
        content="commented",
    )

    response = client.post("/api/v1/notifications/read-all")
    assert response.status_code == 200
    assert response.json() == {"updated": 3}
    assert client.get("/api/v1/notifications/unread-count").json() == {"count": 0}

    again = client.post("/api/v1/notifications/read-all")
    assert again.json() == {"updated": 0}

    body = client.get("/api/v1/notifications", params={"unread_only": True}).json()
    assert body["items"] == []
    assert body["total"] == 0


def test_delete_notification(client: TestClient, db_session: Session) -> None:
    make_user(db_session, username="testadmin")
    _login(client)
    notification = crud.create_notification(
        db_session,
        type=NotificationType.SYSTEM.value,
        title="待删除",
        content="bye",
    )

    response = client.delete(f"/api/v1/notifications/{notification.id}")
    assert response.status_code == 204
    assert client.get("/api/v1/notifications/unread-count").json() == {"count": 1}

    missing = client.delete(f"/api/v1/notifications/{notification.id}")
    assert missing.status_code == 404
