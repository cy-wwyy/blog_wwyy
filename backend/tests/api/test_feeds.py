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


def test_rss_atom_json_and_taxonomy_feeds(
    client: TestClient, db_session: Session
) -> None:
    _setup_admin(client, db_session)
    category = client.post(
        "/api/v1/categories", json={"name": "技术", "slug": "tech"}
    ).json()
    tag = client.post("/api/v1/tags", json={"name": "Python", "slug": "python"}).json()
    created = client.post(
        "/api/v1/posts",
        json={
            "title": "Feed 测试文章",
            "slug": "feed-post",
            "content": "正文 **加粗内容** 与表格\n\n| a | b |\n|---|---|\n| 1 | 2 |",
            "status": "published",
            "category_id": category["id"],
            "tag_ids": [tag["id"]],
        },
    )
    assert created.status_code == 201, created.text
    client.post(
        "/api/v1/posts",
        json={
            "title": "另一篇",
            "slug": "other-post",
            "content": "另一篇正文",
            "status": "published",
        },
    )
    client.cookies.clear()

    rss = client.get("/api/v1/public/feed.xml")
    assert rss.status_code == 200
    assert "application/rss+xml" in rss.headers["content-type"]
    assert "<content:encoded><![CDATA[" in rss.text
    assert "<strong>加粗内容</strong>" in rss.text
    assert "<category>Python</category>" in rss.text
    assert 'xmlns:atom="http://www.w3.org/2005/Atom"' in rss.text

    summary_rss = client.get("/api/v1/public/feed.xml", params={"full": False})
    assert "<content:encoded>" not in summary_rss.text

    atom = client.get("/api/v1/public/atom.xml")
    assert atom.status_code == 200
    assert "application/atom+xml" in atom.headers["content-type"]
    assert "<feed xmlns=\"http://www.w3.org/2005/Atom\">" in atom.text
    assert '<content type="html">' in atom.text
    assert "加粗内容" in atom.text
    atom_summary = client.get("/api/v1/public/atom.xml", params={"full": False})
    assert '<content type="html">' not in atom_summary.text

    json_feed = client.get("/api/v1/public/feed.json")
    assert json_feed.status_code == 200
    assert "application/feed+json" in json_feed.headers["content-type"]
    data = json.loads(json_feed.text)
    assert data["version"] == "https://jsonfeed.org/version/1.1"
    item = next(item for item in data["items"] if item["title"] == "Feed 测试文章")
    assert "<strong>加粗内容</strong>" in item["content_html"]
    assert item["tags"] == ["Python"]
    json_summary = json.loads(
        client.get("/api/v1/public/feed.json", params={"full": False}).text
    )
    assert "content_html" not in json_summary["items"][0]

    category_feed = client.get("/api/v1/public/feed/category/tech")
    assert category_feed.status_code == 200
    assert "Feed 测试文章" in category_feed.text
    assert "另一篇" not in category_feed.text
    tag_feed = client.get("/api/v1/public/feed/tag/python")
    assert tag_feed.status_code == 200
    assert "Feed 测试文章" in tag_feed.text
    assert "另一篇" not in tag_feed.text
    filtered_json = json.loads(
        client.get("/api/v1/public/feed.json", params={"category": "tech"}).text
    )
    filtered_titles = [
        item["slug"] if "slug" in item else item["title"]
        for item in filtered_json["items"]
    ]
    assert filtered_titles == ["Feed 测试文章"]

    assert client.get("/api/v1/public/feed.xml", params={"category": "missing"}).status_code == 404
    assert client.get("/api/v1/public/feed.xml", params={"tag": "missing"}).status_code == 404
