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


def notify_subscription_confirm(
    *, to_addr: str, confirm_url: str, unsubscribe_url: str
) -> None:
    """Send a double opt-in confirmation email to a new subscriber."""
    body = (
        "你好！\n\n"
        "请点击下面的链接确认订阅本博客的新文章通知：\n\n"
        f"{confirm_url}\n\n"
        "如果这不是你本人的操作，请忽略此邮件。\n"
        f"取消订阅：{unsubscribe_url}\n"
    )
    threading.Thread(
        target=_run_safe,
        args=(
            "subscription-confirm-email",
            _send_email,
            to_addr,
            "请确认订阅新文章通知",
            body,
        ),
        daemon=True,
    ).start()


def notify_subscribers_new_post(
    *,
    post_title: str,
    post_slug: str,
    summary: str,
    recipients: list[tuple[str, str]],
) -> None:
    """Email confirmed subscribers about a newly published post."""
    if not recipients:
        return
    post_url = f"{settings.SITE_BASE_URL.rstrip('/')}/post/{post_slug}"
    subject = f"新文章：{post_title}"

    def _deliver() -> None:
        for email, unsubscribe_url in recipients:
            body = (
                f"你好！\n\n"
                f"本博客发布了新文章：《{post_title}》\n\n"
                f"{summary}\n\n"
                f"阅读全文：{post_url}\n\n"
                f"不再接收：{unsubscribe_url}\n"
            )
            _run_safe("subscriber-new-post-email", _send_email, email, subject, body)

    threading.Thread(target=_deliver, daemon=True).start()


def notify_comment_reply(
    *,
    to_addr: str | None,
    post_title: str,
    post_slug: str,
    reply_author: str,
    reply_content: str,
) -> None:
    """Fire-and-forget email telling a commenter that the author replied."""
    if not to_addr:
        return
    url = f"{settings.SITE_BASE_URL.rstrip('/')}/post/{post_slug}#comments"
    body = (
        f"{reply_author} 回复了你在《{post_title}》下的评论：\n\n"
        f"{reply_content}\n\n"
        f"查看：{url}\n"
    )
    threading.Thread(
        target=_run_safe,
        args=(
            "comment-reply-email",
            _send_email,
            to_addr,
            f"你在《{post_title}》下的评论收到了回复",
            body,
        ),
        daemon=True,
    ).start()
