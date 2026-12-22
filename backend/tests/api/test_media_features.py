import io

import pytest
from fastapi.testclient import TestClient
from PIL import Image
from sqlmodel import Session

from app.core.markdown import render_markdown
from app.core.media import variant_path
from tests.factories import DEFAULT_PASSWORD, make_user

pytestmark = pytest.mark.integration


def _setup_admin(client: TestClient, db_session: Session) -> None:
    make_user(db_session, username="testadmin", email="admin@example.com")
    response = client.post(
        "/api/v1/auth/login",
        json={"username": "testadmin", "password": DEFAULT_PASSWORD},
    )
    assert response.status_code == 200


def _png_bytes(width: int = 800, height: int = 600, color=(40, 120, 200)) -> bytes:
    buffer = io.BytesIO()
    Image.new("RGB", (width, height), color=color).save(buffer, format="PNG")
    return buffer.getvalue()


def _upload(client: TestClient, name: str = "photo.png", **kwargs) -> dict:
    response = client.post(
        "/api/v1/media",
        files={"file": (name, _png_bytes(**kwargs), "image/png")},
    )
    assert response.status_code == 201, response.text
    return response.json()


def test_media_variants_alt_caption_rendering_and_batch_delete(
    client: TestClient, db_session: Session, tmp_path, monkeypatch
) -> None:
    from app.core.config import settings

    monkeypatch.setattr(settings, "UPLOAD_DIR", str(tmp_path))
    _setup_admin(client, db_session)
    media = _upload(client)
    assert media["alt_text"] is None
    assert media["caption"] is None

    updated = client.patch(
        f"/api/v1/media/{media['id']}",
        json={"alt_text": "封面图", "caption": "一张测试图片"},
    )
    assert updated.status_code == 200
    assert updated.json()["alt_text"] == "封面图"
    assert updated.json()["caption"] == "一张测试图片"

    key = media["url"].rsplit("/", 1)[-1]
    for width, fmt, mime in (
        (320, "avif", "image/avif"),
        (320, "webp", "image/webp"),
        (640, "avif", "image/avif"),
        (1280, "webp", "image/webp"),
    ):
        variant = client.get(
            f"/api/v1/media/thumbnails/{key}", params={"w": width, "format": fmt}
        )
        assert variant.status_code == 200
        assert variant.headers["content-type"] == mime
        assert variant.content
    # Invalid width/format rejected.
    assert (
        client.get(f"/api/v1/media/thumbnails/{key}", params={"w": 999}).status_code
        == 404
    )
    assert variant_path(key, 320, "avif").exists()

    html = render_markdown(f'![封面图]({media["url"]} "一张测试图片")')
    assert "<picture>" in html
    assert 'type="image/avif"' in html
    assert "srcset=" in html
    assert 'class="article-figure"' in html
    assert "<figcaption>一张测试图片</figcaption>" in html

    gallery_html = render_markdown(f"![a]({media['url']}) ![b]({media['url']})")
    assert 'class="article-gallery"' in gallery_html
    assert gallery_html.count("article-gallery__item") == 2

    second = _upload(client, name="second.png", color=(200, 60, 40))
    deleted = client.post(
        "/api/v1/media/batch-delete", json={"ids": [media["id"], second["id"]]}
    )
    assert deleted.status_code == 200
    assert deleted.json()["deleted"] == 2
    assert client.get("/api/v1/media").json()["total"] == 0
    assert not variant_path(key, 320, "avif").exists()


def test_media_cleanup_unused_keeps_referenced(
    client: TestClient, db_session: Session, tmp_path, monkeypatch
) -> None:
    from app.core.config import settings

    monkeypatch.setattr(settings, "UPLOAD_DIR", str(tmp_path))
    _setup_admin(client, db_session)
    used = _upload(client, name="used.png", color=(10, 200, 10))
    unused = _upload(client, name="unused.png", color=(200, 10, 10))
    post = client.post(
        "/api/v1/posts",
        json={
            "title": "引用图片",
            "slug": "uses-media",
            "content": f"![x]({used['url']})",
            "status": "published",
        },
    )
    assert post.status_code == 201
    cleaned = client.post("/api/v1/media/cleanup-unused")
    assert cleaned.status_code == 200
    assert cleaned.json()["deleted"] == 1
    remaining = client.get("/api/v1/media").json()
    assert remaining["total"] == 1
    assert remaining["items"][0]["id"] == used["id"]
    assert unused["id"] not in {item["id"] for item in remaining["items"]}
