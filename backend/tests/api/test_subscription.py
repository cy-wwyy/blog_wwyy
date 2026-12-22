from datetime import UTC, datetime, timedelta
from urllib.parse import parse_qs, urlsplit

import pytest
from fastapi.testclient import TestClient
from sqlmodel import Session, select

from app.models import Subscriber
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


def test_subscription_double_opt_in_notifications_and_unsubscribe(
    client: TestClient, db_session: Session, monkeypatch: pytest.MonkeyPatch
) -> None:
    from app.api.routes import admin_posts, public_subscription

    confirm_calls: list[dict] = []
    post_calls: list[dict] = []
    monkeypatch.setattr(
        public_subscription,
        "notify_subscription_confirm",
        lambda **kwargs: confirm_calls.append(kwargs),
    )
    monkeypatch.setattr(
        admin_posts,
        "notify_subscribers_new_post",
        lambda **kwargs: post_calls.append(kwargs),
    )

    _setup_admin(client, db_session)
    updated = client.put(
        "/api/v1/settings/site", json={"value": {"subscription_enabled": True}}
    )
    assert updated.status_code == 200, updated.text
    client.cookies.clear()

    subscribed = client.post(
        "/api/v1/public/subscribe", json={"email": "Reader@Example.com"}
    )
    assert subscribed.status_code == 200, subscribed.text
    assert subscribed.json()["status"] == "pending"
    assert len(confirm_calls) == 1
    confirm_url = confirm_calls[0]["confirm_url"]
    parsed = urlsplit(confirm_url)
    confirm_query = parse_qs(parsed.query)
    subscriber = db_session.exec(select(Subscriber)).first()
    assert subscriber is not None
    assert subscriber.email == "reader@example.com"
    assert subscriber.status == "pending"
    assert confirm_query["id"] == [str(subscriber.id)]

    invalid = client.get(
        f"/api/v1/public/subscription/confirm?id={subscriber.id}&token=bad",
        follow_redirects=False,
    )
    assert invalid.status_code == 302
    assert "status=invalid" in invalid.headers["location"]

    confirmed = client.get(
        f"{parsed.path}?{parsed.query}", follow_redirects=False
    )
    assert confirmed.status_code == 302
    assert "status=confirmed" in confirmed.headers["location"]
    db_session.refresh(subscriber)
    assert subscriber.status == "confirmed"
    assert subscriber.confirmed_at is not None

    # Subscribing again does not resend the confirmation email.
    again = client.post(
        "/api/v1/public/subscribe", json={"email": "reader@example.com"}
    )
    assert again.json()["status"] == "confirmed"
    assert len(confirm_calls) == 1

    _login(client)
    subscribers = client.get("/api/v1/subscribers").json()
    assert subscribers["total"] == 1
    assert subscribers["items"][0]["email"] == "reader@example.com"
    assert subscribers["items"][0]["status"] == "confirmed"
    client.cookies.clear()

    # Publishing a live post notifies confirmed subscribers.
    created = client.post(
        "/api/v1/posts",
        json={
            "title": "订阅通知测试",
            "slug": "notify-post",
            "content": "正文",
            "status": "published",
        },
    )
    assert created.status_code == 401  # unauthenticated
    _login(client)
    created = client.post(
        "/api/v1/posts",
        json={
            "title": "订阅通知测试",
            "slug": "notify-post",
            "content": "正文",
            "status": "published",
        },
    )
    assert created.status_code == 201
    assert len(post_calls) == 1
    recipients = post_calls[0]["recipients"]
    assert recipients[0][0] == "reader@example.com"
    unsubscribe_url = recipients[0][1]

    # Updating an already-published post does not notify again.
    client.patch(f"/api/v1/posts/{created.json()['id']}", json={"title": "改标题"})
    assert len(post_calls) == 1

    # Scheduled posts notify only when published now.
    future = (datetime.now(UTC) + timedelta(days=1)).isoformat()
    scheduled = client.post(
        "/api/v1/posts",
        json={
            "title": "定时订阅通知",
            "slug": "notify-scheduled",
            "content": "正文",
            "status": "published",
            "published_at": future,
        },
    )
    assert scheduled.status_code == 201
    assert len(post_calls) == 1
    assert client.post(f"/api/v1/posts/{scheduled.json()['id']}/publish-now").status_code == 200
    assert len(post_calls) == 2

    # Unsubscribe link disables future notifications.
    parsed_unsub = urlsplit(unsubscribe_url)
    unsubscribed = client.get(
        f"{parsed_unsub.path}?{parsed_unsub.query}", follow_redirects=False
    )
    assert unsubscribed.status_code == 302
    assert "status=unsubscribed" in unsubscribed.headers["location"]
    db_session.refresh(subscriber)
    assert subscriber.status == "unsubscribed"

    client.post(
        "/api/v1/posts",
        json={"title": "不应发送", "slug": "no-notify", "content": "正文", "status": "published"},
    )
    assert len(post_calls) == 2

    _login(client)
    listed = client.get("/api/v1/subscribers").json()
    assert listed["items"][0]["status"] == "unsubscribed"
    assert client.delete(f"/api/v1/subscribers/{subscriber.id}").status_code == 204
    assert client.get("/api/v1/subscribers").json()["total"] == 0

    client.put("/api/v1/settings/site", json={"value": {"subscription_enabled": False}})
    client.cookies.clear()
    disabled = client.post("/api/v1/public/subscribe", json={"email": "x@example.com"})
    assert disabled.status_code == 403
