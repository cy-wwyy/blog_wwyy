"""Public email subscription: double opt-in and unsubscribe links."""

from __future__ import annotations

import re
import uuid

from fastapi import APIRouter, HTTPException, status
from fastapi.responses import RedirectResponse
from sqlmodel import col, func, select

from app import crud
from app.api.deps import SessionDep
from app.core.config import settings
from app.core.notify import notify_subscription_confirm
from app.core.security import subscriber_token, verify_subscriber_token
from app.models import (
    Subscriber,
    SubscribeRequest,
    SubscribeResponse,
    SubscriberStatus,
    utc_now,
)

router = APIRouter(prefix="/public", tags=["public-subscription"])

_EMAIL_RE = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")


def _site_redirect(query: str) -> RedirectResponse:
    base = settings.SITE_BASE_URL.rstrip("/")
    return RedirectResponse(f"{base}/subscribe?{query}", status_code=302)


@router.post("/subscribe")
def subscribe(payload: SubscribeRequest, session: SessionDep) -> SubscribeResponse:
    site = crud.get_site_config(session).site
    if not site.subscription_enabled:
        raise HTTPException(status_code=403, detail="邮件订阅暂未开启")
    email = payload.email.strip().lower()
    if not _EMAIL_RE.match(email):
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="请输入有效的邮箱地址",
        )
    subscriber = session.exec(
        select(Subscriber).where(func.lower(col(Subscriber.email)) == email)
    ).first()
    if subscriber is not None and subscriber.status == SubscriberStatus.CONFIRMED.value:
        return SubscribeResponse(
            status="confirmed", message="你已订阅，无需重复订阅。"
        )
    now = utc_now()
    if subscriber is None:
        subscriber = Subscriber(
            email=email,
            status=SubscriberStatus.PENDING.value,
            created_at=now,
            updated_at=now,
        )
    else:
        subscriber.status = SubscriberStatus.PENDING.value
        subscriber.confirmed_at = None
        subscriber.updated_at = now
    session.add(subscriber)
    session.commit()
    session.refresh(subscriber)

    base = settings.SITE_BASE_URL.rstrip("/")
    confirm_url = (
        f"{base}/api/v1/public/subscription/confirm"
        f"?id={subscriber.id}&token={subscriber_token(subscriber.id, 'confirm')}"
    )
    unsubscribe_url = (
        f"{base}/api/v1/public/subscription/unsubscribe"
        f"?id={subscriber.id}&token={subscriber_token(subscriber.id, 'unsubscribe')}"
    )
    notify_subscription_confirm(
        to_addr=subscriber.email,
        confirm_url=confirm_url,
        unsubscribe_url=unsubscribe_url,
    )
    return SubscribeResponse(
        status="pending",
        message="确认邮件已发送，请在邮箱中点击确认链接完成订阅。",
    )


@router.get("/subscription/confirm")
def confirm_subscription(
    id: uuid.UUID, token: str, session: SessionDep
) -> RedirectResponse:
    if not verify_subscriber_token(id, "confirm", token):
        return _site_redirect("status=invalid")
    subscriber = session.get(Subscriber, id)
    if subscriber is None:
        return _site_redirect("status=invalid")
    if subscriber.status == SubscriberStatus.CONFIRMED.value:
        return _site_redirect("status=confirmed")
    if subscriber.status != SubscriberStatus.PENDING.value:
        return _site_redirect("status=invalid")
    subscriber.status = SubscriberStatus.CONFIRMED.value
    subscriber.confirmed_at = utc_now()
    session.add(subscriber)
    session.commit()
    return _site_redirect("status=confirmed")


@router.get("/subscription/unsubscribe")
def unsubscribe(
    id: uuid.UUID, token: str, session: SessionDep
) -> RedirectResponse:
    if not verify_subscriber_token(id, "unsubscribe", token):
        return _site_redirect("status=invalid")
    subscriber = session.get(Subscriber, id)
    if subscriber is None:
        return _site_redirect("status=invalid")
    subscriber.status = SubscriberStatus.UNSUBSCRIBED.value
    subscriber.confirmed_at = None
    session.add(subscriber)
    session.commit()
    return _site_redirect("status=unsubscribed")
