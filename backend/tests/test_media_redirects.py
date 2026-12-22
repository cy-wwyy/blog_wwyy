import io
from types import SimpleNamespace

import pytest
from fastapi.testclient import TestClient
from PIL import Image

from app.main import app

client = TestClient(app)


class _FakeObject:
    def __init__(self, data: bytes) -> None:
        self._data = data

    def read(self) -> bytes:
        return self._data


class _FakeBucket:
    def __init__(self) -> None:
        self.objects: dict[str, tuple[bytes, dict[str, str]]] = {}

    def head_object(self, key: str) -> SimpleNamespace:
        if key not in self.objects:
            raise KeyError(key)
        data, _headers = self.objects[key]
        return SimpleNamespace(content_length=len(data))

    def get_object(self, key: str) -> _FakeObject:
        return _FakeObject(self.objects[key][0])

    def put_object(self, key: str, data: bytes, headers: dict[str, str]) -> None:
        self.objects[key] = (data, headers)


def _image_bytes() -> bytes:
    buffer = io.BytesIO()
    Image.new("RGB", (80, 60), color=(40, 80, 120)).save(buffer, format="PNG")
    return buffer.getvalue()


def test_legacy_media_url_redirects_to_oss(monkeypatch: pytest.MonkeyPatch) -> None:
    from app.core import media as media_module
    from app.core.config import settings

    fake_bucket = _FakeBucket()
    stem = "a" * 32
    original_key = f"media/{stem}.webp"
    fake_bucket.objects[original_key] = (_image_bytes(), {})
    fake_bucket.objects[f"media/thumbnails/{stem}.webp"] = (b"thumb", {})
    monkeypatch.setattr(settings, "MEDIA_STORAGE", "oss")
    monkeypatch.setattr(settings, "OSS_ENDPOINT", "https://oss-cn-test.aliyuncs.com")
    monkeypatch.setattr(settings, "OSS_BUCKET", "test-bucket")
    monkeypatch.setattr(settings, "OSS_PUBLIC_BASE_URL", "")
    monkeypatch.setattr(media_module, "oss_bucket", lambda: fake_bucket)
    base = "https://test-bucket.oss-cn-test.aliyuncs.com"

    for suffix in ("jpg", "png", "gif", "webp"):
        response = client.get(f"/api/v1/media/files/{stem}.{suffix}", follow_redirects=False)
        assert response.status_code == 301
        assert response.headers["location"] == f"{base}/{original_key}"

    invalid = client.get("/api/v1/media/files/not-a-key.jpg", follow_redirects=False)
    assert invalid.status_code == 404

    thumb = client.get(
        f"/api/v1/media/thumbnails/{stem}.jpg", follow_redirects=False
    )
    assert thumb.status_code == 301
    assert thumb.headers["location"] == f"{base}/media/thumbnails/{stem}.webp"

    avif = client.get(
        f"/api/v1/media/thumbnails/{stem}.png",
        params={"w": 320, "format": "avif"},
        follow_redirects=False,
    )
    assert avif.status_code == 301
    assert avif.headers["location"] == (
        f"{base}/media/thumbnails/{stem}-320.avif"
    )
    assert f"media/thumbnails/{stem}-320.avif" in fake_bucket.objects
    assert fake_bucket.objects[f"media/thumbnails/{stem}-320.avif"][1][
        "Content-Type"
    ] == "image/avif"


def test_local_legacy_media_url_redirects_to_webp(
    monkeypatch: pytest.MonkeyPatch, tmp_path
) -> None:
    from app.core.config import settings

    stem = "b" * 32
    (tmp_path / f"{stem}.webp").write_bytes(b"fake")
    monkeypatch.setattr(settings, "MEDIA_STORAGE", "local")
    monkeypatch.setattr(settings, "UPLOAD_DIR", str(tmp_path))

    response = client.get(f"/api/v1/media/files/{stem}.jpg", follow_redirects=False)
    assert response.status_code == 301
    assert response.headers["location"] == f"/api/v1/media/files/{stem}.webp"

    canonical = client.get(f"/api/v1/media/files/{stem}.webp")
    assert canonical.status_code == 200
    assert canonical.content == b"fake"

    thumb = client.get(
        f"/api/v1/media/thumbnails/{stem}.png",
        params={"w": 320, "format": "avif"},
        follow_redirects=False,
    )
    assert thumb.status_code == 301
    assert thumb.headers["location"] == (
        f"/api/v1/media/thumbnails/{stem}.webp?w=320&format=avif"
    )

    missing = client.get("/api/v1/media/files/" + "c" * 32 + ".jpg")
    assert missing.status_code == 404
