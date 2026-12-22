import json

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


def test_backup_import_merge_replace_and_snapshots(
    client: TestClient, db_session: Session
) -> None:
    make_user(db_session, username="testadmin", email="admin@example.com")
    _login(client)
    category = client.post(
        "/api/v1/categories", json={"name": "技术", "slug": "tech"}
    ).json()
    tag = client.post("/api/v1/tags", json={"name": "备份", "slug": "backup"}).json()
    first = client.post(
        "/api/v1/posts",
        json={
            "title": "备份标题",
            "slug": "backup-post",
            "content": "备份正文",
            "status": "published",
            "category_id": category["id"],
            "tag_ids": [tag["id"]],
        },
    )
    assert first.status_code == 201, first.text
    assert client.post(
        "/api/v1/pages",
        json={"title": "关于", "slug": "about", "content": "关于内容"},
    ).status_code == 201
    exported = client.get("/api/v1/backup/export.json").json()
    assert "subscribers" in exported
    assert exported["posts"][0]["title"] == "备份标题"
    assert "password_hash" not in exported["posts"][0]

    # Change the post and add another one; merge import restores backup rows
    # without deleting extra content.
    first_id = first.json()["id"]
    client.patch(f"/api/v1/posts/{first_id}", json={"title": "修改后的标题"})
    extra = client.post(
        "/api/v1/posts",
        json={"title": "额外文章", "slug": "extra-post", "content": "x", "status": "published"},
    )
    assert extra.status_code == 201
    merged = client.post(
        "/api/v1/backup/import", json={"mode": "merge", "data": exported}
    )
    assert merged.status_code == 200, merged.text
    body = merged.json()
    assert body["mode"] == "merge"
    assert body["imported"]["posts"] == 1
    assert client.get(f"/api/v1/posts/{first_id}").json()["title"] == "备份标题"
    assert client.get(f"/api/v1/posts/{extra.json()['id']}").status_code == 200

    # Replace import wipes content tables and restores the backup only.
    replaced = client.post(
        "/api/v1/backup/import", json={"mode": "replace", "data": exported}
    )
    assert replaced.status_code == 200, replaced.text
    posts_after = client.get("/api/v1/posts", params={"page_size": 50}).json()
    assert [item["slug"] for item in posts_after["items"]] == ["backup-post"]
    assert posts_after["items"][0]["category"]["slug"] == "tech"
    assert [tag_item["slug"] for tag_item in posts_after["items"][0]["tags"]] == ["backup"]
    assert client.get("/api/v1/pages").json()["total"] == 1

    bad = client.post(
        "/api/v1/backup/import", json={"mode": "merge", "data": {"foo": "bar"}}
    )
    assert bad.status_code == 422

    # Snapshots: create, list, download, prune and delete.
    created_ids: list[str] = []
    for _ in range(8):
        snapshot = client.post("/api/v1/backup/snapshots")
        assert snapshot.status_code == 201, snapshot.text
        created_ids.append(snapshot.json()["id"])
    listing = client.get("/api/v1/backup/snapshots").json()
    assert listing["total"] == 7
    assert listing["items"][0]["trigger"] == "manual"
    assert listing["items"][0]["size_bytes"] > 0
    newest_id = listing["items"][0]["id"]
    download = client.get(f"/api/v1/backup/snapshots/{newest_id}/download")
    assert download.status_code == 200
    assert "attachment" in download.headers["content-disposition"]
    snapshot_data = json.loads(download.text)
    assert snapshot_data["posts"][0]["slug"] == "backup-post"
    assert client.delete(f"/api/v1/backup/snapshots/{newest_id}").status_code == 204
    assert (
        client.get(f"/api/v1/backup/snapshots/{newest_id}/download").status_code == 404
    )
    assert client.get("/api/v1/backup/snapshots").json()["total"] == 6
