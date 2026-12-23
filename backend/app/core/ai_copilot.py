"""In-memory rate limiting, error cooldown and response cache for Copilot."""

from __future__ import annotations

import hashlib
import math
import threading
import time
import uuid
from collections import OrderedDict, deque
from dataclasses import dataclass, field


@dataclass
class _UserState:
    requests: deque[float] = field(default_factory=deque)
    cooldown_until: float = 0.0


class CopilotGuard:
    """Protect the Copilot endpoint from bursts, error loops and repeat calls."""

    def __init__(
        self,
        *,
        max_requests_per_minute: int = 30,
        error_cooldown_seconds: float = 5.0,
        cache_ttl_seconds: float = 120.0,
        cache_max_entries: int = 64,
    ) -> None:
        self._max_requests = max(1, int(max_requests_per_minute))
        self._cooldown = max(0.0, float(error_cooldown_seconds))
        self._window = 60.0
        self._cache_ttl = max(0.0, float(cache_ttl_seconds))
        self._cache_max = max(1, int(cache_max_entries))
        self._states: dict[uuid.UUID, _UserState] = {}
        self._cache: OrderedDict[str, tuple[float, str]] = OrderedDict()
        self._lock = threading.Lock()

    def acquire(self, user_id: uuid.UUID) -> int | None:
        """Reserve one upstream request; return Retry-After seconds if blocked."""
        now = time.monotonic()
        with self._lock:
            state = self._states.setdefault(user_id, _UserState())
            while state.requests and now - state.requests[0] >= self._window:
                state.requests.popleft()
            if state.cooldown_until > now:
                return max(1, math.ceil(state.cooldown_until - now))
            if len(state.requests) >= self._max_requests:
                retry_after = self._window - (now - state.requests[0])
                return max(1, math.ceil(retry_after))
            state.requests.append(now)
            return None

    def record_failure(self, user_id: uuid.UUID) -> None:
        if self._cooldown <= 0:
            return
        deadline = time.monotonic() + self._cooldown
        with self._lock:
            state = self._states.setdefault(user_id, _UserState())
            state.cooldown_until = max(state.cooldown_until, deadline)

    def record_success(self, user_id: uuid.UUID) -> None:
        with self._lock:
            state = self._states.get(user_id)
            if state is not None:
                state.cooldown_until = 0.0

    def cache_get(self, key: str) -> str | None:
        now = time.monotonic()
        with self._lock:
            entry = self._cache.get(key)
            if entry is None:
                return None
            expires_at, suggestion = entry
            if expires_at <= now:
                self._cache.pop(key, None)
                return None
            self._cache.move_to_end(key)
            return suggestion

    def cache_set(self, key: str, suggestion: str) -> None:
        if not suggestion or self._cache_ttl <= 0:
            return
        with self._lock:
            self._cache[key] = (time.monotonic() + self._cache_ttl, suggestion)
            self._cache.move_to_end(key)
            while len(self._cache) > self._cache_max:
                self._cache.popitem(last=False)


def build_copilot_cache_key(
    *,
    user_id: uuid.UUID,
    model_config_id: str,
    provider_id: str,
    upstream_model_id: str,
    prefix: str,
    suffix: str,
) -> str:
    digest = hashlib.sha256()
    for part in (
        str(user_id),
        model_config_id,
        provider_id,
        upstream_model_id,
        prefix,
        suffix,
    ):
        digest.update(part.encode("utf-8"))
        digest.update(b"\x00")
    return digest.hexdigest()
