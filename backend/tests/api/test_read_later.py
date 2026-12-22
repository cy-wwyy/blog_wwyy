from datetime import UTC, datetime, timedelta

import pytest
from fastapi.testclient import TestClient
from sqlmodel import Session

from tests.factories import DEFAULT_PASSWORD, make_user

pytestmark = pytest.mark.integration


def test_posts_by_slugs_only_returns_public_posts_in_order(
    client: TestClient, db_session: Session
) -> None:
    make_user(db_session, username="testadmin", email="admin@example.com")
    response = client.post(
        "/api/v1/auth/login",
        json={"username": "testadmin", "password": DEFAULT_PASSWORD},
    )
    assert response.status_code == 200

    def create(**overrides):
        payload = {
            "title": "文章",
            "slug": "post",
            "content": "正文",
            "status": "published",
            **overrides,
        }
        result = client.post("/api/v1/posts", json=payload)
        assert result.status_code == 201, result.text
        return result.json()

    first = create(title="第一篇", slug="first-post")
    second = create(title="第二篇", slug="second-post")
    create(title="草稿", slug="draft-post", status="draft")
    create(
        title="定时",
        slug="scheduled-post",
        published_at=(datetime.now(UTC) + timedelta(days=1)).isoformat(),
    )
    removed = create(title="已删除", slug="deleted-post")
    assert client.delete(f"/api/v1/posts/{removed['id']}").status_code == 204
    assert first["id"] != second["id"]
    client.cookies.clear()

    result = client.get(
        "/api/v1/public/posts-by-slugs",
        params={"slugs": "second-post,missing,draft-post,first-post,deleted-post,scheduled-post"},
    )
    assert result.status_code == 200
    data = result.json()
    assert [item["slug"] for item in data["items"]] == ["second-post", "first-post"]
    assert data["total"] == 2

    empty = client.get("/api/v1/public/posts-by-slugs", params={"slugs": ""}).json()
    assert empty["items"] == []
