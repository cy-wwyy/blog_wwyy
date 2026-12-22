"""Probe AI model providers: test connectivity and discover available models."""

from __future__ import annotations

import time
from dataclasses import dataclass
from typing import Any
from urllib.parse import urlsplit

import httpx

from app.models import AIProviderConfig

PROVIDER_DEFAULT_BASE_URLS: dict[str, str] = {
    "openai": "https://api.openai.com/v1",
    "deepseek": "https://api.deepseek.com",
    "kimi": "https://api.moonshot.cn/v1",
    "siliconflow": "https://api.siliconflow.cn/v1",
    "dashscope": "https://dashscope.aliyuncs.com/compatible-mode/v1",
    "doubao": "https://ark.cn-beijing.volces.com/api/v3",
    "zhipuai": "https://open.bigmodel.cn/api/paas/v4",
    "ernie": "https://qianfan.baidubce.com/v2",
    "openrouter": "https://openrouter.ai/api/v1",
    "ollama": "http://127.0.0.1:11434/v1",
    "minimax": "https://api.minimax.chat/v1",
    "aihubmix": "https://aihubmix.com/v1",
    "gitee-moark": "https://ai.gitee.com/v1",
}

_MAX_MODELS = 500
_PROBE_TIMEOUT = httpx.Timeout(10.0, connect=5.0)


class AIProviderProbeError(Exception):
    """User-facing provider probe failure."""

    def __init__(self, message: str, *, http_status: int | None = None) -> None:
        super().__init__(message)
        self.http_status = http_status


@dataclass(frozen=True)
class DiscoveredModel:
    id: str
    name: str | None = None


@dataclass(frozen=True)
class ProviderProbeResult:
    models: list[DiscoveredModel]
    latency_ms: int


def _normalize_base_url(provider: AIProviderConfig) -> str:
    base = (provider.base_url or PROVIDER_DEFAULT_BASE_URLS.get(provider.provider_type, "")).strip()
    if not base:
        raise AIProviderProbeError("请填写 Base URL")
    if not base.startswith(("http://", "https://")):
        raise AIProviderProbeError("Base URL 必须以 http:// 或 https:// 开头")
    return base.rstrip("/")


def _candidate_urls(base: str, provider_type: str) -> list[tuple[str, str]]:
    candidates: list[tuple[str, str]] = []
    if provider_type == "ollama":
        root = base[:-3].rstrip("/") if base.endswith("/v1") else base
        candidates.append((f"{root}/api/tags", "ollama"))
    if base.endswith("/models"):
        candidates.append((base, "openai"))
    else:
        candidates.append((f"{base}/models", "openai"))
    if provider_type != "ollama":
        path = urlsplit(base).path
        if not any(version in path for version in ("/v1", "/v2", "/v3", "/v4")):
            candidates.append((f"{base}/v1/models", "openai"))
    # Preserve order while removing duplicates.
    return list(dict.fromkeys(candidates))


def _extract_models(payload: Any, kind: str) -> list[DiscoveredModel]:
    source: Any = None
    if isinstance(payload, list):
        source = payload
    elif isinstance(payload, dict):
        if kind == "ollama":
            source = payload.get("models")
        if not isinstance(source, list):
            source = payload.get("data")
        if not isinstance(source, list):
            source = payload.get("models")
    if not isinstance(source, list):
        raise AIProviderProbeError("供应商返回了无法识别的模型列表")

    models: list[DiscoveredModel] = []
    seen: set[str] = set()
    for item in source:
        model_id: Any = None
        name: Any = None
        if isinstance(item, str):
            model_id = item
        elif isinstance(item, dict):
            model_id = item.get("id") or item.get("name") or item.get("model")
            name = item.get("name") or item.get("display_name")
        if model_id is None:
            continue
        clean_id = str(model_id).strip()[:200]
        if not clean_id or clean_id in seen:
            continue
        seen.add(clean_id)
        clean_name = str(name).strip()[:100] if name else None
        if clean_name == clean_id:
            clean_name = None
        models.append(DiscoveredModel(id=clean_id, name=clean_name))
        if len(models) >= _MAX_MODELS:
            break
    return models


def _fetch_json(url: str, api_key: str, proxy_url: str) -> Any:
    headers = {
        "Accept": "application/json",
        "User-Agent": "blog-wwyy-ai-probe/1.0",
    }
    if api_key:
        headers["Authorization"] = f"Bearer {api_key}"
    client_kwargs: dict[str, Any] = {
        "timeout": _PROBE_TIMEOUT,
        "follow_redirects": True,
    }
    if proxy_url.strip():
        client_kwargs["proxy"] = proxy_url.strip()
    try:
        with httpx.Client(**client_kwargs) as client:
            response = client.get(url, headers=headers)
    except httpx.TimeoutException as exc:
        raise AIProviderProbeError("请求超时，请检查 Base URL、网络或代理设置") from exc
    except httpx.ProxyError as exc:
        raise AIProviderProbeError("代理连接失败，请检查代理地址") from exc
    except httpx.ConnectError as exc:
        raise AIProviderProbeError("无法连接到供应商，请检查 Base URL、网络或代理设置") from exc
    except httpx.HTTPError as exc:
        raise AIProviderProbeError("请求失败，请检查供应商设置") from exc
    if response.status_code in (401, 403):
        raise AIProviderProbeError(
            f"认证失败（HTTP {response.status_code}），请检查 API Key",
            http_status=response.status_code,
        )
    if response.status_code in (404, 405):
        raise AIProviderProbeError(
            f"接口不存在或不支持模型列表（HTTP {response.status_code}）",
            http_status=response.status_code,
        )
    if response.status_code >= 400:
        detail = response.text.strip().replace("\n", " ")[:200]
        message = f"供应商返回错误（HTTP {response.status_code}）"
        if detail:
            message = f"{message}：{detail}"
        raise AIProviderProbeError(message, http_status=response.status_code)
    try:
        return response.json()
    except ValueError as exc:
        raise AIProviderProbeError("供应商返回的内容不是有效 JSON") from exc


def discover_provider_models(
    provider: AIProviderConfig, *, proxy_url: str = ""
) -> ProviderProbeResult:
    """Fetch available models from an OpenAI-compatible or Ollama provider."""
    started = time.perf_counter()
    base = _normalize_base_url(provider)
    candidates = _candidate_urls(base, provider.provider_type)
    last_error: AIProviderProbeError | None = None
    for url, kind in candidates:
        try:
            payload = _fetch_json(url, provider.api_key, proxy_url)
        except AIProviderProbeError as exc:
            last_error = exc
            if exc.http_status in (404, 405):
                continue
            raise
        models = _extract_models(payload, kind)
        latency_ms = max(0, round((time.perf_counter() - started) * 1000))
        return ProviderProbeResult(models=models, latency_ms=latency_ms)
    raise last_error or AIProviderProbeError("无法连接到供应商")


_CHAT_TIMEOUT = httpx.Timeout(30.0, connect=5.0)
_COPILOT_SYSTEM_PROMPT = (
    "你是一个博客写作助手，正在帮助作者续写 Markdown 文章。\n"
    "请根据提供的文章上下文，紧接着光标位置续写后续内容。\n"
    "要求：\n"
    "1. 只输出续写内容本身，不要重复前文，不要解释、总结或加任何前缀。\n"
    "2. 不要用 Markdown 代码块包裹输出，除非上下文本身就在代码块中。\n"
    "3. 保持与上下文一致的语言、语气、Markdown 格式和段落节奏。\n"
    "4. 续写控制在 1-3 句话或一个自然段以内。"
)


def _chat_candidate_urls(base: str, provider_type: str) -> list[tuple[str, str]]:
    candidates: list[tuple[str, str]] = []
    if base.endswith("/chat/completions"):
        candidates.append((base, "openai"))
    else:
        candidates.append((f"{base}/chat/completions", "openai"))
        path = urlsplit(base).path
        if not any(version in path for version in ("/v1", "/v2", "/v3", "/v4")):
            candidates.append((f"{base}/v1/chat/completions", "openai"))
        elif provider_type == "ollama":
            root = base[:-3].rstrip("/") if base.endswith("/v1") else base
            candidates.append((f"{root}/v1/chat/completions", "openai"))
    return list(dict.fromkeys(candidates))


def _post_json(
    url: str,
    api_key: str,
    proxy_url: str,
    payload: dict[str, Any],
) -> Any:
    headers = {
        "Accept": "application/json",
        "Content-Type": "application/json",
        "User-Agent": "blog-wwyy-ai/1.0",
    }
    if api_key:
        headers["Authorization"] = f"Bearer {api_key}"
    client_kwargs: dict[str, Any] = {
        "timeout": _CHAT_TIMEOUT,
        "follow_redirects": True,
    }
    if proxy_url.strip():
        client_kwargs["proxy"] = proxy_url.strip()
    try:
        with httpx.Client(**client_kwargs) as client:
            response = client.post(url, headers=headers, json=payload)
    except httpx.TimeoutException as exc:
        raise AIProviderProbeError("模型请求超时，请稍后重试") from exc
    except httpx.ProxyError as exc:
        raise AIProviderProbeError("代理连接失败，请检查代理地址") from exc
    except httpx.ConnectError as exc:
        raise AIProviderProbeError("无法连接到模型供应商，请检查 Base URL、网络或代理设置") from exc
    except httpx.HTTPError as exc:
        raise AIProviderProbeError("模型请求失败，请检查供应商设置") from exc
    if response.status_code in (401, 403):
        raise AIProviderProbeError(
            f"认证失败（HTTP {response.status_code}），请检查 API Key",
            http_status=response.status_code,
        )
    if response.status_code in (404, 405):
        raise AIProviderProbeError(
            f"接口不存在（HTTP {response.status_code}）",
            http_status=response.status_code,
        )
    if response.status_code >= 400:
        detail = response.text.strip().replace("\n", " ")[:200]
        message = f"模型供应商返回错误（HTTP {response.status_code}）"
        if detail:
            message = f"{message}：{detail}"
        raise AIProviderProbeError(message, http_status=response.status_code)
    try:
        return response.json()
    except ValueError as exc:
        raise AIProviderProbeError("模型供应商返回的内容不是有效 JSON") from exc


def _extract_chat_text(payload: Any) -> str:
    if not isinstance(payload, dict):
        raise AIProviderProbeError("模型供应商返回了无法识别的补全结果")
    choices = payload.get("choices")
    if not isinstance(choices, list) or not choices:
        raise AIProviderProbeError("模型供应商未返回续写结果")
    first = choices[0]
    if not isinstance(first, dict):
        raise AIProviderProbeError("模型供应商返回了无法识别的补全结果")
    message = first.get("message")
    content: Any = None
    if isinstance(message, dict):
        content = message.get("content")
    if content is None:
        content = first.get("text")
    if isinstance(content, list):
        parts: list[str] = []
        for part in content:
            if isinstance(part, dict):
                text = part.get("text")
                if isinstance(text, str):
                    parts.append(text)
            elif isinstance(part, str):
                parts.append(part)
        content = "".join(parts)
    if not isinstance(content, str):
        raise AIProviderProbeError("模型供应商返回了无法识别的补全结果")
    return content


def _clean_copilot_suggestion(content: str, prefix: str) -> str:
    suggestion = content.replace("\r\n", "\n")
    stripped = suggestion.strip()
    if (
        stripped.startswith("```")
        and stripped.endswith("```")
        and stripped.count("```") == 2
    ):
        lines = stripped.split("\n")
        if len(lines) >= 2 and lines[-1].strip() == "```":
            suggestion = "\n".join(lines[1:-1])
    suggestion = suggestion.rstrip()
    if prefix.endswith("\n"):
        suggestion = suggestion.lstrip("\n")
    return suggestion


def complete_copilot(
    provider: AIProviderConfig,
    model_id: str,
    *,
    prefix: str,
    suffix: str = "",
    proxy_url: str = "",
) -> str:
    """Ask the configured chat model for an inline writing continuation."""
    if not prefix.strip() and not suffix.strip():
        return ""
    trimmed_prefix = prefix[-4000:]
    trimmed_suffix = suffix[:1000]
    messages = [
        {"role": "system", "content": _COPILOT_SYSTEM_PROMPT},
        {
            "role": "user",
            "content": (
                "文章上下文如下（<CURSOR> 表示当前光标位置）：\n\n"
                f"{trimmed_prefix}<CURSOR>{trimmed_suffix}\n\n"
                "请只输出 <CURSOR> 位置之后的续写内容。"
            ),
        },
    ]
    payload = {
        "model": model_id,
        "messages": messages,
        "temperature": 0.6,
        "max_tokens": 300,
        "stream": False,
    }
    base = _normalize_base_url(provider)
    candidates = _chat_candidate_urls(base, provider.provider_type)
    last_error: AIProviderProbeError | None = None
    for url, _kind in candidates:
        try:
            response_payload = _post_json(url, provider.api_key, proxy_url, payload)
        except AIProviderProbeError as exc:
            last_error = exc
            if exc.http_status in (404, 405):
                continue
            raise
        content = _extract_chat_text(response_payload)
        return _clean_copilot_suggestion(content, trimmed_prefix)
    raise last_error or AIProviderProbeError("无法连接到模型供应商")
