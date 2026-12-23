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


def _provider_payload(**overrides):
    provider = {
        "id": "p1",
        "name": "测试供应商",
        "provider_type": "openai",
        "base_url": "https://api.example.com/v1",
        "api_key": "sk-secret",
        "enabled": True,
    }
    provider.update(overrides)
    return {"provider": provider, "proxy_url": ""}


def test_ai_provider_test_connection_and_model_discovery(
    client: TestClient, db_session: Session, monkeypatch: pytest.MonkeyPatch
) -> None:
    from app.core import ai_provider

    _setup_admin(client, db_session)
    calls: list[tuple[str, str, str]] = []

    def fake_fetch(url: str, api_key: str, proxy_url: str):
        calls.append((url, api_key, proxy_url))
        return {
            "data": [
                {"id": "gpt-4o"},
                {"id": "text-embedding-3-small", "name": "Embedding"},
                {"id": "gpt-4o"},
            ]
        }

    monkeypatch.setattr(ai_provider, "_fetch_json", fake_fetch)

    tested = client.post(
        "/api/v1/ai/providers/test",
        json=_provider_payload(),
    )
    assert tested.status_code == 200, tested.text
    body = tested.json()
    assert body["success"] is True
    assert body["model_count"] == 2
    assert "2 个可用模型" in body["message"]
    assert body["latency_ms"] is not None
    assert calls[0] == (
        "https://api.example.com/v1/models",
        "sk-secret",
        "",
    )

    discovered = client.post(
        "/api/v1/ai/providers/models",
        json={
            **_provider_payload(),
            "proxy_url": "http://127.0.0.1:7890",
        },
    )
    assert discovered.status_code == 200, discovered.text
    models = discovered.json()["models"]
    assert [item["id"] for item in models] == [
        "gpt-4o",
        "text-embedding-3-small",
    ]
    assert models[1]["name"] == "Embedding"
    assert calls[-1][2] == "http://127.0.0.1:7890"


def test_ai_provider_fallback_and_ollama_native(
    client: TestClient, db_session: Session, monkeypatch: pytest.MonkeyPatch
) -> None:
    from app.core import ai_provider

    _setup_admin(client, db_session)
    calls: list[str] = []

    def fake_fetch(url: str, api_key: str, proxy_url: str):
        calls.append(url)
        if url == "https://api.deepseek.com/models":
            raise ai_provider.AIProviderProbeError("not found", http_status=404)
        if url == "https://api.deepseek.com/v1/models":
            return {"data": [{"id": "deepseek-chat"}]}
        if url == "http://127.0.0.1:11434/api/tags":
            return {"models": [{"name": "llama3:latest"}]}
        raise AssertionError(f"unexpected url {url}")

    monkeypatch.setattr(ai_provider, "_fetch_json", fake_fetch)

    response = client.post(
        "/api/v1/ai/providers/models",
        json=_provider_payload(
            provider_type="deepseek",
            base_url="https://api.deepseek.com",
            api_key="",
        ),
    )
    assert response.status_code == 200, response.text
    assert [item["id"] for item in response.json()["models"]] == ["deepseek-chat"]
    assert calls[:2] == [
        "https://api.deepseek.com/models",
        "https://api.deepseek.com/v1/models",
    ]

    ollama = client.post(
        "/api/v1/ai/providers/models",
        json=_provider_payload(
            provider_type="ollama",
            base_url="http://127.0.0.1:11434/v1",
            api_key="",
        ),
    )
    assert ollama.status_code == 200, ollama.text
    assert [item["id"] for item in ollama.json()["models"]] == ["llama3:latest"]
    assert calls[-1] == "http://127.0.0.1:11434/api/tags"


def test_ai_provider_errors_return_user_facing_messages(
    client: TestClient, db_session: Session, monkeypatch: pytest.MonkeyPatch
) -> None:
    from app.core import ai_provider

    _setup_admin(client, db_session)

    def fake_auth_error(url: str, api_key: str, proxy_url: str):
        raise ai_provider.AIProviderProbeError(
            "认证失败（HTTP 401），请检查 API Key", http_status=401
        )

    monkeypatch.setattr(ai_provider, "_fetch_json", fake_auth_error)
    tested = client.post(
        "/api/v1/ai/providers/test", json=_provider_payload()
    )
    assert tested.status_code == 200
    assert tested.json()["success"] is False
    assert "认证失败" in tested.json()["message"]

    listed = client.post(
        "/api/v1/ai/providers/models", json=_provider_payload()
    )
    assert listed.status_code == 422
    assert "认证失败" in listed.json()["detail"]

    # Missing Base URL for custom OpenAI-compatible provider.
    missing = client.post(
        "/api/v1/ai/providers/models",
        json=_provider_payload(provider_type="openailike", base_url=""),
    )
    assert missing.status_code == 422
    assert "Base URL" in missing.json()["detail"]

    # Invalid proxy URL is rejected by request validation.
    bad_proxy = client.post(
        "/api/v1/ai/providers/test",
        json={**_provider_payload(), "proxy_url": "127.0.0.1:7890"},
    )
    assert bad_proxy.status_code == 422


def _configure_copilot(
    client: TestClient,
    *,
    feature_enabled: bool = True,
    feature_model_id: str | None = "m1",
    model_enabled: bool = True,
    provider_enabled: bool = True,
    base_url: str = "https://api.example.com/v1",
) -> None:
    payload = {
        "proxy_url": "http://127.0.0.1:7890",
        "providers": [
            {
                "id": "p1",
                "name": "测试供应商",
                "provider_type": "openai",
                "base_url": base_url,
                "api_key": "sk-secret",
                "enabled": provider_enabled,
            }
        ],
        "models": [
            {
                "id": "m1",
                "provider_id": "p1",
                "model_id": "mock-chat",
                "display_name": "Mock Chat",
                "capabilities": ["chat"],
                "enabled": model_enabled,
            }
        ],
        "features": {
            "copilot": {"enabled": feature_enabled, "model_id": feature_model_id},
            "article_meta": {"enabled": False, "model_id": None},
            "article_summary": {"enabled": False, "model_id": None},
            "editor_agent": {"enabled": False, "model_id": None},
            "rag_qa": {"enabled": False, "model_id": None},
            "meta_fields": ["title", "slug", "summary", "category", "tags"],
        },
    }
    response = client.put("/api/v1/settings/ai", json={"value": payload})
    assert response.status_code == 200, response.text


def test_copilot_complete_calls_configured_model(
    client: TestClient, db_session: Session, monkeypatch: pytest.MonkeyPatch
) -> None:
    from app.core import ai_provider

    _setup_admin(client, db_session)
    _configure_copilot(client)
    calls: list[tuple[str, str, str, dict]] = []

    def fake_post(url: str, api_key: str, proxy_url: str, payload: dict):
        calls.append((url, api_key, proxy_url, payload))
        return {"choices": [{"message": {"content": " 这是续写内容。"}}]}

    monkeypatch.setattr(ai_provider, "_post_json", fake_post)
    response = client.post(
        "/api/v1/ai/copilot/complete",
        json={"prefix": "今天天气很好，", "suffix": "\n\n结尾"},
    )
    assert response.status_code == 200, response.text
    assert response.json()["suggestion"] == " 这是续写内容。"
    url, api_key, proxy_url, payload = calls[0]
    assert url == "https://api.example.com/v1/chat/completions"
    assert api_key == "sk-secret"
    assert proxy_url == "http://127.0.0.1:7890"
    assert payload["model"] == "mock-chat"
    assert payload["stream"] is False
    assert payload["messages"][0]["role"] == "system"
    user_message = payload["messages"][1]["content"]
    assert "今天天气很好，" in user_message
    assert "<CURSOR>" in user_message
    assert "结尾" in user_message

    def fake_fenced(url: str, api_key: str, proxy_url: str, payload: dict):
        return {
            "choices": [
                {"message": {"content": "```markdown\n继续写下去\n```"}}
            ]
        }

    monkeypatch.setattr(ai_provider, "_post_json", fake_fenced)
    fenced = client.post(
        "/api/v1/ai/copilot/complete", json={"prefix": "开头\n"}
    )
    assert fenced.status_code == 200
    assert fenced.json()["suggestion"] == "继续写下去"


def test_copilot_complete_fallback_and_errors(
    client: TestClient, db_session: Session, monkeypatch: pytest.MonkeyPatch
) -> None:
    from app.core import ai_provider

    _setup_admin(client, db_session)
    _configure_copilot(client, base_url="https://api.deepseek.com")
    urls: list[str] = []

    def fake_post(url: str, api_key: str, proxy_url: str, payload: dict):
        urls.append(url)
        if url == "https://api.deepseek.com/chat/completions":
            raise ai_provider.AIProviderProbeError("not found", http_status=404)
        return {"choices": [{"message": {"content": "续写"}}]}

    monkeypatch.setattr(ai_provider, "_post_json", fake_post)
    response = client.post("/api/v1/ai/copilot/complete", json={"prefix": "测试"})
    assert response.status_code == 200, response.text
    assert response.json()["suggestion"] == "续写"
    assert urls == [
        "https://api.deepseek.com/chat/completions",
        "https://api.deepseek.com/v1/chat/completions",
    ]

    def fake_auth(url: str, api_key: str, proxy_url: str, payload: dict):
        raise ai_provider.AIProviderProbeError(
            "认证失败（HTTP 401），请检查 API Key", http_status=401
        )

    monkeypatch.setattr(ai_provider, "_post_json", fake_auth)
    failed = client.post(
        "/api/v1/ai/copilot/complete", json={"prefix": "另一个测试"}
    )
    assert failed.status_code == 502
    assert "认证失败" in failed.json()["detail"]


def test_copilot_complete_requires_enabled_model(
    client: TestClient, db_session: Session, monkeypatch: pytest.MonkeyPatch
) -> None:
    from app.core import ai_provider

    _setup_admin(client, db_session)
    monkeypatch.setattr(
        ai_provider,
        "_post_json",
        lambda *args, **kwargs: {"choices": [{"message": {"content": "x"}}]},
    )

    _configure_copilot(client, feature_enabled=False)
    disabled = client.post(
        "/api/v1/ai/copilot/complete", json={"prefix": "测试"}
    )
    assert disabled.status_code == 400
    assert "启用" in disabled.json()["detail"]

    _configure_copilot(client, feature_model_id=None)
    no_model = client.post("/api/v1/ai/copilot/complete", json={"prefix": "测试"})
    assert no_model.status_code == 400
    assert "选择模型" in no_model.json()["detail"]

    _configure_copilot(client, model_enabled=False)
    model_off = client.post("/api/v1/ai/copilot/complete", json={"prefix": "测试"})
    assert model_off.status_code == 400
    assert "已停用" in model_off.json()["detail"]

    _configure_copilot(client, provider_enabled=False)
    provider_off = client.post(
        "/api/v1/ai/copilot/complete", json={"prefix": "测试"}
    )
    assert provider_off.status_code == 400
    assert "供应商已停用" in provider_off.json()["detail"]

    _configure_copilot(client)
    empty = client.post(
        "/api/v1/ai/copilot/complete", json={"prefix": "  ", "suffix": ""}
    )
    assert empty.status_code == 200
    assert empty.json()["suggestion"] == ""


def test_copilot_cache_rate_limit_and_error_cooldown(
    client: TestClient, db_session: Session, monkeypatch: pytest.MonkeyPatch
) -> None:
    from app.api.routes import admin_ai
    from app.core import ai_provider
    from app.core.ai_copilot import CopilotGuard

    _setup_admin(client, db_session)
    _configure_copilot(client)
    calls = 0

    def fake_post(url: str, api_key: str, proxy_url: str, payload: dict):
        nonlocal calls
        calls += 1
        return {"choices": [{"message": {"content": "缓存续写"}}]}

    monkeypatch.setattr(ai_provider, "_post_json", fake_post)
    monkeypatch.setattr(
        admin_ai,
        "copilot_guard",
        CopilotGuard(max_requests_per_minute=1, error_cooldown_seconds=60),
    )

    # The same context is served from cache and does not consume upstream quota.
    first = client.post(
        "/api/v1/ai/copilot/complete", json={"prefix": "相同上下文"}
    )
    second = client.post(
        "/api/v1/ai/copilot/complete", json={"prefix": "相同上下文"}
    )
    assert first.status_code == 200
    assert second.status_code == 200
    assert second.json()["suggestion"] == "缓存续写"
    assert calls == 1

    limited = client.post(
        "/api/v1/ai/copilot/complete", json={"prefix": "不同上下文"}
    )
    assert limited.status_code == 429
    assert limited.headers.get("retry-after")
    assert "频繁" in limited.json()["detail"]
    assert calls == 1

    # Upstream failures put the user in a short cooldown.
    monkeypatch.setattr(
        admin_ai,
        "copilot_guard",
        CopilotGuard(max_requests_per_minute=10, error_cooldown_seconds=60),
    )

    def failing_post(url: str, api_key: str, proxy_url: str, payload: dict):
        raise ai_provider.AIProviderProbeError(
            "认证失败（HTTP 401），请检查 API Key", http_status=401
        )

    monkeypatch.setattr(ai_provider, "_post_json", failing_post)
    failed = client.post(
        "/api/v1/ai/copilot/complete", json={"prefix": "触发失败"}
    )
    assert failed.status_code == 502
    cooling = client.post(
        "/api/v1/ai/copilot/complete", json={"prefix": "另一段上下文"}
    )
    assert cooling.status_code == 429
    assert cooling.headers.get("retry-after")
    assert "频繁" in cooling.json()["detail"]
