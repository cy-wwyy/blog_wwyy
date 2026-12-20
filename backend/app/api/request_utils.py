"""Request-derived helpers shared across routes."""

from __future__ import annotations

from fastapi import Request

from app.core.security import hash_visitor


def client_ip(request: Request) -> str:
    forwarded = request.headers.get("x-forwarded-for")
    if forwarded:
        return forwarded.split(",")[0].strip()
    return request.client.host if request.client else "unknown"


def visitor_hash(request: Request) -> str:
    return hash_visitor(client_ip(request), request.headers.get("user-agent", ""))
