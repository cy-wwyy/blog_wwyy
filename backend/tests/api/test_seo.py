import json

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


def test_seo_overrides_redirects_and_sitemap_submit(
    client: TestClient, db_session: Session, monkeypatch: pytest.MonkeyPatch
) -> None:
    from app.core import seo_submit
    from app.core.config import settings

    _setup_admin(client, db_session)
    post = client.post(
        "/api/v1/posts",
        json={
            "title": "原标题",
            "slug": "seo-post",
            "content": "正文",
            "status": "published",
            "seo_title": "SEO 标题",
            "seo_description": "SEO 描述",
            "canonical_url": "https://example.com/canonical",
            "noindex": True,
        },
    )
    assert post.status_code == 201, post.text
    detail = post.json()
    assert detail["seo_title"] == "SEO 标题"
    assert detail["seo_description"] == "SEO 描述"
    assert detail["canonical_url"] == "https://example.com/canonical"
    assert detail["noindex"] is True

    page = client.post(
        "/api/v1/pages",
        json={
            "title": "关于",
            "slug": "about",
            "content": "关于内容",
            "seo_title": "关于页 SEO",
            "seo_description": "关于页描述",
            "canonical_url": "/about",
            "noindex": False,
        },
    )
    assert page.status_code == 201, page.text
    assert page.json()["seo_title"] == "关于页 SEO"

    client.cookies.clear()
    public_post = client.get("/api/v1/public/posts/seo-post").json()
    assert public_post["seo_title"] == "SEO 标题"
    assert public_post["seo_description"] == "SEO 描述"
    assert public_post["canonical_url"] == "https://example.com/canonical"
    assert public_post["noindex"] is True
    public_page = client.get("/api/v1/public/pages/about").json()
    assert public_page["seo_title"] == "关于页 SEO"
    assert public_page["canonical_url"] == "/about"

    # Redirect CRUD + public resolve with hit counter.
    client.post(
        "/api/v1/auth/login",
        json={"username": "testadmin", "password": DEFAULT_PASSWORD},
    )
    created = client.post(
        "/api/v1/redirects",
        json={"source_path": "/old-post", "target_url": "/post/seo-post"},
    )
    assert created.status_code == 201, created.text
    rule = created.json()
    assert rule["status_code"] == 301 and rule["hits"] == 0
    assert (
        client.post(
            "/api/v1/redirects",
            json={"source_path": "/old-post", "target_url": "/x"},
        ).status_code
        == 409
    )
    assert (
        client.post(
            "/api/v1/redirects",
            json={"source_path": "no-slash", "target_url": "/x"},
        ).status_code
        == 422
    )
    assert (
        client.post(
            "/api/v1/redirects",
            json={"source_path": "/ok", "target_url": "javascript:alert(1)"},
        ).status_code
        == 422
    )
    updated = client.patch(
        f"/api/v1/redirects/{rule['id']}",
        json={"target_url": "https://example.com/new", "status_code": 302},
    )
    assert updated.status_code == 200
    assert updated.json()["status_code"] == 302
    listing = client.get("/api/v1/redirects", params={"q": "old-post"}).json()
    assert listing["total"] == 1

    client.cookies.clear()
    resolved = client.get(
        "/api/v1/public/redirects/resolve", params={"path": "/old-post"}
    ).json()
    assert resolved == {
        "found": True,
        "target_url": "https://example.com/new",
        "status_code": 302,
    }
    missing = client.get(
        "/api/v1/public/redirects/resolve", params={"path": "/missing"}
    ).json()
    assert missing["found"] is False
    client.post(
        "/api/v1/auth/login",
        json={"username": "testadmin", "password": DEFAULT_PASSWORD},
    )
    assert client.get("/api/v1/redirects").json()["items"][0]["hits"] == 1
    assert client.delete(f"/api/v1/redirects/{rule['id']}").status_code == 204
    assert client.get("/api/v1/redirects").json()["total"] == 0

    # Sitemap submit: unconfigured returns graceful status.
    monkeypatch.setattr(settings, "INDEXNOW_KEY", "")
    monkeypatch.setattr(settings, "BAIDU_PUSH_TOKEN", "")
    unconfigured = client.post("/api/v1/seo/submit-sitemap")
    assert unconfigured.status_code == 200
    body = unconfigured.json()
    assert body["indexnow"]["configured"] is False
    assert body["baidu"]["configured"] is False
    assert body["url_count"] >= 1
    assert body["sitemap_url"].endswith("/sitemap.xml")

    # Configured: fake outbound HTTP calls and verify payloads.
    calls: list[tuple[str, bytes, dict[str, str]]] = []

    def fake_post(url: str, body: bytes, headers: dict[str, str]):
        calls.append((url, body, headers))
        if "baidu" in url:
            return 200, json.dumps({"success": 2, "remain": 98})
        return 202, ""

    monkeypatch.setattr(seo_submit, "_http_post", fake_post)
    monkeypatch.setattr(settings, "INDEXNOW_KEY", "test-key")
    monkeypatch.setattr(settings, "BAIDU_PUSH_TOKEN", "test-token")
    key_response = client.get("/api/v1/public/indexnow-key.txt")
    assert key_response.status_code == 200
    assert key_response.text == "test-key"
    submitted = client.post("/api/v1/seo/submit-sitemap")
    assert submitted.status_code == 200, submitted.text
    result = submitted.json()
    assert result["indexnow"]["configured"] is True
    assert result["indexnow"]["success"] is True
    assert result["baidu"]["configured"] is True
    assert result["baidu"]["success"] is True
    assert len(calls) == 2
    indexnow_payload = json.loads(calls[0][1])
    assert indexnow_payload["key"] == "test-key"
    assert indexnow_payload["keyLocation"].endswith("/api/v1/public/indexnow-key.txt")
    assert any(url.endswith("/post/seo-post") for url in indexnow_payload["urlList"])
    assert "baidu.com" in calls[1][0]
