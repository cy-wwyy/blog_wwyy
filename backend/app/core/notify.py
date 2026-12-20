"""Outbound notifications (webhook / email) for new comments and guestbook messages."""

from __future__ import annotations

import json
import logging
import smtplib
import threading
import urllib.request
from datetime import UTC, datetime
from email.message import EmailMessage
from urllib.parse import urlsplit

from app.core.config import settings
from app.models import NotificationSettings

logger = logging.getLogger(__name__)


def _is_http_url(url: str | None) -> bool:
    if not url:
        return False
    parsed = urlsplit(url.strip())
    return parsed.scheme in {"http", "https"} and bool(parsed.netloc)


def _post_webhook(url: str, payload: dict[str, object]) -> None:
    body = json.dumps(payload, ensure_ascii=False).encode("utf-8")
    request = urllib.request.Request(
        url.strip(),
        data=body,
        headers={
            "Content-Type": "application/json",
            "User-Agent": "blog-wwyy-notifier/1.0",
        },
        method="POST",
    )
    with urllib.request.urlopen(request, timeout=10) as response:  # noqa: S310
        response.read()


def _send_email(to_addr: str, subject: str, body: str) -> None:
    if not settings.SMTP_HOST or not settings.SMTP_FROM:
        logger.warning("SMTP is not configured; skipping notification email")
        return
    message = EmailMessage()
    message["From"] = settings.SMTP_FROM
    message["To"] = to_addr
    message["Subject"] = subject
    message.set_content(body)
    if settings.SMTP_SSL:
        server: smtplib.SMTP = smtplib.SMTP_SSL(
            settings.SMTP_HOST, settings.SMTP_PORT, timeout=settings.SMTP_TIMEOUT
        )
    else:
        server = smtplib.SMTP(
            settings.SMTP_HOST, settings.SMTP_PORT, timeout=settings.SMTP_TIMEOUT
        )
    try:
        if not settings.SMTP_SSL and settings.SMTP_TLS:
            server.starttls()
        if settings.SMTP_USERNAME:
            server.login(settings.SMTP_USERNAME, settings.SMTP_PASSWORD or "")
        server.send_message(message)
    finally:
        try:
            server.quit()
        except OSError:
            pass


def _run_safe(label: str, func, *args) -> None:
    try:
        func(*args)
    except Exception as exc:  # noqa: BLE001 - notification failures must never break requests
        logger.warning("%s notification failed: %s", label, exc)


def notify_new_message(
    config: NotificationSettings,
    *,
    event: str,
    title: str,
    content: str,
    author: str,
    url: str,
) -> None:
    """Fire-and-forget webhook/email notification according to saved settings."""
    payload: dict[str, object] = {
        "event": event,
        "title": title,
        "content": content,
        "author": author,
        "url": url,
        "created_at": datetime.now(UTC).isoformat(),
    }
    if config.webhook_enabled and _is_http_url(config.webhook_url):
        threading.Thread(
            target=_run_safe,
            args=("webhook", _post_webhook, config.webhook_url, payload),
            daemon=True,
        ).start()
    if config.email_enabled and config.email_to:
        body = (
            f"{title}\n\n"
            f"作者：{author}\n\n"
            f"{content}\n\n"
            f"查看：{url}\n"
        )
        threading.Thread(
            target=_run_safe,
            args=(
                "email",
                _send_email,
                config.email_to,
                f"[{title}] {author}",
                body,
            ),
            daemon=True,
        ).start()
