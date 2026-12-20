"""Admin CRUD for categories and tags."""

from __future__ import annotations

import uuid

from fastapi import APIRouter, HTTPException, status
from sqlalchemy import func
from sqlmodel import Session, col, select

from app.api.deps import CurrentUser, SessionDep
from app.core.slugs import normalize_slug, slug_exists, unique_slug
from app.models import (
    Category,
    CategoryAdminRead,
    CategoryCreate,
    CategoryListResponse,
    CategoryUpdate,
    Post,
    PostTag,
    Tag,
    TagAdminRead,
    TagCreate,
    TagListResponse,
    TagUpdate,
)

router = APIRouter(tags=["admin-taxonomy"])


def _category_counts(session: Session) -> dict:
    rows = session.exec(
        select(col(Post.category_id), func.count())
        .where(col(Post.category_id).is_not(None))
        .group_by(col(Post.category_id))
    ).all()
    return {category_id: int(count) for category_id, count in rows}


def _to_category_admin(category: Category, post_count: int) -> CategoryAdminRead:
    return CategoryAdminRead(
        id=category.id,
        name=category.name,
        slug=category.slug,
        description=category.description,
        parent_id=category.parent_id,
        sort_order=category.sort_order,
        post_count=post_count,
        created_at=category.created_at,
    )


def _tag_counts(session: Session) -> dict:
    rows = session.exec(
        select(col(PostTag.tag_id), func.count()).group_by(col(PostTag.tag_id))
    ).all()
    return {tag_id: int(count) for tag_id, count in rows}


def _to_tag_admin(tag: Tag, post_count: int) -> TagAdminRead:
    return TagAdminRead(
        id=tag.id,
        name=tag.name,
        slug=tag.slug,
        post_count=post_count,
        created_at=tag.created_at,
    )


def _resolve_slug(
    session: Session,
    model: type,
    *,
    provided: str | None,
    name: str,
    fallback_prefix: str,
    max_length: int,
    exclude_id: uuid.UUID | None = None,
) -> str:
    if provided is None or not provided.strip():
        return unique_slug(
            session,
            model,
            name,
            fallback_prefix=fallback_prefix,
            max_length=max_length,
            exclude_id=exclude_id,
        )
    slug = normalize_slug(provided)
    if not slug or len(slug) > max_length:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Slug 只能包含小写字母、数字和连字符",
        )
    if slug_exists(session, model, slug, exclude_id=exclude_id):
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT, detail="Slug 已被使用"
        )
    return slug


def _ensure_category_name_free(
    session: Session, name: str, exclude_id: uuid.UUID | None = None
) -> None:
    existing = session.exec(select(Category).where(col(Category.name) == name)).first()
    if existing is not None and existing.id != exclude_id:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT, detail="分类名称已存在"
        )


def _ensure_tag_name_free(
    session: Session, name: str, exclude_id: uuid.UUID | None = None
) -> None:
    existing = session.exec(select(Tag).where(col(Tag.name) == name)).first()
    if existing is not None and existing.id != exclude_id:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="标签名称已存在")


def _category_descendants(session: Session, root_id: uuid.UUID) -> set[uuid.UUID]:
    categories = session.exec(select(Category)).all()
    children: dict[uuid.UUID | None, list[uuid.UUID]] = {}
    for category in categories:
        children.setdefault(category.parent_id, []).append(category.id)
    result: set[uuid.UUID] = set()
    stack = list(children.get(root_id, []))
    while stack:
        current = stack.pop()
        if current in result:
            continue
        result.add(current)
        stack.extend(children.get(current, []))
    return result


@router.get("/categories")
def list_categories(_current_user: CurrentUser, session: SessionDep) -> CategoryListResponse:
    categories = session.exec(
        select(Category).order_by(col(Category.sort_order), col(Category.name))
    ).all()
    counts = _category_counts(session)
    return CategoryListResponse(
        items=[_to_category_admin(item, counts.get(item.id, 0)) for item in categories]
    )


@router.post("/categories", status_code=status.HTTP_201_CREATED)
def create_category(
    payload: CategoryCreate, _current_user: CurrentUser, session: SessionDep
) -> CategoryAdminRead:
    name = payload.name.strip()
    _ensure_category_name_free(session, name)
    if payload.parent_id is not None:
        parent = session.get(Category, payload.parent_id)
        if parent is None:
            raise HTTPException(status_code=404, detail="父分类不存在")
    slug = _resolve_slug(
        session,
        Category,
        provided=payload.slug,
        name=name,
        fallback_prefix="category",
        max_length=50,
    )
    category = Category(
        name=name,
        slug=slug,
        description=payload.description,
        parent_id=payload.parent_id,
        sort_order=payload.sort_order,
    )
    session.add(category)
    session.commit()
    session.refresh(category)
    return _to_category_admin(category, 0)


@router.patch("/categories/{category_id}")
def update_category(
    category_id: uuid.UUID,
    payload: CategoryUpdate,
    _current_user: CurrentUser,
    session: SessionDep,
) -> CategoryAdminRead:
    category = session.get(Category, category_id)
    if category is None:
        raise HTTPException(status_code=404, detail="分类不存在")
    fields = payload.model_fields_set
    if "name" in fields and payload.name is not None:
        name = payload.name.strip()
        _ensure_category_name_free(session, name, exclude_id=category_id)
        category.name = name
    if "slug" in fields and payload.slug is not None:
        category.slug = _resolve_slug(
            session,
            Category,
            provided=payload.slug,
            name=category.name,
            fallback_prefix="category",
            max_length=50,
            exclude_id=category_id,
        )
    if "description" in fields:
        category.description = payload.description
    if "sort_order" in fields and payload.sort_order is not None:
        category.sort_order = payload.sort_order
    if "parent_id" in fields:
        new_parent_id = payload.parent_id
        if new_parent_id is not None:
            if new_parent_id == category_id:
                raise HTTPException(status_code=422, detail="分类不能作为自己的父分类")
            parent = session.get(Category, new_parent_id)
            if parent is None:
                raise HTTPException(status_code=404, detail="父分类不存在")
            if new_parent_id in _category_descendants(session, category_id):
                raise HTTPException(status_code=422, detail="不能把分类移动到其子分类下")
        category.parent_id = new_parent_id
    session.add(category)
    session.commit()
    session.refresh(category)
    counts = _category_counts(session)
    return _to_category_admin(category, counts.get(category.id, 0))


@router.delete("/categories/{category_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_category(
    category_id: uuid.UUID, _current_user: CurrentUser, session: SessionDep
) -> None:
    category = session.get(Category, category_id)
    if category is None:
        raise HTTPException(status_code=404, detail="分类不存在")
    has_children = session.exec(
        select(Category).where(col(Category.parent_id) == category_id).limit(1)
    ).first()
    if has_children is not None:
        raise HTTPException(status_code=409, detail="请先删除或移动该分类下的子分类")
    post_count = int(
        session.exec(
            select(func.count())
            .select_from(Post)
            .where(col(Post.category_id) == category_id)
        ).one()
    )
    if post_count > 0:
        raise HTTPException(status_code=409, detail="该分类下还有文章，请先调整文章分类")
    session.delete(category)
    session.commit()


@router.get("/tags")
def list_tags(_current_user: CurrentUser, session: SessionDep) -> TagListResponse:
    tags = session.exec(select(Tag).order_by(col(Tag.name))).all()
    counts = _tag_counts(session)
    return TagListResponse(
        items=[_to_tag_admin(tag, counts.get(tag.id, 0)) for tag in tags]
    )


@router.post("/tags", status_code=status.HTTP_201_CREATED)
def create_tag(
    payload: TagCreate, _current_user: CurrentUser, session: SessionDep
) -> TagAdminRead:
    name = payload.name.strip()
    _ensure_tag_name_free(session, name)
    slug = _resolve_slug(
        session,
        Tag,
        provided=payload.slug,
        name=name,
        fallback_prefix="tag",
        max_length=50,
    )
    tag = Tag(name=name, slug=slug)
    session.add(tag)
    session.commit()
    session.refresh(tag)
    return _to_tag_admin(tag, 0)


@router.patch("/tags/{tag_id}")
def update_tag(
    tag_id: uuid.UUID,
    payload: TagUpdate,
    _current_user: CurrentUser,
    session: SessionDep,
) -> TagAdminRead:
    tag = session.get(Tag, tag_id)
    if tag is None:
        raise HTTPException(status_code=404, detail="标签不存在")
    fields = payload.model_fields_set
    if "name" in fields and payload.name is not None:
        name = payload.name.strip()
        _ensure_tag_name_free(session, name, exclude_id=tag_id)
        tag.name = name
    if "slug" in fields and payload.slug is not None:
        tag.slug = _resolve_slug(
            session,
            Tag,
            provided=payload.slug,
            name=tag.name,
            fallback_prefix="tag",
            max_length=50,
            exclude_id=tag_id,
        )
    session.add(tag)
    session.commit()
    session.refresh(tag)
    counts = _tag_counts(session)
    return _to_tag_admin(tag, counts.get(tag.id, 0))


@router.delete("/tags/{tag_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_tag(
    tag_id: uuid.UUID, _current_user: CurrentUser, session: SessionDep
) -> None:
    tag = session.get(Tag, tag_id)
    if tag is None:
        raise HTTPException(status_code=404, detail="标签不存在")
    session.delete(tag)
    session.commit()
