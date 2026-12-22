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


def test_ai_settings_are_admin_only_and_persist(
    client: TestClient, db_session: Session
) -> None:
    _setup_admin(client, db_session)
    initial = client.get("/api/v1/settings").json()
    assert initial["ai"] == {
        "proxy_url": "",
        "providers": [],
        "models": [],
        "features": {
            "copilot": {"enabled": False, "model_id": None},
            "article_meta": {"enabled": False, "model_id": None},
            "article_summary": {"enabled": False, "model_id": None},
            "editor_agent": {"enabled": False, "model_id": None},
            "rag_qa": {"enabled": False, "model_id": None},
            "meta_fields": ["title", "slug", "summary", "category", "tags"],
        },
        "knowledge_bases": [],
        "qa_apps": [],
    }
    public = client.get("/api/v1/public/site").json()
    assert "ai" not in public

    payload = {
        "proxy_url": "http://127.0.0.1:7890",
        "providers": [
            {
                "id": "p1",
                "name": "DeepSeek",
                "provider_type": "deepseek",
                "base_url": "https://api.deepseek.com",
                "api_key": "sk-test",
                "enabled": True,
            }
        ],
        "models": [
            {
                "id": "m1",
                "provider_id": "p1",
                "model_id": "deepseek-chat",
                "display_name": "DeepSeek Chat",
                "capabilities": ["chat"],
                "enabled": True,
            },
            {
                "id": "m2",
                "provider_id": "p1",
                "model_id": "deepseek-embed",
                "display_name": "Embedding",
                "capabilities": ["embedding"],
                "enabled": True,
            },
        ],
        "features": {
            "copilot": {"enabled": True, "model_id": "m1"},
            "article_meta": {"enabled": True, "model_id": "m1"},
            "article_summary": {"enabled": False, "model_id": None},
            "editor_agent": {"enabled": False, "model_id": None},
            "rag_qa": {"enabled": False, "model_id": None},
            "meta_fields": ["title", "summary"],
        },
        "knowledge_bases": [
            {
                "id": "kb1",
                "name": "博客文章",
                "embedding_model_id": "m2",
                "vector_dimension": 1024,
                "content_scope": "posts",
            }
        ],
        "qa_apps": [
            {
                "id": "app1",
                "name": "站内问答",
                "knowledge_base_id": "kb1",
                "chat_model_id": "m1",
                "greeting": "你好",
                "system_prompt": "基于文章回答",
                "top_k": 5,
                "similarity_threshold": 0.7,
                "enabled": True,
            }
        ],
    }
    saved = client.put("/api/v1/settings/ai", json={"value": payload})
    assert saved.status_code == 200, saved.text
    ai = saved.json()["ai"]
    assert ai["providers"][0]["api_key"] == "sk-test"
    assert ai["features"]["copilot"] == {"enabled": True, "model_id": "m1"}
    assert ai["qa_apps"][0]["name"] == "站内问答"
    assert client.get("/api/v1/public/site").json().get("ai") is None

    # Partial update preserves other AI fields.
    partial = client.put(
        "/api/v1/settings/ai", json={"value": {"proxy_url": ""}}
    )
    assert partial.status_code == 200, partial.text
    assert len(partial.json()["ai"]["providers"]) == 1
    assert partial.json()["ai"]["proxy_url"] == ""


def test_ai_settings_validation_errors(client: TestClient, db_session: Session) -> None:
    _setup_admin(client, db_session)
    bad_model = {
        "providers": [],
        "models": [
            {
                "id": "m1",
                "provider_id": "missing",
                "model_id": "gpt-x",
                "capabilities": ["chat"],
            }
        ],
    }
    response = client.put("/api/v1/settings/ai", json={"value": bad_model})
    assert response.status_code == 422

    bad_url = {
        "providers": [
            {
                "id": "p1",
                "name": "Test",
                "provider_type": "openai",
                "base_url": "ftp://example.com",
            }
        ]
    }
    assert (
        client.put("/api/v1/settings/ai", json={"value": bad_url}).status_code
        == 422
    )

    missing_feature_model = {
        "features": {
            "copilot": {"enabled": True, "model_id": "missing-model"},
        }
    }
    assert (
        client.put(
            "/api/v1/settings/ai", json={"value": missing_feature_model}
        ).status_code
        == 422
    )

    bad_proxy = {"proxy_url": "127.0.0.1:7890"}
    assert (
        client.put("/api/v1/settings/ai", json={"value": bad_proxy}).status_code
        == 422
    )
