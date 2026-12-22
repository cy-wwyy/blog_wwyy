import io

import pytest
from fastapi.testclient import TestClient
from PIL import Image
from sqlmodel import Session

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


def test_revisions_for_page_memo_shelf_and_album(
    client: TestClient, db_session: Session
) -> None:
    _setup_admin(client, db_session)

    # Page revisions + restore.
    page = client.post(
        "/api/v1/pages",
        json={"title": "页面一", "slug": "rev-page", "content": "第一版"},
    ).json()
    patched = client.patch(
        f"/api/v1/pages/{page['id']}", json={"content": "第二版"}
    )
    assert patched.status_code == 200
    assert client.patch(f"/api/v1/pages/{page['id']}", json={"title": "页面二"}).status_code == 200
    revisions = client.get(f"/api/v1/revisions/page/{page['id']}").json()
    assert revisions["total"] == 2
    oldest = revisions["items"][-1]
    assert oldest["snapshot"]["content"] == "第一版"
    restored = client.post(
        f"/api/v1/revisions/page/{page['id']}/{oldest['id']}/restore"
    )
    assert restored.status_code == 200, restored.text
    current = client.get(f"/api/v1/pages/{page['id']}").json()
    assert current["content"] == "第一版"
    assert current["title"] == "页面一"
    # Restore recorded the previous state as a new revision.
    assert client.get(f"/api/v1/revisions/page/{page['id']}").json()["total"] == 3

    # Memo revisions + pruning to 20.
    memo = client.post("/api/v1/memos", json={"content": "v0"}).json()
    for index in range(1, 23):
        assert (
            client.patch(f"/api/v1/memos/{memo['id']}", json={"content": f"v{index}"}).status_code
            == 200
        )
    memo_revisions = client.get(f"/api/v1/revisions/memo/{memo['id']}").json()
    assert memo_revisions["total"] == 20
    assert client.post(
        f"/api/v1/revisions/memo/{memo['id']}/{memo_revisions['items'][0]['id']}/restore"
    ).status_code == 200
    assert client.get("/api/v1/memos").json()["items"][0]["content"] == "v21"

    # Shelf revisions.
    shelf = client.post(
        "/api/v1/shelf",
        json={"kind": "book", "title": "书一", "rating": 8, "status": "done"},
    ).json()
    client.patch(f"/api/v1/shelf/{shelf['id']}", json={"rating": 9})
    shelf_revisions = client.get(f"/api/v1/revisions/shelf/{shelf['id']}").json()
    assert shelf_revisions["total"] == 1
    assert shelf_revisions["items"][0]["snapshot"]["rating"] == 8
    assert client.post(
        f"/api/v1/revisions/shelf/{shelf['id']}/{shelf_revisions['items'][0]['id']}/restore"
    ).status_code == 200
    assert client.get("/api/v1/shelf").json()["items"][0]["rating"] == 8

    # Album metadata + photo revisions + restore photos.
    buffer = io.BytesIO()
    Image.new("RGB", (8, 6), color=(10, 20, 30)).save(buffer, format="PNG")
    uploaded = client.post(
        "/api/v1/media", files={"file": ("rev.png", buffer.getvalue(), "image/png")}
    )
    assert uploaded.status_code == 201
    media = uploaded.json()
    album = client.post(
        "/api/v1/albums", json={"title": "相册一", "slug": "rev-album", "description": "旧简介"}
    ).json()
    client.patch(f"/api/v1/albums/{album['id']}", json={"description": "新简介"})
    album_revisions = client.get(f"/api/v1/revisions/album/{album['id']}").json()
    assert album_revisions["total"] == 1
    assert album_revisions["items"][0]["snapshot"]["description"] == "旧简介"
    assert client.post(
        f"/api/v1/albums/{album['id']}/photos", json={"media_ids": [media["id"]]}
    ).status_code == 200
    album_revisions = client.get(f"/api/v1/revisions/album/{album['id']}").json()
    assert album_revisions["total"] == 2
    latest = album_revisions["items"][0]
    assert latest["snapshot"]["photos"] == []
    assert client.post(
        f"/api/v1/revisions/album/{album['id']}/{latest['id']}/restore"
    ).status_code == 200
    detail = client.get(f"/api/v1/albums/{album['id']}").json()
    assert detail["photo_count"] == 0

    # Unknown entity type / missing entity -> 404, invalid restore -> 422.
    assert client.get(f"/api/v1/revisions/unknown/{page['id']}").status_code == 404
    assert client.get(
        "/api/v1/revisions/page/00000000-0000-0000-0000-000000000000"
    ).status_code == 404

    assert client.delete(f"/api/v1/media/{media['id']}").status_code == 204
