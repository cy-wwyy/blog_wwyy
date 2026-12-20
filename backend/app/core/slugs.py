"""Slug generation and uniqueness helpers."""

from __future__ import annotations

import re
import uuid
from typing import Any, TypeVar

from sqlmodel import Session, col, select

ModelT = TypeVar("ModelT")


def slugify(value: str) -> str:
    """Convert text to a URL-safe lowercase slug (ASCII only)."""
    value = value.strip().lower()
    value = re.sub(r"[^a-z0-9]+", "-", value)
    value = re.sub(r"-{2,}", "-", value)
    return value.strip("-")


def normalize_slug(value: str) -> str:
    """Normalize an author-provided slug; returns empty string if invalid characters remain."""
    value = value.strip().lower()
    value = re.sub(r"\s+", "-", value)
    value = re.sub(r"-{2,}", "-", value)
    value = value.strip("-")
    if not value:
        return ""
    if not re.fullmatch(r"[a-z0-9][a-z0-9-]*", value):
        return ""
    return value


def slug_exists(
    session: Session,
    model: type[Any],
    slug: str,
    *,
    exclude_id: uuid.UUID | None = None,
) -> bool:
    statement = select(model).where(col(model.slug) == slug)
    existing = session.exec(statement).first()
    if existing is None:
        return False
    if exclude_id is not None and getattr(existing, "id", None) == exclude_id:
        return False
    return True


def unique_slug(
    session: Session,
    model: type[Any],
    base: str,
    *,
    fallback_prefix: str,
    max_length: int = 200,
    exclude_id: uuid.UUID | None = None,
) -> str:
    candidate_base = slugify(base) if base else ""
    if not candidate_base:
        candidate_base = f"{fallback_prefix}-{uuid.uuid4().hex[:6]}"
    candidate_base = candidate_base[:max_length]
    candidate = candidate_base
    counter = 2
    while slug_exists(session, model, candidate, exclude_id=exclude_id):
        suffix = f"-{counter}"
        candidate = f"{candidate_base[: max_length - len(suffix)]}{suffix}"
        counter += 1
    return candidate
