from datetime import UTC, datetime, timedelta

import pytest
from fastapi.testclient import TestClient
from sqlmodel import Session

from tests.factories import DEFAULT_PASSWORD, make_user

pytestmark = pytest.mark.integration


def _setup_admin(client: TestClient, db_session: Session) -> None:
    make_user(db_session, username="testadmin", email="admin@example.com")
    response = client.post(
        "/api/v1/auth/login",
        json={"username": "testadmin", "password": DEFAULT_PASSWORD},
    )
    assert response.status_code == 200


def _create_post(client: TestClient, **overrides) -> dict:
    payload = {
        "title": "测试文章",
        "content": "正文内容。",
        "status": "published",
        **overrides,
    }
    response = client.post("/api/v1/posts", json=payload)
    assert response.status_code == 201, response.text
    return response.json()


def test_scheduled_filter_publish_now_and_cancel_schedule(
    client: TestClient, db_session: Session
) -> None:
    _setup_admin(client, db_session)
    future = datetime.now(UTC) + timedelta(days=3)
    scheduled = _create_post(
        client, title="定时发布", slug="scheduled-one", published_at=future.isoformat()
    )
    _create_post(client, title="立即文章", slug="normal-one")

    only_scheduled = client.get("/api/v1/posts", params={"scheduled": True}).json()
    assert [item["slug"] for item in only_scheduled["items"]] == ["scheduled-one"]
    non_scheduled = client.get("/api/v1/posts", params={"scheduled": False}).json()
    assert [item["slug"] for item in non_scheduled["items"]] == ["normal-one"]

    published = client.post(f"/api/v1/posts/{scheduled['id']}/publish-now")
    assert published.status_code == 200
    assert published.json()["is_scheduled"] is False
    published_at = datetime.fromisoformat(published.json()["published_at"])
    assert published_at <= datetime.now(UTC) + timedelta(seconds=5)
    client.cookies.clear()
    assert client.get("/api/v1/public/posts/scheduled-one").status_code == 200

    _setup_admin_login(client)
    second = _create_post(
        client,
        title="待取消定时",
        slug="scheduled-two",
        published_at=(datetime.now(UTC) + timedelta(days=1)).isoformat(),
    )
    cancelled = client.post(f"/api/v1/posts/{second['id']}/cancel-schedule")
    assert cancelled.status_code == 200
    assert cancelled.json()["status"] == "draft"
    assert cancelled.json()["published_at"] is None
    client.cookies.clear()
    assert client.get("/api/v1/public/posts/scheduled-two").status_code == 404

    _setup_admin_login(client)
    not_scheduled = client.post(f"/api/v1/posts/{second['id']}/cancel-schedule")
    assert not_scheduled.status_code == 400


def _setup_admin_login(client: TestClient) -> None:
    response = client.post(
        "/api/v1/auth/login",
        json={"username": "testadmin", "password": DEFAULT_PASSWORD},
    )
    assert response.status_code == 200
