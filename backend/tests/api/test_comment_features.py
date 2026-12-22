import uuid
from datetime import UTC, datetime, timedelta

import pytest
from fastapi.testclient import TestClient
from sqlmodel import Session

from app.models import Comment, CommentStatus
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


def _create_post(client: TestClient, **overrides) -> dict:
    payload = {
        "title": "评论测试文章",
        "slug": "comment-post",
        "content": "正文",
        "status": "published",
        **overrides,
    }
    response = client.post("/api/v1/posts", json=payload)
    assert response.status_code == 201, response.text
    return response.json()


def test_comment_markdown_pagination_and_own_delete(
    client: TestClient, db_session: Session
) -> None:
    _setup_admin(client, db_session)
    post = _create_post(client)
    post_id = uuid.UUID(post["id"])
    base_time = datetime.now(UTC) - timedelta(hours=2)
    for index in range(25):
        db_session.add(
            Comment(
                post_id=post_id,
                author_name=f"访客{index}",
                author_email=f"guest{index}@example.com",
                content=f"第 {index} 条评论 **重点** <script>x</script>",
                status=CommentStatus.APPROVED.value,
                created_at=base_time + timedelta(minutes=index),
            )
        )
    db_session.commit()
    client.cookies.clear()

    first_page = client.get(
        "/api/v1/public/posts/comment-post/comments",
        params={"page": 1, "page_size": 10},
    ).json()
    assert first_page["total"] == 25
    assert first_page["page"] == 1
    assert first_page["pages"] == 3
    assert len(first_page["items"]) == 10
    html = first_page["items"][0]["content_html"]
    assert "<strong>重点</strong>" in html
    assert "<script" not in html

    third_page = client.get(
        "/api/v1/public/posts/comment-post/comments",
        params={"page": 3, "page_size": 10},
    ).json()
    assert len(third_page["items"]) == 5

    # Commenter self-delete using the signed token returned on submit.
    client.cookies.clear()
    site = client.get("/api/v1/public/site").json()["site"]
    assert site["comment_rate_limit_seconds"] == 20
    submitted = client.post(
        "/api/v1/public/posts/comment-post/comments",
        json={
            "author_name": "自带删除",
            "author_email": "delete@example.com",
            "content": "这条评论可以自己删除",
        },
    )
    assert submitted.status_code == 200, submitted.text
    data = submitted.json()
    assert data["id"] and data["delete_token"]
    comment_id = data["id"]
    assert (
        client.delete(
            f"/api/v1/public/comments/{comment_id}", params={"token": "bad"}
        ).status_code
        == 404
    )
    assert (
        client.delete(
            f"/api/v1/public/comments/{comment_id}", params={"token": data["delete_token"]}
        ).status_code
        == 204
    )
    assert db_session.get(Comment, uuid.UUID(comment_id)) is None


def test_comment_antispam_settings_and_reply_email(
    client: TestClient, db_session: Session, monkeypatch: pytest.MonkeyPatch
) -> None:
    _setup_admin(client, db_session)
    _create_post(client)
    updated = client.put(
        "/api/v1/settings/site",
        json={
            "value": {
                "comment_blocked_keywords": ["spam", "广告"],
                "comment_rate_limit_seconds": 60,
                "comment_max_links": 1,
            }
        },
    )
    assert updated.status_code == 200, updated.text
    client.cookies.clear()

    blocked = client.post(
        "/api/v1/public/posts/comment-post/comments",
        json={
            "author_name": "路人",
            "author_email": "a@example.com",
            "content": "包含 SPAM 关键词",
        },
    )
    assert blocked.status_code == 422
    assert "不允许" in blocked.json()["detail"]

    too_many_links = client.post(
        "/api/v1/public/posts/comment-post/comments",
        json={
            "author_name": "路人",
            "author_email": "a@example.com",
            "content": "https://a.example https://b.example",
        },
    )
    assert too_many_links.status_code == 422

    first = client.post(
        "/api/v1/public/posts/comment-post/comments",
        json={
            "author_name": "路人",
            "author_email": "a@example.com",
            "content": "正常评论",
        },
    )
    assert first.status_code == 200, first.text
    too_fast = client.post(
        "/api/v1/public/posts/comment-post/comments",
        json={
            "author_name": "路人",
            "author_email": "a@example.com",
            "content": "又来一条正常评论",
        },
    )
    assert too_fast.status_code == 429

    # Admin reply sends a reply-email notification to the target commenter.
    comment = db_session.get(Comment, uuid.UUID(first.json()["id"]))
    assert comment is not None
    comment.status = CommentStatus.APPROVED.value
    db_session.add(comment)
    db_session.commit()

    captured: list[dict] = []
    from app.api.routes import admin_comments

    monkeypatch.setattr(
        admin_comments,
        "notify_comment_reply",
        lambda **kwargs: captured.append(kwargs),
    )
    _login(client)
    reply = client.post(
        f"/api/v1/comments/{comment.id}/reply",
        json={"content": "作者的回复"},
    )
    assert reply.status_code == 201, reply.text
    assert len(captured) == 1
    assert captured[0]["to_addr"] == "a@example.com"
    assert captured[0]["reply_content"] == "作者的回复"
    assert captured[0]["post_slug"] == "comment-post"
