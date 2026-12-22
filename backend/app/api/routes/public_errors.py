"""Frontend client error reporting endpoint."""

from __future__ import annotations

import logging
import threading
import time
from collections import defaultdict

from fastapi import APIRouter, HTTPException, Request, Response, status
from pydantic import BaseModel, Field

from app.core.config import settings
from app.core.observability import capture_message

router = APIRouter(prefix="/public/client-errors", tags=["public-errors"])
logger = logging.getLogger(__name__)

_RATE_WINDOW_SECONDS = 60.0
_RATE_LIMIT = 20
_events: dict[str, list[float]] = defaultdict(list)
_events_lock = threading.Lock()


class ClientErrorReport(BaseModel):
    message: str = Field(min_length=1, max_length=1000)
    stack: str | None = Field(default=None, max_length=5000)
    digest: str | None = Field(default=None, max_length=100)
    url: str | None = Field(default=None, max_length=500)
    source: str | None = Field(default=None, max_length=50)


def _client_ip(request: Request) -> str:
    forwarded = request.headers.get("x-forwarded-for")
    if forwarded:
        return forwarded.split(",")[0].strip()
    return request.client.host if request.client else "unknown"


@router.post("", status_code=status.HTTP_204_NO_CONTENT)
def report_client_error(payload: ClientErrorReport, request: Request) -> Response:
    ip = _client_ip(request)
    now = time.monotonic()
    with _events_lock:
        bucket = [stamp for stamp in _events[ip] if now - stamp < _RATE_WINDOW_SECONDS]
        if len(bucket) >= _RATE_LIMIT:
            _events[ip] = bucket
            raise HTTPException(
                status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                detail="请求过于频繁，请稍后再试",
            )
        bucket.append(now)
        _events[ip] = bucket
    logger.warning(
        "Client error [%s] url=%s digest=%s: %s",
        payload.source or "web",
        payload.url or "-",
        payload.digest or "-",
        payload.message,
    )
    if settings.SENTRY_DSN:
        capture_message(f"[Frontend] {payload.message[:200]}", level="error")
    return Response(status_code=status.HTTP_204_NO_CONTENT)
