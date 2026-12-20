import io
import zipfile
from datetime import UTC, datetime, timedelta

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


def test_view_tracking_schedule_and_preview(client: TestClient, db_session: Session) -> None:
    _admin_setup(client, db_session)
    _create_post(client, title="访问统计", slug="view-test", content="## 第一部分\n\n正文")
    # Author's own visit is not counted.
    author_view = client.post("/api/v1/public/posts/view-test/view")
    assert author_view.json() == {"views": 0, "counted": False}

    client.cookies.clear()
    visitor_a = {"X-Forwarded-For": "203.0.113.20", "User-Agent": "UA-A"}
    visitor_b = {"X-Forwarded-For": "203.0.113.21", "User-Agent": "UA-B"}
    assert client.post("/api/v1/public/posts/view-test/view", headers=visitor_a).json() == {
        "views": 1,
        "counted": True,
    }
    # Refreshing or revisiting the same day does not increment again.
    assert client.post("/api/v1/public/posts/view-test/view", headers=visitor_a).json() == {
        "views": 1,
        "counted": False,
    }
    assert client.get("/api/v1/public/posts/view-test").json()["views"] == 1
    assert client.post("/api/v1/public/posts/view-test/view", headers=visitor_b).json() == {
        "views": 2,
        "counted": True,
    }

    _login(client)
    overview = client.get("/api/v1/overview").json()
    assert overview["views_today"] == 2
    assert overview["visitors_today"] == 2
    assert overview["views_7d"] == 2
    assert overview["visitors_7d"] == 2
    assert len(overview["daily_views"]) == 14
    assert overview["daily_views"][-1]["views"] == 2
    assert overview["daily_views"][-1]["visitors"] == 2

    future = datetime.now(UTC) + timedelta(days=2)
    scheduled = _create_post(
        client,
        title="定时文章",
        slug="scheduled-post",
        published_at=future.isoformat(),
    )
    assert scheduled["is_scheduled"] is True
    client.cookies.clear()
    assert client.get("/api/v1/public/posts/scheduled-post").status_code == 404
    assert "scheduled-post" not in {
        item["slug"] for item in client.get("/api/v1/public/posts").json()["items"]
    }

    _login(client)
    admin_detail = client.get(f"/api/v1/posts/{scheduled['id']}").json()
    token = admin_detail["preview_token"]
    assert token
    client.cookies.clear()
    assert (
        client.get(
            f"/api/v1/public/preview/{scheduled['id']}", params={"token": "wrong"}
        ).status_code
        == 404
    )
    preview = client.get(
        f"/api/v1/public/preview/{scheduled['id']}", params={"token": token}
    )
    assert preview.status_code == 200
    assert preview.json()["title"] == "定时文章"
    assert preview.json()["locked"] is False
    assert "正文内容" in preview.json()["content_html"]
    assert preview.json()["toc"] == [{"id": "小节", "text": "小节", "level": 2}]

    _login(client)
    past = client.patch(
        f"/api/v1/posts/{scheduled['id']}",
        json={"published_at": (datetime.now(UTC) - timedelta(hours=1)).isoformat()},
    )
    assert past.status_code == 200
    assert past.json()["is_scheduled"] is False
    client.cookies.clear()
    assert client.get("/api/v1/public/posts/scheduled-post").status_code == 200


def test_series_batch_and_sorting(client: TestClient, db_session: Session) -> None:
    _admin_setup(client, db_session)
    created = client.post(
        "/api/v1/series",
        json={"name": "Python 进阶", "slug": "python", "description": "系列简介"},
    )
    assert created.status_code == 201, created.text
    series = created.json()
    duplicate = client.post(
        "/api/v1/series", json={"name": "另一个", "slug": "python"}
    )
    assert duplicate.status_code == 409

    first = _create_post(
        client,
        title="第一篇",
        slug="series-1",
        series_id=series["id"],
        series_order=2,
        published_at=(datetime.now(UTC) - timedelta(days=2)).isoformat(),
    )
    second = _create_post(
        client,
        title="第二篇",
        slug="series-2",
        series_id=series["id"],
        series_order=1,
        published_at=(datetime.now(UTC) - timedelta(days=1)).isoformat(),
    )
    draft = _create_post(
        client,
        title="草稿篇",
        slug="series-draft",
        status="draft",
        series_id=series["id"],
        series_order=0,
    )

    client.cookies.clear()
    public_list = client.get("/api/v1/public/series").json()
    assert public_list[0]["slug"] == "python"
    assert public_list[0]["post_count"] == 2
    assert len(public_list[0]["latest_posts"]) == 2
    public_series = client.get("/api/v1/public/series/python").json()
    assert [item["slug"] for item in public_series["posts"]["items"]] == [
        "series-2",
        "series-1",
    ]
    detail = client.get("/api/v1/public/posts/series-1").json()
    assert detail["series"]["slug"] == "python"
    assert [item["slug"] for item in detail["series_posts"]] == ["series-2", "series-1"]
    assert client.get("/api/v1/public/posts/series-draft").status_code == 404

    _login(client)
    published_batch = client.post(
        "/api/v1/posts/batch",
        json={"ids": [draft["id"]], "action": "publish"},
    )
    assert published_batch.json()["updated"] == 1
    draft_after = client.get(f"/api/v1/posts/{draft['id']}").json()
    assert draft_after["status"] == "published"

    by_published = client.get(
        "/api/v1/posts", params={"sort": "published", "page_size": 50}
    ).json()["items"]
    assert [item["slug"] for item in by_published][:2] == ["series-draft", "series-2"]
    by_created = client.get(
        "/api/v1/posts", params={"sort": "created", "page_size": 50}
    ).json()["items"]
    assert by_created[0]["slug"] == "series-draft"
    by_views = client.get(
        "/api/v1/posts", params={"sort": "views", "page_size": 50}
    ).json()["items"]
    assert len(by_views) == 3

    drafts = client.post(
        "/api/v1/posts/batch",
        json={"ids": [first["id"], second["id"]], "action": "draft"},
    )
    assert drafts.json()["updated"] == 2
    assert client.get(f"/api/v1/posts/{first['id']}").json()["status"] == "draft"

    deleted = client.post(
        "/api/v1/posts/batch", json={"ids": [draft["id"]], "action": "delete"}
    )
    assert deleted.json()["updated"] == 1
    assert client.get(f"/api/v1/posts/{draft['id']}").status_code == 404

    renamed = client.patch(
        f"/api/v1/series/{series['id']}",
        json={"name": "Python 深入", "slug": "python-deep"},
    )
    assert renamed.json()["name"] == "Python 深入"
    assert renamed.json()["post_count"] == 2
    assert client.delete(f"/api/v1/series/{series['id']}").status_code == 204
    assert client.get(f"/api/v1/posts/{first['id']}").json()["series_id"] is None


def test_guestbook_moderation_and_settings(client: TestClient, db_session: Session) -> None:
    _admin_setup(client, db_session)
    payload = {
        "author_name": "访客甲",
        "author_email": "guest@example.com",
        "author_website": "example.org",
        "content": "第一次留言！",
    }
    headers = {"X-Forwarded-For": "198.51.100.30"}
    client.cookies.clear()
    created = client.post("/api/v1/public/guestbook", json=payload, headers=headers)
    assert created.status_code == 200, created.text
    assert created.json()["status"] == "pending"
    too_fast = client.post("/api/v1/public/guestbook", json=payload, headers=headers)
    assert too_fast.status_code == 429
    assert client.get("/api/v1/public/guestbook").json()["total"] == 0

    _login(client)
    pending = client.get("/api/v1/guestbook", params={"status": "pending"}).json()
    assert pending["pending_count"] == 1
    message_id = pending["items"][0]["id"]
    found = client.get("/api/v1/guestbook", params={"q": "访客甲"}).json()
    assert found["total"] == 1
    approved = client.patch(
        f"/api/v1/guestbook/{message_id}", json={"status": "approved"}
    )
    assert approved.status_code == 200
    assert approved.json()["status"] == "approved"

    client.cookies.clear()
    listing = client.get("/api/v1/public/guestbook").json()
    assert listing["total"] == 1
    assert listing["items"][0]["author_website"] == "https://example.org"
    assert "author_email" not in listing["items"][0]
    reply = client.post(
        "/api/v1/public/guestbook",
        json={**payload, "author_name": "访客乙", "content": "欢迎欢迎", "parent_id": message_id},
        headers={"X-Forwarded-For": "198.51.100.31"},
    )
    assert reply.status_code == 200

    _login(client)
    author_reply = client.post(
        f"/api/v1/guestbook/{message_id}/reply", json={"content": "谢谢来访～"}
    )
    assert author_reply.status_code == 201
    assert author_reply.json()["is_author"] is True
    assert author_reply.json()["status"] == "approved"

    # Disabling comments also closes the guestbook.
    updated = client.put(
        "/api/v1/settings/site",
        json={"value": {"comments_enabled": False, "icp_number": "京ICP备12345678号"}},
    )
    assert updated.status_code == 200
    assert updated.json()["site"]["comments_enabled"] is False
    client.cookies.clear()
    blocked = client.post(
        "/api/v1/public/guestbook", json=payload, headers={"X-Forwarded-For": "198.51.100.32"}
    )
    assert blocked.status_code == 403

    _login(client)
    batch = client.post(
        "/api/v1/guestbook/batch",
        json={"ids": [message_id], "action": "delete"},
    )
    assert batch.json()["updated"] == 1
    assert client.get("/api/v1/public/guestbook").json()["total"] == 0


def test_revisions_restore_comments_batch_and_media_filters(
    client: TestClient, db_session: Session
) -> None:
    _admin_setup(client, db_session)
    post = _create_post(client, title="版本一", slug="revision-post", content="第一版内容")
    draft = _create_post(client, title="草稿", slug="draft-rev", status="draft", content="草稿一")
    assert client.get(f"/api/v1/posts/{draft['id']}/revisions").json()["total"] == 0

    updated = client.patch(
        f"/api/v1/posts/{post['id']}", json={"content": "第二版内容", "summary": "新摘要"}
    )
    assert updated.status_code == 200
    revisions = client.get(f"/api/v1/posts/{post['id']}/revisions").json()
    assert revisions["total"] == 1
    old_revision = revisions["items"][0]
    assert old_revision["content"] == "第一版内容"
    assert old_revision["title"] == "版本一"

    restored = client.post(
        f"/api/v1/posts/{post['id']}/revisions/{old_revision['id']}/restore"
    )
    assert restored.status_code == 200
    assert restored.json()["content"] == "第一版内容"
    assert restored.json()["title"] == "版本一"
    assert client.get(f"/api/v1/posts/{post['id']}/revisions").json()["total"] == 2
    assert (
        client.delete(
            f"/api/v1/posts/{post['id']}/revisions/{old_revision['id']}"
        ).status_code
        == 204
    )

    # Comment search and batch moderation.
    client.cookies.clear()
    comment_payload = {
        "author_name": "评论者甲",
        "author_email": "c@example.com",
        "content": "非常有用的一篇文章",
    }
    first = client.post(
        "/api/v1/public/posts/revision-post/comments",
        json=comment_payload,
        headers={"X-Forwarded-For": "198.51.100.40"},
    )
    second = client.post(
        "/api/v1/public/posts/revision-post/comments",
        json={**comment_payload, "author_name": "评论者乙", "content": "赞同"},
        headers={"X-Forwarded-For": "198.51.100.41"},
    )
    assert first.status_code == 200 and second.status_code == 200
    _login(client)
    searched = client.get("/api/v1/comments", params={"q": "有用"}).json()
    assert searched["total"] == 1
    ids = [item["id"] for item in client.get("/api/v1/comments").json()["items"]]
    batch = client.post(
        "/api/v1/comments/batch", json={"ids": ids, "action": "approve"}
    )
    assert batch.json()["updated"] == 2
    client.cookies.clear()
    assert (
        client.get("/api/v1/public/posts/revision-post/comments").json()["total"] == 2
    )

    # Media search / usage / sort.
    _login(client)
    buffer = io.BytesIO()
    Image.new("RGB", (6, 4), color=(0, 128, 255)).save(buffer, format="PNG")
    png = buffer.getvalue()
    used = client.post("/api/v1/media", files={"file": ("cover-used.png", png, "image/png")})
    unused = client.post("/api/v1/media", files={"file": ("unused-photo.png", png, "image/png")})
    assert used.status_code == 201 and unused.status_code == 201
    used_id = used.json()["id"]
    client.patch(f"/api/v1/posts/{post['id']}", json={"cover_media_id": used_id})
    all_media = client.get("/api/v1/media", params={"page_size": 50}).json()
    flags = {item["original_name"]: item["is_used"] for item in all_media["items"]}
    assert flags["cover-used.png"] is True
    assert flags["unused-photo.png"] is False
    unused_only = client.get(
        "/api/v1/media", params={"unused": True, "page_size": 50}
    ).json()
    assert [item["original_name"] for item in unused_only["items"]] == [
        "unused-photo.png"
    ]
    searched_media = client.get("/api/v1/media", params={"q": "unused"}).json()
    assert searched_media["total"] == 1
    sorted_media = client.get(
        "/api/v1/media", params={"sort": "name", "page_size": 50}
    ).json()
    names = [item["original_name"] for item in sorted_media["items"]]
    assert names == sorted(names)
    assert client.delete(f"/api/v1/media/{used.json()['id']}").status_code == 204
    assert client.delete(f"/api/v1/media/{unused.json()['id']}").status_code == 204


def test_notification_settings_export_and_random(
    client: TestClient, db_session: Session
) -> None:
    _admin_setup(client, db_session)
    updated = client.put(
        "/api/v1/settings/site",
        json={
            "value": {
                "title": "微云",
                "site_url": "https://example.com",
                "site_started_at": "2025-01-01",
                "icp_number": "京ICP备00000001号",
                "analytics_script": "<script>window.dataLayer=[];</script>",
            }
        },
    )
    assert updated.status_code == 200
    social = client.put(
        "/api/v1/settings/social",
        json={"value": {"x_url": "https://x.com/example", "bilibili_url": "https://space.bilibili.com/1"}},
    )
    assert social.status_code == 200
    assert social.json()["social"]["x_url"] == "https://x.com/example"
    notify = client.put(
        "/api/v1/settings/notify",
        json={
            "value": {
                "webhook_enabled": True,
                "webhook_url": "https://hooks.example.com/notify",
                "email_enabled": True,
                "email_to": "owner@example.com",
            }
        },
    )
    assert notify.status_code == 200
    assert notify.json()["notifications"]["webhook_enabled"] is True
    settings = client.get("/api/v1/settings").json()
    assert settings["notifications"]["email_to"] == "owner@example.com"

    client.cookies.clear()
    public_site = client.get("/api/v1/public/site").json()
    assert public_site["site"]["icp_number"] == "京ICP备00000001号"
    assert public_site["site"]["site_url"] == "https://example.com"
    assert "notifications" not in public_site
    assert client.get("/api/v1/public/random-post").json()["post"] is None

    _login(client)
    post = _create_post(client, title="导出文章", slug="export-post", content="# 标题\n\n正文")
    page = client.post(
        "/api/v1/pages", json={"title": "关于", "slug": "about", "content": "关于内容"}
    )
    assert page.status_code == 201
    random_post = client.get("/api/v1/public/random-post").json()["post"]
    assert random_post["slug"] == "export-post"

    exported = client.get("/api/v1/backup/export.json")
    assert exported.status_code == 200
    assert "attachment" in exported.headers["content-disposition"]
    payload = exported.json()
    assert payload["site_settings"]["site"]["title"] == "微云"
    assert payload["posts"][0]["slug"] == "export-post"
    assert "password_hash" not in payload["posts"][0]
    assert payload["pages"][0]["slug"] == "about"

    archive = client.get("/api/v1/backup/markdown.zip")
    assert archive.status_code == 200
    with zipfile.ZipFile(io.BytesIO(archive.content)) as bundle:
        names = set(bundle.namelist())
        assert "posts/export-post.md" in names
        assert "pages/about.md" in names
        content = bundle.read("posts/export-post.md").decode("utf-8")
        assert 'title: "导出文章"' in content
        assert "正文" in content

    # Comments can be turned off globally.
    client.put("/api/v1/settings/site", json={"value": {"comments_enabled": False}})
    client.cookies.clear()
    blocked_comment = client.post(
        "/api/v1/public/posts/export-post/comments",
        json={
            "author_name": "访客",
            "author_email": "v@example.com",
            "content": "评论",
        },
        headers={"X-Forwarded-For": "198.51.100.50"},
    )
    assert blocked_comment.status_code == 403
    assert post["id"]
