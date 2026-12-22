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


def test_post_trend_referrers_and_popular_rankings(
    client: TestClient, db_session: Session
) -> None:
    make_user(db_session, username="testadmin", email="admin@example.com")
    _login(client)
    post = client.post(
        "/api/v1/posts",
        json={
            "title": "统计测试文章",
            "slug": "stats-post",
            "content": "正文",
            "status": "published",
        },
    )
    assert post.status_code == 201
    post_id = post.json()["id"]
    second = client.post(
        "/api/v1/posts",
        json={
            "title": "第二篇统计",
            "slug": "stats-second",
            "content": "正文",
            "status": "published",
        },
    )
    assert second.status_code == 201
    second_id = second.json()["id"]
    client.cookies.clear()

    visitor_a = {
        "X-Forwarded-For": "203.0.113.30",
        "User-Agent": "UA-A",
    }
    visitor_b = {
        "X-Forwarded-For": "203.0.113.31",
        "User-Agent": "UA-B",
    }
    assert (
        client.post(
            "/api/v1/public/posts/stats-post/view",
            headers=visitor_a,
            json={"referrer": "https://news.example.com/article"},
        ).json()["views"]
        == 1
    )
    # Duplicate visit same visitor/day is ignored.
    assert (
        client.post(
            "/api/v1/public/posts/stats-post/view",
            headers=visitor_a,
            json={"referrer": "https://news.example.com/article"},
        ).json()["counted"]
        is False
    )
    assert (
        client.post(
            "/api/v1/public/posts/stats-post/view",
            headers=visitor_b,
            json={"referrer": "https://search.example.org/q?x=1"},
        ).json()["views"]
        == 2
    )
    # No referrer counts as direct visit.
    visitor_c = {"X-Forwarded-For": "203.0.113.32", "User-Agent": "UA-C"}
    client.post("/api/v1/public/posts/stats-second/view", headers=visitor_c)
    # Invalid referrer scheme is ignored.
    visitor_d = {"X-Forwarded-For": "203.0.113.33", "User-Agent": "UA-D"}
    client.post(
        "/api/v1/public/posts/stats-second/view",
        headers=visitor_d,
        json={"referrer": "javascript:alert(1)"},
    )

    _login(client)
    response = client.get(f"/api/v1/stats/post/{post_id}", params={"days": 7})
    assert response.status_code == 200, response.text
    stats = response.json()
    assert stats["total_views"] == 2
    assert stats["days"] == 7
    assert len(stats["points"]) == 7
    assert stats["points"][-1]["views"] == 2
    assert stats["points"][-1]["visitors"] == 2
    labels = {item["referrer"]: item for item in stats["referrers"]}
    assert labels["news.example.com"]["views"] == 1
    assert labels["search.example.org"]["views"] == 1

    second_stats = client.get(f"/api/v1/stats/post/{second_id}").json()
    second_labels = {item["referrer"]: item for item in second_stats["referrers"]}
    assert second_labels["直接访问"]["views"] == 2

    popular_7 = client.get("/api/v1/stats/popular", params={"period": "7"}).json()
    assert popular_7["period"] == "7"
    assert [item["id"] for item in popular_7["items"]] == [post_id, second_id]
    assert popular_7["items"][0]["views"] == 2
    assert popular_7["items"][0]["total_views"] == 2

    popular_all = client.get("/api/v1/stats/popular", params={"period": "all"}).json()
    assert {item["id"] for item in popular_all["items"]} == {post_id, second_id}

    referrers = client.get("/api/v1/stats/referrers", params={"days": 7}).json()
    global_labels = {item["referrer"]: item for item in referrers["items"]}
    assert global_labels["news.example.com"]["views"] == 1
    assert global_labels["直接访问"]["views"] == 2

    assert client.get("/api/v1/stats/post/00000000-0000-0000-0000-000000000000").status_code == 404
    assert client.get(f"/api/v1/stats/post/{post_id}", params={"days": 0}).status_code == 422
