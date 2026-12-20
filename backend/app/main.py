from collections.abc import Awaitable, Callable
from urllib.parse import urlsplit

from fastapi import FastAPI, Request
from fastapi.responses import JSONResponse
from starlette.responses import Response

from app.api.main import api_router
from app.core.config import settings

UNSAFE_METHODS = {"POST", "PUT", "PATCH", "DELETE"}


def _extra_allowed_hosts() -> set[str]:
    return {
        urlsplit(origin.strip()).netloc.lower()
        for origin in settings.EXTRA_ALLOWED_ORIGINS.split(",")
        if origin.strip()
    }

app = FastAPI(
    title=settings.PROJECT_NAME,
    openapi_url=f"{settings.API_V1_STR}/openapi.json",
    docs_url=f"{settings.API_V1_STR}/docs",
    redoc_url=f"{settings.API_V1_STR}/redoc",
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


app.include_router(api_router, prefix=settings.API_V1_STR)
