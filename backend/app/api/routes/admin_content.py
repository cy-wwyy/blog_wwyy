"""Admin CRUD for standalone pages, memos, shelf items and friend links."""

from __future__ import annotations

import uuid
from typing import Annotated
from urllib.parse import urlsplit

from fastapi import APIRouter, HTTPException, Query, status
from sqlalchemy import func
from sqlmodel import Session, col, select

from app.api.deps import CurrentUser, SessionDep
from app.core.media import media_url
from app.core.slugs import normalize_slug, slug_exists, unique_slug
from app.models import (
    FriendLink,
    FriendLinkAdminRead,
    FriendLinkCreate,
    FriendLinkListResponse,
    FriendLinkUpdate,
    Media,
    Memo,
    MemoAdminRead,
    MemoCreate,
    MemoListResponse,
    MemoUpdate,
    Page,
    PageAdminRead,
    PageCreate,
    PageListResponse,
    PageUpdate,
    ShelfItem,
    ShelfItemAdminRead,
    ShelfItemCreate,
    ShelfItemUpdate,
    ShelfKind,
    ShelfListAdminResponse,
    ShelfStatus,
)

router = APIRouter(tags=["admin-content"])


def _to_page_admin(page: Page) -> PageAdminRead:
    return PageAdminRead(
        id=page.id,
        title=page.title,
        slug=page.slug,
        content=page.content,
        is_published=page.is_published,
        created_at=page.created_at,
        updated_at=page.updated_at,
    )


def _to_memo_admin(memo: Memo) -> MemoAdminRead:
    return MemoAdminRead(
        id=memo.id,
        content=memo.content,
        created_at=memo.created_at,
        updated_at=memo.updated_at,
    )


def _resolve_page_slug(
    session: Session,
    *,
    provided: str | None,
    title: str,
    exclude_id: uuid.UUID | None = None,
) -> str:
    if provided is None or not provided.strip():
        return unique_slug(
            session, Page, title, fallback_prefix="page", exclude_id=exclude_id
        )
    slug = normalize_slug(provided)
    if not slug or len(slug) > 200:
        raise HTTPException(status_code=422, detail="Slug 只能包含小写字母、数字和连字符")
    if slug_exists(session, Page, slug, exclude_id=exclude_id):
        raise HTTPException(status_code=409, detail="Slug 已被使用")
    return slug


@router.get("/pages")
def list_pages(
    _current_user: CurrentUser,
    session: SessionDep,
    page: Annotated[int, Query(ge=1)] = 1,
    page_size: Annotated[int, Query(ge=1, le=50)] = 10,
) -> PageListResponse:
    total = int(session.exec(select(func.count()).select_from(Page)).one())
    items = session.exec(
        select(Page)
        .order_by(col(Page.updated_at).desc(), col(Page.id).desc())
        .offset((page - 1) * page_size)
        .limit(page_size)
    ).all()
    return PageListResponse(
        items=[_to_page_admin(item) for item in items],
        total=total,
        page=page,
        page_size=page_size,
        pages=max(1, -(-total // page_size)),
    )


@router.post("/pages", status_code=status.HTTP_201_CREATED)
def create_page(
    payload: PageCreate, _current_user: CurrentUser, session: SessionDep
) -> PageAdminRead:
    title = payload.title.strip()
    if not title:
        raise HTTPException(status_code=422, detail="标题不能为空")
    slug = _resolve_page_slug(session, provided=payload.slug, title=title)
    page = Page(
        title=title,
        slug=slug,
        content=payload.content,
        is_published=payload.is_published,
    )
    session.add(page)
    session.commit()
    session.refresh(page)
    return _to_page_admin(page)


@router.get("/pages/{page_id}")
def get_page(
    page_id: uuid.UUID, _current_user: CurrentUser, session: SessionDep
) -> PageAdminRead:
    page = session.get(Page, page_id)
    if page is None:
        raise HTTPException(status_code=404, detail="页面不存在")
    return _to_page_admin(page)


@router.patch("/pages/{page_id}")
def update_page(
    page_id: uuid.UUID,
    payload: PageUpdate,
    _current_user: CurrentUser,
    session: SessionDep,
) -> PageAdminRead:
    page = session.get(Page, page_id)
    if page is None:
        raise HTTPException(status_code=404, detail="页面不存在")
    fields = payload.model_fields_set
    if "title" in fields and payload.title is not None:
        title = payload.title.strip()
        if not title:
            raise HTTPException(status_code=422, detail="标题不能为空")
        page.title = title
    if "slug" in fields and payload.slug is not None:
        page.slug = _resolve_page_slug(
            session, provided=payload.slug, title=page.title, exclude_id=page_id
        )
    if "content" in fields and payload.content is not None:
        page.content = payload.content
    if "is_published" in fields and payload.is_published is not None:
        page.is_published = payload.is_published
    session.add(page)
    session.commit()
    session.refresh(page)
    return _to_page_admin(page)


@router.delete("/pages/{page_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_page(
    page_id: uuid.UUID, _current_user: CurrentUser, session: SessionDep
) -> None:
    page = session.get(Page, page_id)
    if page is None:
        raise HTTPException(status_code=404, detail="页面不存在")
    session.delete(page)
    session.commit()


@router.get("/memos")
def list_memos(
    _current_user: CurrentUser,
    session: SessionDep,
    page: Annotated[int, Query(ge=1)] = 1,
    page_size: Annotated[int, Query(ge=1, le=50)] = 20,
) -> MemoListResponse:
    total = int(session.exec(select(func.count()).select_from(Memo)).one())
    items = session.exec(
        select(Memo)
        .order_by(col(Memo.created_at).desc(), col(Memo.id).desc())
        .offset((page - 1) * page_size)
        .limit(page_size)
    ).all()
    return MemoListResponse(
        items=[_to_memo_admin(item) for item in items],
        total=total,
        page=page,
        page_size=page_size,
        pages=max(1, -(-total // page_size)),
    )


@router.post("/memos", status_code=status.HTTP_201_CREATED)
def create_memo(
    payload: MemoCreate, _current_user: CurrentUser, session: SessionDep
) -> MemoAdminRead:
    content = payload.content.strip()
    if not content:
        raise HTTPException(status_code=422, detail="内容不能为空")
    memo = Memo(content=content)
    session.add(memo)
    session.commit()
    session.refresh(memo)
    return _to_memo_admin(memo)


@router.patch("/memos/{memo_id}")
def update_memo(
    memo_id: uuid.UUID,
    payload: MemoUpdate,
    _current_user: CurrentUser,
    session: SessionDep,
) -> MemoAdminRead:
    memo = session.get(Memo, memo_id)
    if memo is None:
        raise HTTPException(status_code=404, detail="闪念不存在")
    if "content" in payload.model_fields_set and payload.content is not None:
        content = payload.content.strip()
        if not content:
            raise HTTPException(status_code=422, detail="内容不能为空")
        memo.content = content
    session.add(memo)
    session.commit()
    session.refresh(memo)
    return _to_memo_admin(memo)


@router.delete("/memos/{memo_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_memo(
    memo_id: uuid.UUID, _current_user: CurrentUser, session: SessionDep
) -> None:
    memo = session.get(Memo, memo_id)
    if memo is None:
        raise HTTPException(status_code=404, detail="闪念不存在")
    session.delete(memo)
    session.commit()


def _to_shelf_admin(item: ShelfItem, cover: Media | None) -> ShelfItemAdminRead:
    return ShelfItemAdminRead(
        id=item.id,
        kind=ShelfKind(item.kind),
        title=item.title,
        creator=item.creator,
        cover_url=media_url(cover.storage_key) if cover else None,
        cover_media_id=item.cover_media_id,
        rating=item.rating,
        status=ShelfStatus(item.status),
        review=item.review,
        finished_at=item.finished_at,
        created_at=item.created_at,
    )


def _validate_cover_media(session: Session, cover_media_id: uuid.UUID | None) -> Media | None:
    if cover_media_id is None:
        return None
    media = session.get(Media, cover_media_id)
    if media is None:
        raise HTTPException(status_code=404, detail="封面图片不存在")
    return media


@router.get("/shelf")
def list_shelf_admin(
    _current_user: CurrentUser,
    session: SessionDep,
    page: Annotated[int, Query(ge=1)] = 1,
    page_size: Annotated[int, Query(ge=1, le=50)] = 20,
    kind: ShelfKind | None = None,
    status_filter: Annotated[ShelfStatus | None, Query(alias="status")] = None,
) -> ShelfListAdminResponse:
    conditions = []
    if kind is not None:
        conditions.append(col(ShelfItem.kind) == kind.value)
    if status_filter is not None:
        conditions.append(col(ShelfItem.status) == status_filter.value)
    statement = select(ShelfItem)
    count_statement = select(func.count()).select_from(ShelfItem)
    for condition in conditions:
        statement = statement.where(condition)
        count_statement = count_statement.where(condition)
    total = int(session.exec(count_statement).one())
    items = session.exec(
        statement.order_by(
            col(ShelfItem.finished_at).desc().nulls_last(),
            col(ShelfItem.created_at).desc(),
        )
        .offset((page - 1) * page_size)
        .limit(page_size)
    ).all()
    media_ids = list({item.cover_media_id for item in items if item.cover_media_id})
    covers = (
        {
            media.id: media
            for media in session.exec(
                select(Media).where(col(Media.id).in_(media_ids))
            ).all()
        }
        if media_ids
        else {}
    )
    return ShelfListAdminResponse(
        items=[
            _to_shelf_admin(item, covers.get(item.cover_media_id))
            for item in items
        ],
        total=total,
        page=page,
        page_size=page_size,
        pages=max(1, -(-total // page_size)),
    )


@router.post("/shelf", status_code=status.HTTP_201_CREATED)
def create_shelf_item(
    payload: ShelfItemCreate, _current_user: CurrentUser, session: SessionDep
) -> ShelfItemAdminRead:
    title = payload.title.strip()
    if not title:
        raise HTTPException(status_code=422, detail="标题不能为空")
    cover = _validate_cover_media(session, payload.cover_media_id)
    item = ShelfItem(
        kind=payload.kind.value,
        title=title,
        creator=payload.creator,
        cover_media_id=payload.cover_media_id,
        rating=payload.rating,
        status=payload.status.value,
        review=payload.review,
        finished_at=payload.finished_at,
    )
    session.add(item)
    session.commit()
    session.refresh(item)
    return _to_shelf_admin(item, cover)


@router.patch("/shelf/{item_id}")
def update_shelf_item(
    item_id: uuid.UUID,
    payload: ShelfItemUpdate,
    _current_user: CurrentUser,
    session: SessionDep,
) -> ShelfItemAdminRead:
    item = session.get(ShelfItem, item_id)
    if item is None:
        raise HTTPException(status_code=404, detail="条目不存在")
    fields = payload.model_fields_set
    if "title" in fields and payload.title is not None:
        title = payload.title.strip()
        if not title:
            raise HTTPException(status_code=422, detail="标题不能为空")
        item.title = title
    if "kind" in fields and payload.kind is not None:
        item.kind = payload.kind.value
    if "creator" in fields:
        item.creator = payload.creator
    if "rating" in fields:
        item.rating = payload.rating
    if "status" in fields and payload.status is not None:
        item.status = payload.status.value
    if "review" in fields:
        item.review = payload.review
    if "finished_at" in fields:
        item.finished_at = payload.finished_at
    cover = _validate_cover_media(
        session,
        payload.cover_media_id
        if "cover_media_id" in fields
        else item.cover_media_id,
    )
    if "cover_media_id" in fields:
        item.cover_media_id = payload.cover_media_id
    session.add(item)
    session.commit()
    session.refresh(item)
    return _to_shelf_admin(item, cover)


@router.delete("/shelf/{item_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_shelf_item(
    item_id: uuid.UUID, _current_user: CurrentUser, session: SessionDep
) -> None:
    item = session.get(ShelfItem, item_id)
    if item is None:
        raise HTTPException(status_code=404, detail="条目不存在")
    session.delete(item)
    session.commit()


def _validate_url(value: str, *, field: str, allow_relative: bool = False) -> str:
    value = value.strip()
    if allow_relative and value.startswith("/"):
        return value
    parsed = urlsplit(value)
    if parsed.scheme not in {"http", "https"} or not parsed.netloc:
        raise HTTPException(status_code=422, detail=f"{field}必须是 http(s) 链接")
    return value


def _to_link_admin(link: FriendLink) -> FriendLinkAdminRead:
    return FriendLinkAdminRead(
        id=link.id,
        name=link.name,
        url=link.url,
        description=link.description,
        avatar_url=link.avatar_url,
        sort_order=link.sort_order,
        is_active=link.is_active,
        created_at=link.created_at,
    )


@router.get("/links")
def list_links(_current_user: CurrentUser, session: SessionDep) -> FriendLinkListResponse:
    links = session.exec(
        select(FriendLink).order_by(col(FriendLink.sort_order), col(FriendLink.created_at))
    ).all()
    return FriendLinkListResponse(
        items=[_to_link_admin(link) for link in links], total=len(links)
    )


@router.post("/links", status_code=status.HTTP_201_CREATED)
def create_link(
    payload: FriendLinkCreate, _current_user: CurrentUser, session: SessionDep
) -> FriendLinkAdminRead:
    name = payload.name.strip()
    if not name:
        raise HTTPException(status_code=422, detail="名称不能为空")
    url = _validate_url(payload.url, field="网址")
    avatar_url = (
        _validate_url(payload.avatar_url, field="头像地址", allow_relative=True)
        if payload.avatar_url
        else None
    )
    link = FriendLink(
        name=name,
        url=url,
        description=payload.description,
        avatar_url=avatar_url,
        sort_order=payload.sort_order,
        is_active=payload.is_active,
    )
    session.add(link)
    session.commit()
    session.refresh(link)
    return _to_link_admin(link)


@router.patch("/links/{link_id}")
def update_link(
    link_id: uuid.UUID,
    payload: FriendLinkUpdate,
    _current_user: CurrentUser,
    session: SessionDep,
) -> FriendLinkAdminRead:
    link = session.get(FriendLink, link_id)
    if link is None:
        raise HTTPException(status_code=404, detail="友链不存在")
    fields = payload.model_fields_set
    if "name" in fields and payload.name is not None:
        name = payload.name.strip()
        if not name:
            raise HTTPException(status_code=422, detail="名称不能为空")
        link.name = name
    if "url" in fields and payload.url is not None:
        link.url = _validate_url(payload.url, field="网址")
    if "description" in fields:
        link.description = payload.description
    if "avatar_url" in fields:
        link.avatar_url = (
            _validate_url(payload.avatar_url, field="头像地址", allow_relative=True)
            if payload.avatar_url
            else None
        )
    if "sort_order" in fields and payload.sort_order is not None:
        link.sort_order = payload.sort_order
    if "is_active" in fields and payload.is_active is not None:
        link.is_active = payload.is_active
    session.add(link)
    session.commit()
    session.refresh(link)
    return _to_link_admin(link)


@router.delete("/links/{link_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_link(
    link_id: uuid.UUID, _current_user: CurrentUser, session: SessionDep
) -> None:
    link = session.get(FriendLink, link_id)
    if link is None:
        raise HTTPException(status_code=404, detail="友链不存在")
    session.delete(link)
    session.commit()
