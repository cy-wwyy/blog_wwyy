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


def _create_post(client: TestClient, **overrides) -> dict:
    payload = {
        "title": "测试文章",
        "content": "正文内容。",
        "status": "published",
        **overrides,
    }
    response = client.post("/api/v1/posts", json=payload)
    assert response.status_code == 201, response.text
    return response.json()


def test_search_ranking_pagination_and_snippet(
    client: TestClient, db_session: Session
) -> None:
    _setup_admin(client, db_session)
    _create_post(
        client,
        title="无关标题",
        slug="body-match",
        content="这里反复提到关键词 关键词 关键词。",
    )
    _create_post(client, title="正文里的关键词", slug="summary-match", summary="摘要包含关键词")
    _create_post(client, title="关键词", slug="exact-title", content="普通正文")
    client.cookies.clear()

    first_page = client.get(
        "/api/v1/public/search", params={"q": "关键词", "page": 1, "page_size": 2}
    ).json()
    assert first_page["total"] == 3
    assert first_page["page"] == 1
    assert first_page["pages"] == 2
    assert len(first_page["items"]) == 2
    # Exact title match wins over summary/content matches.
    assert first_page["items"][0]["slug"] == "exact-title"

    second_page = client.get(
        "/api/v1/public/search", params={"q": "关键词", "page": 2, "page_size": 2}
    ).json()
    assert len(second_page["items"]) == 1
    assert second_page["items"][0]["slug"] == "body-match"
    assert "关键词" in (second_page["items"][0]["excerpt"] or "")

    # Legacy limit parameter still works.
    legacy = client.get(
        "/api/v1/public/search", params={"q": "关键词", "limit": 1}
    ).json()
    assert len(legacy["items"]) == 1
    assert legacy["page_size"] == 1

    # Wildcards are escaped, so a literal % does not match every post.
    wildcard = client.get("/api/v1/public/search", params={"q": "%"}).json()
    assert wildcard["total"] == 0

    empty = client.get("/api/v1/public/search", params={"q": "   "}).json()
    assert empty["total"] == 0
    assert empty["pages"] == 0
