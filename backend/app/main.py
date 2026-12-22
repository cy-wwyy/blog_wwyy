import logging
import re
import time
import uuid
from collections.abc import Awaitable, Callable
from contextlib import asynccontextmanager
from urllib.parse import urlsplit

from fastapi import FastAPI, Request
from fastapi.responses import JSONResponse
from starlette.responses import Response

from app.api.main import api_router
from app.core.audit import record_audit
from app.core.backup import start_backup_scheduler
from app.core.config import settings
from app.core.observability import (
    capture_exception,
    configure_logging,
    init_error_reporting,
)

configure_logging()
init_error_reporting()

UNSAFE_METHODS = {"POST", "PUT", "PATCH", "DELETE"}
_REQUEST_ID_RE = re.compile(r"^[A-Za-z0-9._-]{1,100}$")
_SECURITY_HEADERS = {
    "X-Content-Type-Options": "nosniff",
    "X-Frame-Options": "SAMEORIGIN",
    "Referrer-Policy": "strict-origin-when-cross-origin",
    "Permissions-Policy": "camera=(), microphone=(), geolocation=(), payment=()",
}
logger = logging.getLogger("app.request")


def _extra_allowed_hosts() -> set[str]:
    return {
        urlsplit(origin.strip()).netloc.lower()
        for origin in settings.EXTRA_ALLOWED_ORIGINS.split(",")
        if origin.strip()
    }

@asynccontextmanager
async def lifespan(_app: FastAPI):
    stop_event = start_backup_scheduler() if settings.AUTO_BACKUP_ENABLED else None
    try:
        yield
    finally:
        if stop_event is not None:
            stop_event.set()


app = FastAPI(
    title=settings.PROJECT_NAME,
    openapi_url=f"{settings.API_V1_STR}/openapi.json",
    docs_url=f"{settings.API_V1_STR}/docs",
    redoc_url=f"{settings.API_V1_STR}/redoc",
    lifespan=lifespan,
)


@app.middleware("http")
async def enforce_same_origin(
    request: Request, call_next: Callable[[Request], Awaitable[Response]]
) -> Response:
    if request.method in UNSAFE_METHODS:
        origin = request.headers.get("origin")
        if origin is not None:
            origin_host = urlsplit(origin).netloc.lower()
            request_host = (request.headers.get("host") or "").lower()
            if origin_host != request_host and origin_host not in _extra_allowed_hosts():
                return JSONResponse(
                    status_code=403, content={"detail": "Origin not allowed"}
                )
    return await call_next(request)


@app.middleware("http")
async def audit_admin_requests(
    request: Request, call_next: Callable[[Request], Awaitable[Response]]
) -> Response:
    response = await call_next(request)
    path = request.url.path
    if (
        request.method in UNSAFE_METHODS
        and path.startswith(f"{settings.API_V1_STR}/")
        and not path.startswith(f"{settings.API_V1_STR}/public/")
    ):
        forwarded = request.headers.get("x-forwarded-for")
        ip = (
            forwarded.split(",")[0].strip()
            if forwarded
            else (request.client.host if request.client else None)
        )
        record_audit(
            user_id=getattr(request.state, "audit_user_id", None),
            username=getattr(request.state, "audit_username", None),
            method=request.method,
            path=path,
            query=request.url.query or None,
            status_code=response.status_code,
            ip=ip,
            user_agent=request.headers.get("user-agent"),
        )
    return response


@app.middleware("http")
async def observe_requests(
    request: Request, call_next: Callable[[Request], Awaitable[Response]]
) -> Response:
    started = time.perf_counter()
    incoming = (request.headers.get("x-request-id") or "").strip()
    request_id = incoming if _REQUEST_ID_RE.match(incoming) else uuid.uuid4().hex
    request.state.request_id = request_id
    try:
        response = await call_next(request)
    except Exception as exc:  # noqa: BLE001 - convert unhandled errors to JSON
        logger.exception(
            "Unhandled error request_id=%s method=%s path=%s",
            request_id,
            request.method,
            request.url.path,
        )
        capture_exception(exc)
        response = JSONResponse(
            status_code=500,
            content={"detail": "服务器内部错误", "request_id": request_id},
        )
    for name, value in _SECURITY_HEADERS.items():
        if name not in response.headers:
            response.headers[name] = value
    forwarded_proto = (
        (request.headers.get("x-forwarded-proto") or "").split(",")[0].strip().lower()
    )
    if (
        request.url.scheme == "https" or forwarded_proto == "https"
    ) and "Strict-Transport-Security" not in response.headers:
        response.headers["Strict-Transport-Security"] = (
            "max-age=31536000; includeSubDomains"
        )
    response.headers["X-Request-ID"] = request_id
    duration_ms = (time.perf_counter() - started) * 1000
    logger.info(
        "%s %s -> %s %.1fms request_id=%s",
        request.method,
        request.url.path,
        response.status_code,
        duration_ms,
        request_id,
    )
    return response


app.include_router(api_router, prefix=settings.API_V1_STR)
