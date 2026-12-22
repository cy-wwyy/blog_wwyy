import io
from datetime import UTC, datetime, timedelta

import pytest
from fastapi.testclient import TestClient
from PIL import Image
from sqlmodel import Session

from tests.factories import DEFAULT_PASSWORD, make_user

pytestmark = pytest.mark.integration


def test_dynamic_og_images(client: TestClient, db_session: Session) -> None:
    make_user(db_session, username="testadmin", email="admin@example.com")
    login = client.post(
        "/api/v1/auth/login",
        json={"username": "testadmin", "password": DEFAULT_PASSWORD},
    )
    assert login.status_code == 200
    created = client.post(
        "/api/v1/posts",
        json={
            "title": "动态 OG 图片测试标题",
            "slug": "og-post",
            "content": "正文",
            "summary": "这是摘要",
            "status": "published",
        },
    )
    assert created.status_code == 201
    page = client.post(
        "/api/v1/pages",
        json={"title": "关于", "slug": "about", "content": "关于正文", "is_published": True},
    )
    assert page.status_code == 201
    future = client.post(
        "/api/v1/posts",
        json={
            "title": "未来的文章",
            "slug": "future-post",
            "content": "正文",
            "status": "published",
            "published_at": (datetime.now(UTC) + timedelta(days=1)).isoformat(),
        },
    )
    assert future.status_code == 201
    client.cookies.clear()

    for path in (
        "/api/v1/public/og/site.png",
        "/api/v1/public/og/post/og-post.png",
        "/api/v1/public/og/page/about.png",
    ):
        response = client.get(path)
        assert response.status_code == 200, path
        assert response.headers["content-type"] == "image/png"
        assert "max-age=" in response.headers["cache-control"]
        with Image.open(io.BytesIO(response.content)) as image:
            assert image.format == "PNG"
            assert image.size == (1200, 630)

    assert client.get("/api/v1/public/og/post/future-post.png").status_code == 404
    assert client.get("/api/v1/public/og/post/missing.png").status_code == 404
    assert client.get("/api/v1/public/og/page/missing.png").status_code == 404
