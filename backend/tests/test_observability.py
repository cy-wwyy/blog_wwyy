from fastapi.testclient import TestClient

from app.main import app

client = TestClient(app)


def test_security_headers_and_request_id() -> None:
    response = client.get("/api/v1/health")
    assert response.status_code == 200
    assert response.headers["x-content-type-options"] == "nosniff"
    assert response.headers["x-frame-options"] == "SAMEORIGIN"
    assert response.headers["referrer-policy"] == "strict-origin-when-cross-origin"
    assert "camera=()" in response.headers["permissions-policy"]
    assert response.headers["x-request-id"]
    assert "strict-transport-security" not in response.headers

    https_response = client.get(
        "/api/v1/health",
        headers={"x-request-id": "req-123_abc", "x-forwarded-proto": "https"},
    )
    assert https_response.headers["x-request-id"] == "req-123_abc"
    assert "max-age=31536000" in https_response.headers["strict-transport-security"]

    invalid = client.get("/api/v1/health", headers={"x-request-id": "bad id!"})
    assert invalid.headers["x-request-id"] != "bad id!"
    assert len(invalid.headers["x-request-id"]) == 32


def test_client_error_reporting() -> None:
    response = client.post(
        "/api/v1/public/client-errors",
        json={
            "message": "Boom",
            "digest": "abc",
            "url": "http://localhost/test",
            "source": "test",
        },
    )
    assert response.status_code == 204
    assert response.headers["x-content-type-options"] == "nosniff"

    invalid = client.post(
        "/api/v1/public/client-errors", json={"message": ""}
    )
    assert invalid.status_code == 422
