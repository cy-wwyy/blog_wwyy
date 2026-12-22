import io
import uuid

import pytest
from fastapi.testclient import TestClient
from PIL import Image
from sqlmodel import Session

from tests.factories import DEFAULT_PASSWORD, make_user

pytestmark = pytest.mark.integration


def _login(client: TestClient) -> None:
    client.cookies.clear()
    response = client.post(
        "/api/v1/auth/login",
        json={"username": "testadmin", "password": DEFAULT_PASSWORD},
    )
    assert response.status_code == 200


def _admin_setup(client: TestClient, db_session: Session) -> None:
    make_user(db_session, username="testadmin", email="admin@example.com")
    _login(client)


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


def _approve_comments(client: TestClient) -> None:
    listing = client.get("/api/v1/comments", params={"status": "pending"}).json()
    for item in listing["items"]:
        response = client.patch(
            f"/api/v1/comments/{item['id']}", json={"status": "approved"}
        )
        assert response.status_code == 200


def test_admin_routes_require_auth(client: TestClient) -> None:
    assert client.get("/api/v1/categories").status_code == 401
    assert client.get("/api/v1/tags").status_code == 401
    assert client.get("/api/v1/posts").status_code == 401
    assert client.get("/api/v1/media").status_code == 401
    assert client.get("/api/v1/comments").status_code == 401
    assert client.get("/api/v1/settings").status_code == 401
    assert client.get("/api/v1/overview").status_code == 401
    assert client.post("/api/v1/posts/preview", json={"content": "x"}).status_code == 401


def test_category_and_tag_crud(client: TestClient, db_session: Session) -> None:
    _admin_setup(client, db_session)
    response = client.post(
        "/api/v1/categories",
        json={"name": "技术", "description": "技术笔记", "sort_order": 1},
    )
    assert response.status_code == 201
    category = response.json()
    assert category["slug"].startswith("category-")
    assert category["post_count"] == 0

    child = client.post(
        "/api/v1/categories",
        json={"name": "Python", "slug": "python", "parent_id": category["id"]},
    )
    assert child.status_code == 201
    child_data = child.json()

    duplicate_slug = client.post(
        "/api/v1/categories", json={"name": "重复", "slug": "python"}
    )
    assert duplicate_slug.status_code == 409

    # Cannot move parent under its own child, nor delete a category with children.
    cycle = client.patch(
        f"/api/v1/categories/{category['id']}",
        json={"parent_id": child_data["id"]},
    )
    assert cycle.status_code == 422
    assert client.delete(f"/api/v1/categories/{category['id']}").status_code == 409

    renamed = client.patch(
        f"/api/v1/categories/{child_data['id']}",
        json={"name": "Python3", "slug": "python3"},
    )
    assert renamed.status_code == 200
    assert renamed.json()["name"] == "Python3"

    tag = client.post("/api/v1/tags", json={"name": "FastAPI", "slug": "fastapi"})
    assert tag.status_code == 201
    assert tag.json()["slug"] == "fastapi"
    tags = client.get("/api/v1/tags").json()["items"]
    assert any(item["name"] == "FastAPI" for item in tags)

    assert client.delete(f"/api/v1/categories/{child_data['id']}").status_code == 204
    assert client.delete(f"/api/v1/categories/{category['id']}").status_code == 204
    assert client.delete(f"/api/v1/tags/{tag.json()['id']}").status_code == 204


def test_post_lifecycle_visibility_password_and_likes(
    client: TestClient, db_session: Session
) -> None:
    _admin_setup(client, db_session)
    category = client.post(
        "/api/v1/categories", json={"name": "随笔", "slug": "essays"}
    ).json()
    tag = client.post("/api/v1/tags", json={"name": "生活", "slug": "life"}).json()

    preview = client.post("/api/v1/posts/preview", json={"content": "# 你好"})
    assert preview.status_code == 200
    assert '<h1 id="你好">' in preview.json()["html"]

    draft = _create_post(
        client,
        title="草稿文章",
        slug="draft-post",
        status="draft",
        category_id=category["id"],
        tag_ids=[tag["id"]],
    )
    assert draft["published_at"] is None
    assert client.get("/api/v1/public/posts/draft-post").status_code == 404

    duplicate = client.post(
        "/api/v1/posts", json={"title": "oops", "slug": "draft-post", "content": ""}
    )
    assert duplicate.status_code == 409

    published = client.patch(
        f"/api/v1/posts/{draft['id']}",
        json={"status": "published", "is_pinned": True, "summary": "摘要"},
    )
    assert published.status_code == 200
    body = published.json()
    assert body["published_at"] is not None
    assert body["tags"][0]["slug"] == "life"
    assert body["category"]["slug"] == "essays"

    # Public detail: viewing does not mutate counters; a dedicated view endpoint
    # counts once per visitor/post/day.
    detail = client.get("/api/v1/public/posts/draft-post")
    assert detail.status_code == 200
    data = detail.json()
    assert data["views"] == 0
    assert data["is_pinned"] is True
    assert data["summary"] == "摘要"
    assert data["locked"] is False
    assert '<h2 id="小节">' in data["content_html"]
    assert data["toc"] == [{"id": "小节", "text": "小节", "level": 2}]
    assert client.get("/api/v1/public/posts/draft-post").json()["views"] == 0

    client.cookies.clear()
    visitor_a = {"X-Forwarded-For": "203.0.113.8", "User-Agent": "TestBrowserA"}
    visitor_b = {"X-Forwarded-For": "203.0.113.9", "User-Agent": "TestBrowserB"}
    first_view = client.post("/api/v1/public/posts/draft-post/view", headers=visitor_a)
    assert first_view.json() == {"views": 1, "counted": True}
    repeat = client.post("/api/v1/public/posts/draft-post/view", headers=visitor_a)
    assert repeat.json() == {"views": 1, "counted": False}
    other = client.post("/api/v1/public/posts/draft-post/view", headers=visitor_b)
    assert other.json() == {"views": 2, "counted": True}
    assert client.get("/api/v1/public/posts/draft-post").json()["views"] == 2

    # Likes toggle and like notification.
    liked = client.post(
        "/api/v1/public/posts/draft-post/like", headers={"X-Forwarded-For": "203.0.113.5"}
    )
    assert liked.status_code == 200
    assert liked.json() == {"liked": True, "like_count": 1}
    liked_again = client.post(
        "/api/v1/public/posts/draft-post/like", headers={"X-Forwarded-For": "203.0.113.5"}
    )
    assert liked_again.json() == {"liked": False, "like_count": 0}
    client.post(
        "/api/v1/public/posts/draft-post/like", headers={"X-Forwarded-For": "203.0.113.5"}
    )
    assert client.get("/api/v1/public/posts/draft-post").json()["like_count"] == 1

    _login(client)
    notifications = client.get("/api/v1/notifications").json()["items"]
    assert any(item["type"] == "like" for item in notifications)

    # Unlisted: reachable directly, absent from lists/search.
    _create_post(
        client,
        title="隐藏文章",
        slug="hidden",
        visibility="unlisted",
        content="隐藏内容关键字",
    )
    _create_post(
        client,
        title="私密文章",
        slug="secret",
        visibility="private",
        content="秘密",
    )
    listing = client.get("/api/v1/public/posts").json()
    slugs = {item["slug"] for item in listing["items"]}
    assert "hidden" not in slugs and "secret" not in slugs
    assert client.get("/api/v1/public/posts/hidden").status_code == 200
    # The signed-in author can read private posts; anonymous visitors cannot.
    assert client.get("/api/v1/public/posts/secret").status_code == 200
    client.cookies.clear()
    assert client.get("/api/v1/public/posts/secret").status_code == 404
    assert client.get("/api/v1/public/search", params={"q": "隐藏"}).json()["total"] == 0

    # Password-protected post: locked for visitors, unlock with password, author exempt.
    _login(client)
    locked_post = _create_post(
        client, title="密码文章", slug="protected", password="open-sesame"
    )
    assert locked_post["has_password"] is True
    assert "password_hash" not in locked_post
    client.cookies.clear()
    locked = client.get("/api/v1/public/posts/protected").json()
    assert locked["locked"] is True
    assert locked["content_html"] is None
    wrong = client.post(
        "/api/v1/public/posts/protected/unlock", json={"password": "nope"}
    )
    assert wrong.status_code == 403
    right = client.post(
        "/api/v1/public/posts/protected/unlock", json={"password": "open-sesame"}
    )
    assert right.status_code == 200
    assert "正文内容" in right.json()["content_html"]
    _login(client)
    author_view = client.get("/api/v1/public/posts/protected").json()
    assert author_view["locked"] is False
    cleared = client.patch(
        f"/api/v1/posts/{locked_post['id']}", json={"password": ""}
    ).json()
    assert cleared["has_password"] is False

    # Home: hero prefers pinned post, lists only public published posts.
    home = client.get("/api/v1/public/home").json()
    assert home["hero"]["slug"] == "draft-post"
    assert home["latest"][0]["slug"] == "draft-post"
    assert home["latest_total"] == 2
    assert home["popular"]
    assert any(tag_item["slug"] == "life" for tag_item in home["tags"])

    # Deletion.
    client.delete(f"/api/v1/posts/{draft['id']}")
    assert client.get("/api/v1/public/posts/draft-post").status_code == 404


def test_comments_moderation_reply_and_comment_likes(
    client: TestClient, db_session: Session
) -> None:
    _admin_setup(client, db_session)
    _create_post(client, title="有评论的文章", slug="commented")
    client.cookies.clear()

    payload = {
        "author_name": "路人甲",
        "author_email": "reader@example.com",
        "author_website": "example.org",
        "content": "写得真好！",
    }
    anonymous_headers = {"X-Forwarded-For": "198.51.100.10"}
    created = client.post(
        "/api/v1/public/posts/commented/comments",
        json=payload,
        headers=anonymous_headers,
    )
    assert created.status_code == 200, created.text
    assert created.json()["status"] == "pending"

    # Honeypot and rate limit.
    bot = client.post(
        "/api/v1/public/posts/commented/comments",
        json={**payload, "honeypot": "spam"},
        headers={"X-Forwarded-For": "198.51.100.11"},
    )
    assert bot.status_code == 400
    too_fast = client.post(
        "/api/v1/public/posts/commented/comments",
        json=payload,
        headers=anonymous_headers,
    )
    assert too_fast.status_code == 429

    assert (
        client.get("/api/v1/public/posts/commented/comments").json()["total"] == 0
    )

    _login(client)
    pending = client.get("/api/v1/comments", params={"status": "pending"}).json()
    assert pending["pending_count"] == 1
    comment_id = pending["items"][0]["id"]
    approved = client.patch(
        f"/api/v1/comments/{comment_id}", json={"status": "approved"}
    )
    assert approved.status_code == 200
    assert approved.json()["status"] == "approved"

    client.cookies.clear()
    comments = client.get("/api/v1/public/posts/commented/comments").json()
    assert comments["total"] == 1
    assert comments["items"][0]["author_name"] == "路人甲"
    assert comments["items"][0]["author_website"] == "https://example.org"
    assert "author_email" not in comments["items"][0]

    # Reply to the comment from another visitor.
    reply = client.post(
        "/api/v1/public/posts/commented/comments",
        json={**payload, "author_name": "路人乙", "content": "同意！", "parent_id": comment_id},
        headers={"X-Forwarded-For": "198.51.100.12"},
    )
    assert reply.status_code == 200
    _login(client)
    _approve_comments(client)

    # Author reply is published immediately.
    author_reply = client.post(
        f"/api/v1/comments/{comment_id}/reply", json={"content": "谢谢支持～"}
    )
    assert author_reply.status_code == 201
    assert author_reply.json()["is_author"] is True
    assert author_reply.json()["status"] == "approved"

    client.cookies.clear()
    tree = client.get("/api/v1/public/posts/commented/comments").json()
    root = tree["items"][0]
    assert len(root["replies"]) == 2
    assert {item["author_name"] for item in root["replies"]} == {
        "路人乙",
        "testadmin",
    }

    # Comment like toggle.
    like_headers = {"X-Forwarded-For": "198.51.100.13"}
    liked = client.post(
        f"/api/v1/public/comments/{comment_id}/like", headers=like_headers
    )
    assert liked.json() == {"liked": True, "like_count": 1}
    liked_again = client.post(
        f"/api/v1/public/comments/{comment_id}/like", headers=like_headers
    )
    assert liked_again.json() == {"liked": False, "like_count": 0}

    _login(client)
    notifications = client.get("/api/v1/notifications").json()["items"]
    types = {item["type"] for item in notifications}
    assert {"comment", "reply"}.issubset(types)
    assert client.delete(f"/api/v1/comments/{comment_id}").status_code == 204


def test_pages_memos_shelf_settings_and_feeds(
    client: TestClient, db_session: Session
) -> None:
    _admin_setup(client, db_session)
    page = client.post(
        "/api/v1/pages",
        json={"title": "关于", "slug": "about", "content": "## 关于我\n\n你好。"},
    )
    assert page.status_code == 201
    public_page = client.get("/api/v1/public/pages/about")
    assert public_page.status_code == 200
    assert '<h2 id="关于我">' in public_page.json()["content_html"]

    memo = client.post("/api/v1/memos", json={"content": "今天的闪念"})
    assert memo.status_code == 201
    public_memos = client.get("/api/v1/public/memos").json()
    assert public_memos["total"] == 1
    assert "今天的闪念" in public_memos["items"][0]["content_html"]

    shelf = client.post(
        "/api/v1/shelf",
        json={
            "kind": "book",
            "title": "设计心理学",
            "creator": "唐·诺曼",
            "rating": 9,
            "status": "done",
            "finished_at": "2026-11-01",
        },
    )
    assert shelf.status_code == 201, shelf.text
    public_shelf = client.get("/api/v1/public/shelf").json()
    assert public_shelf["items"][0]["title"] == "设计心理学"
    assert public_shelf["items"][0]["rating"] == 9

    # Settings (site/social/appearance).
    updated = client.put(
        "/api/v1/settings/site",
        json={"value": {"title": "测试博客", "subtitle": "副标题"}},
    )
    assert updated.status_code == 200
    appearance = client.put(
        "/api/v1/settings/appearance", json={"value": {"theme": "harmony"}}
    )
    assert appearance.status_code == 200
    site = client.get("/api/v1/public/site").json()
    assert site["site"]["title"] == "测试博客"
    assert site["site"]["subtitle"] == "副标题"
    assert site["appearance"]["theme"] == "harmony"
    assert site["author"]["display_name"] == "testadmin"
    assert client.put("/api/v1/settings/unknown", json={"value": {}}).status_code == 404

    _create_post(client, title="RSS 测试文章", slug="rss-test")
    client.cookies.clear()
    feed = client.get("/api/v1/public/feed.xml")
    assert feed.status_code == 200
    assert "application/rss+xml" in feed.headers["content-type"]
    assert "<title>RSS 测试文章</title>" in feed.text
    sitemap = client.get("/api/v1/public/sitemap.xml")
    assert sitemap.status_code == 200
    assert "/post/rss-test" in sitemap.text


def test_archives_taxonomy_and_search(client: TestClient, db_session: Session) -> None:
    _admin_setup(client, db_session)
    category = client.post(
        "/api/v1/categories", json={"name": "技术", "slug": "tech"}
    ).json()
    child = client.post(
        "/api/v1/categories",
        json={"name": "后端", "slug": "backend", "parent_id": category["id"]},
    ).json()
    tag = client.post("/api/v1/tags", json={"name": "Python", "slug": "python"}).json()
    _create_post(
        client,
        title="Python 异步入门",
        slug="async-python",
        category_id=child["id"],
        tag_ids=[tag["id"]],
        content="讲述 asyncio 的基础。",
    )
    _create_post(
        client,
        title="父分类直挂文章",
        slug="parent-direct",
        category_id=category["id"],
        content="直接挂在父分类下。",
    )
    _create_post(client, title="另一篇", slug="other", content="无关内容")

    categories = client.get("/api/v1/public/categories").json()
    by_slug = {item["slug"]: item for item in categories}
    assert by_slug["tech"]["post_count"] == 2  # includes child categories
    assert by_slug["backend"]["post_count"] == 1
    assert by_slug["backend"]["latest_posts"][0]["slug"] == "async-python"

    category_posts = client.get("/api/v1/public/categories/tech").json()
    assert category_posts["posts"]["total"] == 2
    assert {item["slug"] for item in category_posts["posts"]["items"]} == {
        "async-python",
        "parent-direct",
    }
    child_posts = client.get("/api/v1/public/categories/backend").json()
    assert child_posts["posts"]["total"] == 2
    assert {item["slug"] for item in child_posts["posts"]["items"]} == {
        "async-python",
        "parent-direct",
    }

    tags = client.get("/api/v1/public/tags").json()
    assert tags[0]["slug"] == "python" and tags[0]["post_count"] == 1
    tag_posts = client.get("/api/v1/public/tags/python").json()
    assert tag_posts["posts"]["total"] == 1

    search = client.get("/api/v1/public/search", params={"q": "asyncio"}).json()
    assert search["total"] == 1
    assert search["items"][0]["slug"] == "async-python"

    archives = client.get("/api/v1/public/archives").json()
    assert len(archives) == 1
    assert archives[0]["count"] == 3

    listing = client.get(
        "/api/v1/public/posts", params={"category": "tech", "page_size": 1}
    ).json()
    assert listing["pages"] == 2


def test_media_upload_serve_and_delete(client: TestClient, db_session: Session) -> None:
    _admin_setup(client, db_session)
    buffer = io.BytesIO()
    Image.new("RGB", (4, 3), color=(255, 0, 0)).save(buffer, format="PNG")
    png_bytes = buffer.getvalue()

    uploaded = client.post(
        "/api/v1/media",
        files={"file": ("cover.png", png_bytes, "image/png")},
    )
    assert uploaded.status_code == 201, uploaded.text
    media = uploaded.json()
    assert media["width"] == 4 and media["height"] == 3
    assert media["mime_type"] == "image/webp"
    assert media["url"].endswith(".webp")
    assert media["url"] == f"/api/v1/media/files/{media['url'].rsplit('/', 1)[-1]}"
    assert (
        media["thumbnail_url"]
        == f"/api/v1/media/thumbnails/{media['url'].rsplit('/', 1)[-1]}"
    )

    client.cookies.clear()
    served = client.get(media["url"])
    assert served.status_code == 200
    assert served.headers["content-type"] == "image/webp"
    assert served.content.startswith(b"RIFF") and b"WEBP" in served.content[:16]
    assert served.content != png_bytes
    thumbnail = client.get(media["thumbnail_url"])
    assert thumbnail.status_code == 200
    assert thumbnail.headers["content-type"] == "image/webp"

    _login(client)
    bad = client.post(
        "/api/v1/media",
        files={"file": ("evil.svg", b"<svg onload=alert(1)>", "image/svg+xml")},
    )
    assert bad.status_code == 422

    # Use as post cover.
    post = _create_post(
        client, title="带封面", slug="with-cover", cover_media_id=media["id"]
    )
    assert post["cover_url"] == media["url"]

    assert client.delete(f"/api/v1/media/{media['id']}").status_code == 204
    detail = client.get("/api/v1/posts/" + post["id"]).json()
    assert detail["cover_url"] is None
    assert client.get(media["url"]).status_code == 404
    assert client.get(media["thumbnail_url"]).status_code == 404


def test_media_oss_storage_uses_oss_only(
    monkeypatch: pytest.MonkeyPatch, tmp_path
) -> None:
    from app.core import media as media_module
    from app.core.config import settings

    class FakeBucket:
        def __init__(self) -> None:
            self.objects: dict[str, tuple[bytes, dict[str, str]]] = {}
            self.deleted: list[str] = []

        def put_object(
            self, key: str, data: bytes, headers: dict[str, str]
        ) -> None:
            self.objects[key] = (data, headers)

        def delete_object(self, key: str) -> None:
            self.deleted.append(key)
            self.objects.pop(key, None)

    fake_bucket = FakeBucket()
    monkeypatch.setattr(settings, "MEDIA_STORAGE", "oss")
    monkeypatch.setattr(settings, "UPLOAD_DIR", str(tmp_path))
    monkeypatch.setattr(settings, "OSS_ENDPOINT", "https://oss-cn-test.aliyuncs.com")
    monkeypatch.setattr(settings, "OSS_BUCKET", "test-bucket")
    monkeypatch.setattr(settings, "OSS_PUBLIC_BASE_URL", "")
    monkeypatch.setattr(media_module, "oss_bucket", lambda: fake_bucket)

    buffer = io.BytesIO()
    Image.new("RGB", (10, 8), color=(10, 20, 30)).save(buffer, format="PNG")
    saved = media_module.save_media_file(buffer.getvalue())

    original_key = f"media/{saved.storage_key}"
    thumb_key = f"media/thumbnails/{saved.storage_key}"
    stem = saved.storage_key.rsplit(".", 1)[0]
    variant_keys = {
        f"media/thumbnails/{stem}-320.webp",
        f"media/thumbnails/{stem}-320.avif",
        f"media/thumbnails/{stem}-640.avif",
        f"media/thumbnails/{stem}-1280.webp",
        f"media/thumbnails/{stem}-1280.avif",
    }
    expected_keys = {original_key, thumb_key} | variant_keys
    assert set(fake_bucket.objects) == expected_keys
    for key, (data, headers) in fake_bucket.objects.items():
        assert data.startswith(b"RIFF") or data.startswith(b"\x00\x00\x00")
        if key.endswith(".avif"):
            assert headers["Content-Type"] == "image/avif"
        else:
            assert headers["Content-Type"] == "image/webp"
        assert headers["Cache-Control"] == "public, max-age=31536000, immutable"
    assert media_module.media_url(saved.storage_key) == (
        f"https://test-bucket.oss-cn-test.aliyuncs.com/{original_key}"
    )
    assert media_module.media_thumbnail_url(saved.storage_key) == (
        f"https://test-bucket.oss-cn-test.aliyuncs.com/{thumb_key}"
    )
    assert list(tmp_path.rglob("*")) == []
    media_module.delete_media_file(saved.storage_key)
    assert set(fake_bucket.deleted) == expected_keys


def test_profile_password_and_overview(client: TestClient, db_session: Session) -> None:
    _admin_setup(client, db_session)
    updated = client.patch(
        "/api/v1/auth/me",
        json={"display_name": "新名字", "bio": "简介", "email": "new@example.com"},
    )
    assert updated.status_code == 200
    assert updated.json()["display_name"] == "新名字"
    assert updated.json()["email"] == "new@example.com"

    wrong = client.post(
        "/api/v1/auth/change-password",
        json={"current_password": "wrong", "new_password": "newpass123"},
    )
    assert wrong.status_code == 400
    changed = client.post(
        "/api/v1/auth/change-password",
        json={
            "current_password": DEFAULT_PASSWORD,
            "new_password": "newpass123",
        },
    )
    assert changed.status_code == 204

    _create_post(client, title="概览文章", slug="overview-post")
    overview = client.get("/api/v1/overview")
    assert overview.status_code == 200
    data = overview.json()
    assert data["posts_total"] == 1
    assert data["posts_published"] == 1
    assert data["recent_posts"][0]["slug"] == "overview-post"
    assert data["unread_notifications"] >= 1

    client.cookies.clear()
    login = client.post(
        "/api/v1/auth/login",
        json={"username": "testadmin", "password": "newpass123"},
    )
    assert login.status_code == 200


def test_unknown_ids_return_404(client: TestClient, db_session: Session) -> None:
    _admin_setup(client, db_session)
    missing = uuid.uuid4()
    assert client.patch(f"/api/v1/posts/{missing}", json={}).status_code == 404
    assert client.get(f"/api/v1/pages/{missing}").status_code == 404
    assert client.get("/api/v1/public/posts/missing").status_code == 404
    assert client.get("/api/v1/public/categories/missing").status_code == 404
    assert client.get("/api/v1/public/tags/missing").status_code == 404
    assert client.get("/api/v1/public/pages/missing").status_code == 404
