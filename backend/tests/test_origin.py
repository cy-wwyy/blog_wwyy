from fastapi.testclient import TestClient

from app.main import app

client = TestClient(app)


def test_cross_origin_unsafe_request_is_rejected() -> None:
    response = client.post(
        "/api/v1/health", headers={"Origin": "http://evil.example"}
    )
    assert response.status_code == 403


def test_same_origin_unsafe_request_reaches_route() -> None:
    response = client.post("/api/v1/health", headers={"Origin": "http://testserver"})
    assert response.status_code == 405


def test_cross_origin_safe_request_is_allowed() -> None:
    response = client.get(
        "/api/v1/health", headers={"Origin": "http://evil.example"}
    )
    assert response.status_code == 200
