import threading
import time
import uuid
from datetime import UTC, datetime, timedelta

from fastapi import APIRouter, HTTPException, Request, Response, status
from sqlmodel import col, select

from app import crud
from app.api.deps import CurrentUser, SessionDep, SessionTokenDep
from app.core import security
from app.core.config import settings
from app.models import (
    AuthSession,
    ChangePasswordRequest,
    LoginRequest,
    NotificationType,
    ProfileUpdate,
    RevokeSessionsResponse,
    SessionListResponse,
    SessionPublic,
    User,
    UserPublic,
    utc_now,
)

router = APIRouter(prefix="/auth", tags=["auth"])

_login_failures: dict[str, list[float]] = {}
_login_failures_lock = threading.Lock()


def _prune_login_failures(key: str, window_seconds: float) -> list[float]:
    now = time.monotonic()
    attempts = [stamp for stamp in _login_failures.get(key, []) if now - stamp < window_seconds]
    if attempts:
        _login_failures[key] = attempts
    else:
        _login_failures.pop(key, None)
    return attempts


def _login_retry_after(ip: str) -> int:
    max_failures = max(1, settings.LOGIN_MAX_FAILURES)
    window_seconds = max(1.0, settings.LOGIN_WINDOW_MINUTES * 60.0)
    with _login_failures_lock:
        attempts = _prune_login_failures(ip, window_seconds)
    if len(attempts) < max_failures:
        return 0
    elapsed = time.monotonic() - attempts[0]
    return max(1, int(window_seconds - elapsed))


def _record_login_failure(ip: str) -> None:
    window_seconds = max(1.0, settings.LOGIN_WINDOW_MINUTES * 60.0)
    with _login_failures_lock:
        attempts = _prune_login_failures(ip, window_seconds)
        attempts.append(time.monotonic())
        _login_failures[ip] = attempts


def _clear_login_failures(ip: str) -> None:
    with _login_failures_lock:
        _login_failures.pop(ip, None)


def _client_ip(request: Request) -> str:
    forwarded = request.headers.get("x-forwarded-for")
    if forwarded:
        return forwarded.split(",")[0].strip()
    return request.client.host if request.client else "unknown"


def _describe_user_agent(user_agent: str) -> str:
    if not user_agent:
        return "未知设备"
    lowered = user_agent.lower()
    browser = next(
        (
            name
            for name, marker in (
                ("Edge", "edg/"),
                ("Chrome", "chrome/"),
                ("Firefox", "firefox/"),
                ("Safari", "safari/"),
            )
            if marker in lowered
        ),
        "浏览器",
    )
    system = next(
        (
            name
            for name, marker in (
                ("Windows", "windows"),
                ("macOS", "mac os"),
                ("Android", "android"),
                ("iOS", "iphone"),
                ("iOS", "ipad"),
                ("Linux", "linux"),
            )
            if marker in lowered
        ),
        "未知系统",
    )
    return f"{system} / {browser}"


def _to_user_public(user: User) -> UserPublic:
    return UserPublic(
        id=user.id,
        username=user.username,
        email=user.email,
        display_name=user.display_name,
        bio=user.bio,
    )


@router.post("/login")
def login(
    payload: LoginRequest, request: Request, response: Response, session: SessionDep
) -> UserPublic:
    ip = _client_ip(request)
    request.state.audit_username = payload.username.strip()[:100] or None
    retry_after = _login_retry_after(ip)
    if retry_after > 0:
        minutes = max(1, (retry_after + 59) // 60)
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail=f"登录失败次数过多，请 {minutes} 分钟后重试",
            headers={"Retry-After": str(retry_after)},
        )
    user = crud.authenticate(
        session, username=payload.username, password=payload.password
    )
    if user is None or not user.is_active:
        _record_login_failure(ip)
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Incorrect username or password",
        )
    _clear_login_failures(ip)
    token = security.generate_session_token()
    expire_days = (
        settings.REMEMBER_ME_DAYS if payload.remember else settings.SESSION_EXPIRE_DAYS
    )
    expires_at = datetime.now(UTC) + timedelta(days=expire_days)
    user_agent = request.headers.get("user-agent", "")
    crud.create_session(
        session,
        user_id=user.id,
        token=token,
        expires_at=expires_at,
        user_agent=user_agent,
        ip=ip,
    )
    request.state.audit_user_id = user.id
    request.state.audit_username = user.username
    crud.create_notification(
        session,
        type=NotificationType.LOGIN.value,
        title="新登录",
        content=f"你的账号刚刚在 {ip} 登录（{_describe_user_agent(user_agent)}）。",
        details={"ip": ip, "user_agent": user_agent},
    )

    response.set_cookie(
        key=settings.SESSION_COOKIE_NAME,
        value=token,
        max_age=expire_days * 24 * 60 * 60,
        httponly=True,
        secure=settings.COOKIE_SECURE,
        samesite="lax",
        path="/",
    )
    return _to_user_public(user)


@router.post("/logout", status_code=status.HTTP_204_NO_CONTENT)
def logout(
    request: Request,
    response: Response,
    session: SessionDep,
    session_token: SessionTokenDep = None,
) -> None:
    if session_token:
        user = crud.get_user_by_session_token(session, session_token)
        if user is not None:
            request.state.audit_user_id = user.id
            request.state.audit_username = user.username
        crud.delete_session_by_token(session, session_token)
    response.delete_cookie(
        key=settings.SESSION_COOKIE_NAME,
        path="/",
        httponly=True,
        secure=settings.COOKIE_SECURE,
        samesite="lax",
    )


@router.get("/me")
def read_me(current_user: CurrentUser) -> UserPublic:
    return _to_user_public(current_user)


@router.patch("/me")
def update_me(
    payload: ProfileUpdate, current_user: CurrentUser, session: SessionDep
) -> UserPublic:
    display_name = payload.display_name.strip()
    if not display_name:
        raise HTTPException(status_code=422, detail="显示名称不能为空")
    fields = payload.model_fields_set
    email = current_user.email
    if "email" in fields:
        raw_email = payload.email.strip() if payload.email else None
        if raw_email:
            if "@" not in raw_email or " " in raw_email:
                raise HTTPException(status_code=422, detail="邮箱格式不正确")
            taken = session.exec(select(User).where(User.email == raw_email)).first()
            if taken is not None and taken.id != current_user.id:
                raise HTTPException(status_code=409, detail="邮箱已被使用")
        email = raw_email
    current_user.display_name = display_name[:100]
    current_user.email = email
    if "bio" in fields:
        bio = payload.bio.strip() if payload.bio else None
        current_user.bio = bio or None
    session.add(current_user)
    session.commit()
    session.refresh(current_user)
    return _to_user_public(current_user)


@router.post("/change-password", status_code=status.HTTP_204_NO_CONTENT)
def change_password(
    payload: ChangePasswordRequest, current_user: CurrentUser, session: SessionDep
) -> None:
    if not security.verify_password(payload.current_password, current_user.password_hash):
        raise HTTPException(status_code=400, detail="当前密码不正确")
    current_user.password_hash = security.hash_password(payload.new_password)
    session.add(current_user)
    session.commit()


@router.get("/sessions")
def list_sessions(
    current_user: CurrentUser,
    session: SessionDep,
    session_token: SessionTokenDep = None,
) -> SessionListResponse:
    current_hash = security.hash_session_token(session_token) if session_token else None
    now = utc_now()
    rows = list(
        session.exec(
            select(AuthSession)
            .where(
                col(AuthSession.user_id) == current_user.id,
                col(AuthSession.expires_at) > now,
            )
            .order_by(col(AuthSession.created_at).desc())
        ).all()
    )
    return SessionListResponse(
        items=[
            SessionPublic(
                id=row.id,
                user_agent=row.user_agent,
                ip=row.ip,
                created_at=row.created_at,
                expires_at=row.expires_at,
                is_current=bool(current_hash and row.token_hash == current_hash),
            )
            for row in rows
        ]
    )


@router.delete("/sessions/{session_id}", status_code=status.HTTP_204_NO_CONTENT)
def revoke_session(
    session_id: uuid.UUID,
    current_user: CurrentUser,
    session: SessionDep,
    response: Response,
    session_token: SessionTokenDep = None,
) -> None:
    target = session.get(AuthSession, session_id)
    if target is None or target.user_id != current_user.id:
        raise HTTPException(status_code=404, detail="会话不存在")
    current_hash = security.hash_session_token(session_token) if session_token else None
    is_current = bool(current_hash and target.token_hash == current_hash)
    session.delete(target)
    session.commit()
    if is_current:
        response.delete_cookie(
            key=settings.SESSION_COOKIE_NAME,
            path="/",
            httponly=True,
            secure=settings.COOKIE_SECURE,
            samesite="lax",
        )


@router.post("/sessions/revoke-others")
def revoke_other_sessions(
    current_user: CurrentUser,
    session: SessionDep,
    session_token: SessionTokenDep = None,
) -> RevokeSessionsResponse:
    current_hash = security.hash_session_token(session_token) if session_token else ""
    rows = list(
        session.exec(
            select(AuthSession).where(
                col(AuthSession.user_id) == current_user.id,
                col(AuthSession.token_hash) != current_hash,
            )
        ).all()
    )
    for row in rows:
        session.delete(row)
    session.commit()
    return RevokeSessionsResponse(revoked=len(rows))
