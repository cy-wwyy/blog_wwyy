"""Admin AI provider utilities: test connectivity and discover models."""

from __future__ import annotations

from fastapi import APIRouter, HTTPException

from app import crud
from app.api.deps import CurrentUser, SessionDep
from app.core.ai_copilot import CopilotGuard, build_copilot_cache_key
from app.core.ai_provider import (
    AIProviderProbeError,
    complete_copilot,
    discover_provider_models,
)
from app.core.config import settings
from app.models import (
    AIDiscoveredModel,
    AIModelDiscoveryResponse,
    AIProviderProbeRequest,
    AIProviderTestResponse,
    CopilotCompleteRequest,
    CopilotCompleteResponse,
)

router = APIRouter(prefix="/ai", tags=["admin-ai"])
copilot_guard = CopilotGuard(
    max_requests_per_minute=settings.COPILOT_RATE_LIMIT_PER_MINUTE,
    error_cooldown_seconds=settings.COPILOT_ERROR_COOLDOWN_SECONDS,
)


@router.post("/providers/test")
def test_ai_provider(
    payload: AIProviderProbeRequest, _current_user: CurrentUser
) -> AIProviderTestResponse:
    try:
        result = discover_provider_models(
            payload.provider, proxy_url=payload.proxy_url
        )
    except AIProviderProbeError as exc:
        return AIProviderTestResponse(success=False, message=str(exc))
    model_count = len(result.models)
    message = (
        f"连接成功，发现 {model_count} 个可用模型"
        if model_count
        else "连接成功，但供应商未返回模型列表（可手动添加模型）"
    )
    return AIProviderTestResponse(
        success=True,
        message=message,
        latency_ms=result.latency_ms,
        model_count=model_count,
    )


@router.post("/providers/models")
def list_ai_provider_models(
    payload: AIProviderProbeRequest, _current_user: CurrentUser
) -> AIModelDiscoveryResponse:
    try:
        result = discover_provider_models(
            payload.provider, proxy_url=payload.proxy_url
        )
    except AIProviderProbeError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc
    return AIModelDiscoveryResponse(
        models=[AIDiscoveredModel(id=item.id, name=item.name) for item in result.models],
        latency_ms=result.latency_ms,
    )


@router.post("/copilot/complete")
def copilot_complete(
    payload: CopilotCompleteRequest,
    _current_user: CurrentUser,
    session: SessionDep,
) -> CopilotCompleteResponse:
    ai = crud.get_admin_site_config(session).ai
    feature = ai.features.copilot
    if not feature.enabled:
        raise HTTPException(status_code=400, detail="请先在 AI 配置中启用编辑器 Copilot")
    if not feature.model_id:
        raise HTTPException(status_code=400, detail="请先为编辑器 Copilot 选择模型")
    model = next((item for item in ai.models if item.id == feature.model_id), None)
    if model is None:
        raise HTTPException(status_code=400, detail="编辑器 Copilot 绑定的模型不存在")
    if not model.enabled:
        raise HTTPException(status_code=400, detail="编辑器 Copilot 绑定的模型已停用")
    provider = next((item for item in ai.providers if item.id == model.provider_id), None)
    if provider is None:
        raise HTTPException(status_code=400, detail="模型所属的供应商不存在")
    if not provider.enabled:
        raise HTTPException(status_code=400, detail="模型所属的供应商已停用")
    if not payload.prefix.strip() and not payload.suffix.strip():
        return CopilotCompleteResponse(suggestion="")
    cache_key = build_copilot_cache_key(
        user_id=_current_user.id,
        model_config_id=model.id,
        provider_id=provider.id,
        upstream_model_id=model.model_id,
        prefix=payload.prefix[-4000:],
        suffix=payload.suffix[:1000],
    )
    cached = copilot_guard.cache_get(cache_key)
    if cached is not None:
        return CopilotCompleteResponse(suggestion=cached)
    retry_after = copilot_guard.acquire(_current_user.id)
    if retry_after is not None:
        raise HTTPException(
            status_code=429,
            detail=f"AI 续写请求过于频繁，请 {retry_after} 秒后再试",
            headers={"Retry-After": str(retry_after)},
        )
    try:
        suggestion = complete_copilot(
            provider,
            model.model_id,
            prefix=payload.prefix,
            suffix=payload.suffix,
            proxy_url=ai.proxy_url,
        )
    except AIProviderProbeError as exc:
        copilot_guard.record_failure(_current_user.id)
        raise HTTPException(status_code=502, detail=str(exc)) from exc
    copilot_guard.record_success(_current_user.id)
    copilot_guard.cache_set(cache_key, suggestion)
    return CopilotCompleteResponse(suggestion=suggestion)
