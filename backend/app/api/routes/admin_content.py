"""Admin CRUD for standalone pages, memos and shelf items."""

from __future__ import annotations

import uuid
from typing import Annotated

from fastapi import APIRouter, HTTPException, Query, status
from sqlalchemy import func
from sqlmodel import Session, col, select

from app.api.deps import CurrentUser, SessionDep
from app.core.media import media_url
from app.core.revisions import (
    delete_revisions,
    prune_revisions,
    record_revision_if_changed,
    snapshot_of,
)
from app.core.security import preview_token
from app.core.slugs import normalize_slug, slug_exists, unique_slug
from app.models import (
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
        seo_title=page.seo_title,
        seo_description=page.seo_description,
        canonical_url=page.canonical_url,
        noindex=page.noindex,
        preview_token=preview_token(page.id),
        created_at=page.created_at,
        updated_at=page.updated_at,
    )


def _to_memo_admin(memo: Memo) -> MemoAdminRead:
    return MemoAdminRead(
        id=memo.id,
        content=memo.content,
        is_published=memo.is_published,
        preview_token=preview_token(memo.id),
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
        seo_title=(payload.seo_title or "").strip() or None,
        seo_description=(payload.seo_description or "").strip() or None,
        canonical_url=(payload.canonical_url or "").strip() or None,
        noindex=payload.noindex,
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
    before_snapshot = snapshot_of(session, "page", page)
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
    if "seo_title" in fields:
        page.seo_title = (payload.seo_title or "").strip() or None
    if "seo_description" in fields:
        page.seo_description = (payload.seo_description or "").strip() or None
    if "canonical_url" in fields:
        page.canonical_url = (payload.canonical_url or "").strip() or None
    if "noindex" in fields and payload.noindex is not None:
        page.noindex = payload.noindex
    recorded = record_revision_if_changed(session, "page", page, before_snapshot)
    session.add(page)
    session.commit()
    session.refresh(page)
    if recorded:
        prune_revisions(session, "page", page_id)
    return _to_page_admin(page)


@router.delete("/pages/{page_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_page(
    page_id: uuid.UUID, _current_user: CurrentUser, session: SessionDep
) -> None:
    page = session.get(Page, page_id)
    if page is None:
        raise HTTPException(status_code=404, detail="页面不存在")
    delete_revisions(session, "page", page_id)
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
    memo = Memo(content=content, is_published=payload.is_published)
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
    before_snapshot = snapshot_of(session, "memo", memo)
    fields = payload.model_fields_set
    if "content" in fields and payload.content is not None:
        content = payload.content.strip()
        if not content:
            raise HTTPException(status_code=422, detail="内容不能为空")
        memo.content = content
    if "is_published" in fields and payload.is_published is not None:
        memo.is_published = payload.is_published
    recorded = record_revision_if_changed(session, "memo", memo, before_snapshot)
    session.add(memo)
    session.commit()
    session.refresh(memo)
    if recorded:
        prune_revisions(session, "memo", memo_id)
    return _to_memo_admin(memo)


@router.delete("/memos/{memo_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_memo(
    memo_id: uuid.UUID, _current_user: CurrentUser, session: SessionDep
) -> None:
    memo = session.get(Memo, memo_id)
    if memo is None:
        raise HTTPException(status_code=404, detail="闪念不存在")
    delete_revisions(session, "memo", memo_id)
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
    before_snapshot = snapshot_of(session, "shelf", item)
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
    recorded = record_revision_if_changed(session, "shelf", item, before_snapshot)
    session.add(item)
    session.commit()
    session.refresh(item)
    if recorded:
        prune_revisions(session, "shelf", item_id)
    return _to_shelf_admin(item, cover)


@router.delete("/shelf/{item_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_shelf_item(
    item_id: uuid.UUID, _current_user: CurrentUser, session: SessionDep
) -> None:
    item = session.get(ShelfItem, item_id)
    if item is None:
        raise HTTPException(status_code=404, detail="条目不存在")
    delete_revisions(session, "shelf", item_id)
    session.delete(item)
    session.commit()
