from datetime import UTC, datetime, timedelta

from fastapi import APIRouter, HTTPException, Request, Response, status
from sqlmodel import select

from app import crud
from app.api.deps import CurrentUser, SessionDep, SessionTokenDep
from app.core import security
from app.core.config import settings
from app.models import (
    ChangePasswordRequest,
    LoginRequest,
    NotificationType,
    ProfileUpdate,
    User,
    UserPublic,
)

router = APIRouter(prefix="/auth", tags=["auth"])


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
    user = crud.authenticate(
        session, username=payload.username, password=payload.password
    )
    if user is None or not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Incorrect username or password",
        )
    token = security.generate_session_token()
    expire_days = (
        settings.REMEMBER_ME_DAYS if payload.remember else settings.SESSION_EXPIRE_DAYS
    )
    expires_at = datetime.now(UTC) + timedelta(days=expire_days)
    crud.create_session(session, user_id=user.id, token=token, expires_at=expires_at)

    ip = _client_ip(request)
    user_agent = request.headers.get("user-agent", "")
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
    response: Response, session: SessionDep, session_token: SessionTokenDep = None
) -> None:
    if session_token:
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
