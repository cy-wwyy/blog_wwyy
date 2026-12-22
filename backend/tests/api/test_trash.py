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
        "content": "## 小节\n\n正文内容。",
        "status": "published",
        **overrides,
    }
    response = client.post("/api/v1/posts", json=payload)
    assert response.status_code == 201, response.text
    return response.json()


def test_soft_delete_restore_permanent_and_empty_trash(
    client: TestClient, db_session: Session
) -> None:
    _setup_admin(client, db_session)
    post = _create_post(client, title="可回收文章", slug="trashable")
    post_id = post["id"]
    token = post["preview_token"]

    assert client.delete(f"/api/v1/posts/{post_id}").status_code == 204
    # Hidden from public endpoints and preview.
    client.cookies.clear()
    assert client.get("/api/v1/public/posts/trashable").status_code == 404
    assert (
        client.get(f"/api/v1/public/preview/{post_id}", params={"token": token}).status_code
        == 404
    )
    assert client.get("/api/v1/public/posts").json()["total"] == 0

    # Still visible in the admin trash list, not in the normal list.
    client.cookies.clear()
    _setup_admin_login(client)
    active = client.get("/api/v1/posts").json()
    assert active["total"] == 0
    trash = client.get("/api/v1/posts", params={"deleted": True}).json()
    assert trash["total"] == 1
    assert trash["items"][0]["id"] == post_id
    assert trash["items"][0]["deleted_at"] is not None

    # Restore makes it public again.
    restored = client.post(f"/api/v1/posts/{post_id}/restore")
    assert restored.status_code == 200
    assert restored.json()["deleted_at"] is None
    client.cookies.clear()
    assert client.get("/api/v1/public/posts/trashable").status_code == 200

    # Soft delete then permanently delete.
    _setup_admin_login(client)
    assert client.delete(f"/api/v1/posts/{post_id}").status_code == 204
    assert (
        client.delete(f"/api/v1/posts/{post_id}", params={"permanent": True}).status_code
        == 204
    )
    assert client.get(f"/api/v1/posts/{post_id}").status_code == 404

    # Batch delete moves to trash, empty trash removes them permanently.
    first = _create_post(client, title="批量一", slug="batch-one")
    second = _create_post(client, title="批量二", slug="batch-two")
    batch = client.post(
        "/api/v1/posts/batch",
        json={"ids": [first["id"], second["id"]], "action": "delete"},
    )
    assert batch.status_code == 200
    assert batch.json()["updated"] == 2
    trash = client.get("/api/v1/posts", params={"deleted": True}).json()
    assert trash["total"] == 2
    empty = client.post("/api/v1/posts/trash/empty")
    assert empty.status_code == 200
    assert empty.json()["updated"] == 2
    assert client.get("/api/v1/posts", params={"deleted": True}).json()["total"] == 0

    # Batch restore from trash.
    third = _create_post(client, title="批量三", slug="batch-three")
    client.delete(f"/api/v1/posts/{third['id']}")
    restored_batch = client.post(
        "/api/v1/posts/batch", json={"ids": [third["id"]], "action": "restore"}
    )
    assert restored_batch.json()["updated"] == 1
    assert client.get("/api/v1/posts", params={"deleted": True}).json()["total"] == 0


def _setup_admin_login(client: TestClient) -> None:
    response = client.post(
        "/api/v1/auth/login",
        json={"username": "testadmin", "password": DEFAULT_PASSWORD},
    )
    assert response.status_code == 200
