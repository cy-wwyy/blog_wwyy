"""Application logging, request IDs and optional Sentry error reporting."""

from __future__ import annotations

import logging
from typing import Literal

from app.core.config import settings

logger = logging.getLogger(__name__)
_sentry_enabled = False


def configure_logging() -> None:
    level_name = (settings.LOG_LEVEL or "INFO").upper()
    level = getattr(logging, level_name, logging.INFO)
    root = logging.getLogger()
    if not root.handlers:
        logging.basicConfig(
            level=level,
            format="%(asctime)s %(levelname)s [%(name)s] %(message)s",
        )
    else:
        root.setLevel(level)
    logging.getLogger("app").setLevel(level)


def init_error_reporting() -> bool:
    """Initialize Sentry when ``SENTRY_DSN`` is configured; otherwise no-op."""
    global _sentry_enabled
    if not settings.SENTRY_DSN:
        return False
    try:
        import sentry_sdk

        sample_rate = max(0.0, min(1.0, settings.SENTRY_TRACES_SAMPLE_RATE))
        sentry_sdk.init(
            dsn=settings.SENTRY_DSN,
            environment=settings.SENTRY_ENVIRONMENT,
            traces_sample_rate=sample_rate,
            data_collection={"user_info": False},
        )
        _sentry_enabled = True
        logger.info(
            "Sentry error reporting enabled (environment=%s)",
            settings.SENTRY_ENVIRONMENT,
        )
    except Exception:
        logger.warning("Failed to initialize Sentry", exc_info=True)
        return False
    return True


def capture_exception(exc: BaseException) -> None:
    if not _sentry_enabled:
        return
    try:
        import sentry_sdk

        sentry_sdk.capture_exception(exc)
    except Exception:
        logger.debug("Failed to capture exception in Sentry", exc_info=True)


def capture_message(
    message: str,
    *,
    level: Literal["fatal", "error", "warning", "info", "debug"] = "error",
) -> None:
    if not _sentry_enabled:
        return
    try:
        import sentry_sdk

        sentry_sdk.capture_message(message, level=level)
    except Exception:
        logger.debug("Failed to capture message in Sentry", exc_info=True)
