import pytest
from fastapi.testclient import TestClient
from sqlmodel import Session

from tests.factories import DEFAULT_PASSWORD, make_user

pytestmark = pytest.mark.integration


def _login(client: TestClient) -> None:
    response = client.post(
        "/api/v1/auth/login",
        json={"username": "testadmin", "password": DEFAULT_PASSWORD},
    )
    assert response.status_code == 200


def _setup_admin(client: TestClient, db_session: Session) -> None:
    make_user(db_session, username="testadmin", email="admin@example.com")
    _login(client)


def test_page_and_memo_preview_for_unpublished_content(
    client: TestClient, db_session: Session
) -> None:
    _setup_admin(client, db_session)

    page = client.post(
        "/api/v1/pages",
        json={
            "title": "隐藏页面",
            "slug": "hidden-page",
            "content": "## 标题\n\n隐藏正文",
            "is_published": False,
        },
    )
    assert page.status_code == 201
    page_data = page.json()
    assert page_data["preview_token"]
    page_id = page_data["id"]
    page_token = page_data["preview_token"]

    client.cookies.clear()
    assert client.get("/api/v1/public/pages/hidden-page").status_code == 404
    assert (
        client.get(
            f"/api/v1/public/preview/page/{page_id}", params={"token": "bad"}
        ).status_code
        == 404
    )
    preview = client.get(
        f"/api/v1/public/preview/page/{page_id}", params={"token": page_token}
    )
    assert preview.status_code == 200
    assert "隐藏正文" in preview.json()["content_html"]
    assert "<h2" in preview.json()["content_html"]

    _login(client)
    published = client.patch(f"/api/v1/pages/{page_id}", json={"is_published": True})
    assert published.status_code == 200
    client.cookies.clear()
    assert client.get("/api/v1/public/pages/hidden-page").status_code == 200

    _login(client)
    memo = client.post(
        "/api/v1/memos", json={"content": "**草稿**闪念", "is_published": False}
    )
    assert memo.status_code == 201
    memo_data = memo.json()
    assert memo_data["is_published"] is False
    assert memo_data["preview_token"]
    memo_id = memo_data["id"]
    memo_token = memo_data["preview_token"]

    client.cookies.clear()
    assert client.get("/api/v1/public/memos").json()["total"] == 0
    assert (
        client.get(
            f"/api/v1/public/preview/memo/{memo_id}", params={"token": "bad"}
        ).status_code
        == 404
    )
    memo_preview = client.get(
        f"/api/v1/public/preview/memo/{memo_id}", params={"token": memo_token}
    )
    assert memo_preview.status_code == 200
    assert "<strong>草稿</strong>" in memo_preview.json()["content_html"]

    _login(client)
    updated = client.patch(f"/api/v1/memos/{memo_id}", json={"is_published": True})
    assert updated.status_code == 200
    client.cookies.clear()
    memos = client.get("/api/v1/public/memos").json()
    assert memos["total"] == 1
    assert memos["items"][0]["id"] == memo_id
