"""Public read APIs for the site front-end (themes share these endpoints)."""

from __future__ import annotations

import json
import math
import uuid
from datetime import UTC, datetime, timedelta
from email.utils import format_datetime
from typing import Annotated
from urllib.parse import urlencode
from xml.sax.saxutils import escape as xml_escape

from fastapi import APIRouter, HTTPException, Query, Request, Response, status
from sqlalchemy import and_, case, func, or_
from sqlmodel import Session, col, select

from app import crud
from app.api.deps import OptionalUser, SessionDep
from app.api.request_utils import visitor_hash
from app.core.config import settings
from app.core.markdown import (
    extract_toc,
    make_excerpt,
    make_search_snippet,
    render_markdown,
)
from app.core.media import media_url
from app.core.og_image import render_og_image
from app.core.security import verify_password, verify_preview_token
from app.core.time import normalize_utc, shanghai_today
from app.models import (
    Album,
    AlbumDetailPublic,
    AlbumPhoto,
    AlbumPhotoListResponse,
    AlbumPublic,
    ArchiveMonth,
    ArchiveYear,
    Category,
    CategoryPostsResponse,
    CategoryPublic,
    CategoryWithCount,
    Comment,
    CommentStatus,
    Footprint,
    FootprintPhoto,
    FootprintPhotoPublic,
    FootprintPublic,
    HomeResponse,
    Journey,
    JourneyDetailPublic,
    JourneyPublic,
    LatestCommentPublic,
    LikeResponse,
    Media,
    Memo,
    MemoPublic,
    MemoPublicListResponse,
    Page,
    PagePublic,
    Post,
    PostBrief,
    PostCardPublic,
    PostDetailPublic,
    PostLike,
    PostListResponse,
    PostNavItem,
    PostStatus,
    PostTag,
    PostView,
    PostViewResponse,
    PostVisibility,
    PublicFootprintsResponse,
    RandomPostResponse,
    RedirectResolveResponse,
    RedirectRule,
    SearchResponse,
    SearchResultPublic,
    ShelfItem,
    ShelfItemPublic,
    ShelfKind,
    ShelfListPublicResponse,
    ShelfStatus,
    SiteConfig,
    SiteConfigPublic,
    Tag,
    TagPostsResponse,
    TagPublic,
    TagWithCount,
    TocItem,
    UnlockRequest,
    UnlockResponse,
    ViewTrackRequest,
    utc_now,
)

router = APIRouter(prefix="/public", tags=["public"])


def _pages(total: int, page_size: int) -> int:
    return max(1, math.ceil(total / page_size))


def _visible_now():
    return or_(col(Post.published_at).is_(None), col(Post.published_at) <= utc_now())


def _public_filter() -> tuple:
    return (
        Post.status == PostStatus.PUBLISHED.value,
        Post.visibility == PostVisibility.PUBLIC.value,
        col(Post.deleted_at).is_(None),
        _visible_now(),
    )


def _public_order() -> tuple:
    return (
        col(Post.is_pinned).desc(),
        col(Post.published_at).desc(),
        col(Post.id).desc(),
    )


def _tag_counts(session: Session) -> list[TagWithCount]:
    public_posts = select(Post.id).where(*_public_filter())
    rows = session.exec(
        select(Tag, func.count(col(PostTag.post_id)))
        .outerjoin(
            PostTag,
            and_(
                col(PostTag.tag_id) == col(Tag.id),
                col(PostTag.post_id).in_(public_posts),
            ),
        )
        .group_by(col(Tag.id))
        .order_by(func.count(col(PostTag.post_id)).desc(), col(Tag.name))
    ).all()
    return [
        TagWithCount(id=tag.id, name=tag.name, slug=tag.slug, post_count=int(count))
        for tag, count in rows
    ]


def _find_published_post(session: Session, slug: str) -> Post:
    post = session.exec(select(Post).where(col(Post.slug) == slug)).first()
    if (
        post is None
        or post.status != PostStatus.PUBLISHED.value
        or post.deleted_at is not None
    ):
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Post not found")
    published_at = normalize_utc(post.published_at)
    if published_at is not None and published_at > utc_now():
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Post not found")
    return post


def _ensure_can_view(post: Post, user: object | None) -> None:
    if post.visibility == PostVisibility.PRIVATE.value:
        is_author = user is not None and getattr(user, "id", None) == post.author_id
        if not is_author:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND, detail="Post not found"
            )


def _descendant_category_ids(session: Session, root_id) -> list:
    categories = session.exec(select(Category)).all()
    children: dict = {}
    for category in categories:
        if category.parent_id is not None:
            children.setdefault(category.parent_id, []).append(category.id)
    result = [root_id]
    stack = [root_id]
    while stack:
        current = stack.pop()
        for child_id in children.get(current, []):
            if child_id not in result:
                result.append(child_id)
                stack.append(child_id)
    return result


@router.get("/site")
def get_site(session: SessionDep) -> SiteConfigPublic:
    return crud.get_site_config(session)


@router.get("/home")
def get_home(session: SessionDep) -> HomeResponse:
    site = crud.get_site_config(session)
    base = select(Post).where(*_public_filter())
    latest_posts = list(session.exec(base.order_by(*_public_order()).limit(10)).all())
    latest_total = int(
        session.exec(select(func.count()).select_from(Post).where(*_public_filter())).one()
    )
    latest_cards = crud.build_post_cards(session, latest_posts)

    hero_post = None
    if site.site.featured_post_slug:
        hero_post = session.exec(
            select(Post).where(
                *_public_filter(), col(Post.slug) == site.site.featured_post_slug
            )
        ).first()
    if hero_post is None:
        hero_post = next((post for post in latest_posts if post.is_pinned), None)
    if hero_post is None and latest_posts:
        hero_post = latest_posts[0]
    hero_card = crud.build_post_cards(session, [hero_post])[0] if hero_post else None

    # Popular: rank by views collected in the last 30 days, then all-time views.
    since = shanghai_today() - timedelta(days=29)
    recent_rows = session.exec(
        select(col(PostView.post_id), func.count())
        .where(col(PostView.viewed_on) >= since)
        .group_by(col(PostView.post_id))
    ).all()
    recent_views = {post_id: int(count) for post_id, count in recent_rows}
    popular_candidates = [
        post
        for post in session.exec(
            select(Post)
            .where(*_public_filter())
            .order_by(col(Post.views).desc(), col(Post.published_at).desc())
            .limit(200)
        ).all()
        if hero_post is None or post.id != hero_post.id
    ]
    popular_candidates.sort(
        key=lambda post: (
            recent_views.get(post.id, 0),
            post.views,
            normalize_utc(post.published_at or post.created_at) or utc_now(),
        ),
        reverse=True,
    )
    popular_posts = popular_candidates[:4]
    comment_rows = session.exec(
        select(Comment, Post)
        .join(Post, col(Post.id) == col(Comment.post_id))
        .where(
            col(Comment.status) == CommentStatus.APPROVED.value,
            *_public_filter(),
        )
        .order_by(col(Comment.created_at).desc())
        .limit(5)
    ).all()
    latest_comments = [
        LatestCommentPublic(
            id=comment.id,
            post_title=post.title,
            post_slug=post.slug,
            author_name=comment.author_name,
            content=comment.content,
            created_at=comment.created_at,
        )
        for comment, post in comment_rows
    ]
    return HomeResponse(
        site=site,
        hero=hero_card,
        popular=crud.build_post_cards(session, popular_posts),
        latest=latest_cards,
        latest_total=latest_total,
        tags=_tag_counts(session),
        latest_comments=latest_comments,
        post_count=latest_total,
        category_count=int(
            session.exec(select(func.count()).select_from(Category)).one()
        ),
        comment_count=int(
            session.exec(
                select(func.count())
                .select_from(Comment)
                .where(col(Comment.status) == CommentStatus.APPROVED.value)
            ).one()
        ),
        tag_count=int(session.exec(select(func.count()).select_from(Tag)).one()),
    )


@router.get("/posts")
def list_public_posts(
    session: SessionDep,
    page: Annotated[int, Query(ge=1)] = 1,
    page_size: Annotated[int, Query(ge=1, le=50)] = 10,
    category: str | None = None,
    tag: str | None = None,
) -> PostListResponse:
    statement = select(Post).where(*_public_filter())
    count_statement = select(func.count()).select_from(Post).where(*_public_filter())
    if category:
        category_row = session.exec(
            select(Category).where(col(Category.slug) == category)
        ).first()
        if category_row is None:
            raise HTTPException(status_code=404, detail="Category not found")
        ids = _descendant_category_ids(session, category_row.id)
        statement = statement.where(col(Post.category_id).in_(ids))
        count_statement = count_statement.where(col(Post.category_id).in_(ids))
    if tag:
        tag_row = session.exec(select(Tag).where(col(Tag.slug) == tag)).first()
        if tag_row is None:
            raise HTTPException(status_code=404, detail="Tag not found")
        post_ids = select(PostTag.post_id).where(PostTag.tag_id == tag_row.id)
        statement = statement.where(col(Post.id).in_(post_ids))
        count_statement = count_statement.where(col(Post.id).in_(post_ids))
    total = int(session.exec(count_statement).one())
    posts = list(
        session.exec(
            statement.order_by(*_public_order())
            .offset((page - 1) * page_size)
            .limit(page_size)
        ).all()
    )
    return PostListResponse(
        items=crud.build_post_cards(session, posts),
        total=total,
        page=page,
        page_size=page_size,
        pages=_pages(total, page_size),
    )


def _related_posts(session: Session, post: Post, exclude_ids: set) -> list[PostCardPublic]:
    post_tag_ids = set(crud.get_post_tag_ids(session, post.id))
    candidates = list(
        session.exec(
            select(Post)
            .where(*_public_filter(), col(Post.id) != post.id)
            .order_by(col(Post.published_at).desc())
            .limit(60)
        ).all()
    )
    scored: list[tuple[int, datetime, Post]] = []
    for candidate in candidates:
        if candidate.id in exclude_ids:
            continue
        score = 0
        if post.category_id and candidate.category_id == post.category_id:
            score += 3
        if post_tag_ids:
            candidate_tags = set(crud.get_post_tag_ids(session, candidate.id))
            score += len(post_tag_ids & candidate_tags)
        scored.append(
            (score, candidate.published_at or candidate.created_at, candidate)
        )
    scored.sort(key=lambda item: (item[0], item[1]), reverse=True)
    chosen = [item[2] for item in scored[:2]]
    return crud.build_post_cards(session, chosen)


def _build_post_detail(
    session: Session,
    post: Post,
    *,
    visitor: str,
    locked: bool,
    include_navigation: bool = True,
) -> PostDetailPublic:
    content_html = None if locked else render_markdown(post.content)
    toc = (
        [
            TocItem(id=str(item["id"]), text=str(item["text"]), level=int(item["level"]))
            for item in extract_toc(content_html)
        ]
        if content_html
        else []
    )
    card = crud.build_post_cards(session, [post])[0]
    prev_post = None
    next_post = None
    related: list[PostCardPublic] = []
    if include_navigation:
        ordered = list(
            session.exec(
                select(Post)
                .where(*_public_filter())
                .order_by(col(Post.published_at).asc(), col(Post.id).asc())
            ).all()
        )
        ordered_ids = [item.id for item in ordered]
        index = ordered_ids.index(post.id) if post.id in ordered_ids else -1
        prev_post = ordered[index - 1] if index > 0 else None
        next_post = ordered[index + 1] if 0 <= index < len(ordered) - 1 else None
        exclude_ids = {post.id}
        if prev_post:
            exclude_ids.add(prev_post.id)
        if next_post:
            exclude_ids.add(next_post.id)
        related = _related_posts(session, post, exclude_ids)
    return PostDetailPublic(
        **card.model_dump(),
        content_html=content_html,
        locked=locked,
        has_password=bool(post.password_hash),
        liked=crud.is_post_liked(session, post.id, visitor),
        updated_at=post.updated_at,
        seo_title=post.seo_title,
        seo_description=post.seo_description,
        canonical_url=post.canonical_url,
        noindex=post.noindex,
        toc=toc,
        prev=PostNavItem(id=prev_post.id, title=prev_post.title, slug=prev_post.slug)
        if prev_post
        else None,
        next=PostNavItem(id=next_post.id, title=next_post.title, slug=next_post.slug)
        if next_post
        else None,
        related=related,
    )


@router.get("/posts-by-slugs")
def get_posts_by_slugs(
    session: SessionDep,
    slugs: Annotated[str, Query(max_length=2000)] = "",
) -> PostListResponse:
    requested = [item.strip() for item in slugs.split(",") if item.strip()][:50]
    if not requested:
        return PostListResponse(items=[], total=0, page=1, page_size=10, pages=1)
    posts = list(
        session.exec(
            select(Post).where(*_public_filter(), col(Post.slug).in_(requested))
        ).all()
    )
    by_slug = {post.slug: post for post in posts}
    ordered = [by_slug[slug] for slug in requested if slug in by_slug]
    cards = crud.build_post_cards(session, ordered)
    return PostListResponse(
        items=cards,
        total=len(cards),
        page=1,
        page_size=max(1, len(cards)),
        pages=1,
    )


@router.get("/redirects/resolve")
def resolve_redirect(path: str, session: SessionDep) -> RedirectResolveResponse:
    normalized = path.strip()
    if not normalized:
        return RedirectResolveResponse(found=False)
    if not normalized.startswith("/"):
        normalized = f"/{normalized}"
    rule = session.exec(
        select(RedirectRule).where(col(RedirectRule.source_path) == normalized)
    ).first()
    if rule is None:
        return RedirectResolveResponse(found=False)
    rule.hits += 1
    session.add(rule)
    session.commit()
    return RedirectResolveResponse(
        found=True,
        target_url=rule.target_url,
        status_code=rule.status_code,
    )


@router.get("/indexnow-key.txt")
def get_indexnow_key() -> Response:
    key = settings.INDEXNOW_KEY.strip()
    if not key:
        raise HTTPException(status_code=404, detail="Not found")
    return Response(content=key, media_type="text/plain; charset=utf-8")


@router.get("/random-post")
def get_random_post(session: SessionDep) -> RandomPostResponse:
    post = session.exec(
        select(Post).where(*_public_filter()).order_by(func.random()).limit(1)
    ).first()
    if post is None:
        return RandomPostResponse(post=None)
    return RandomPostResponse(
        post=PostBrief(id=post.id, title=post.title, slug=post.slug)
    )


@router.get("/preview/{post_id}")
def get_preview_post(
    post_id: uuid.UUID,
    token: str,
    session: SessionDep,
) -> PostDetailPublic:
    if not verify_preview_token(post_id, token):
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="Post not found"
        )
    post = session.get(Post, post_id)
    if post is None or post.deleted_at is not None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="Post not found"
        )
    return _build_post_detail(
        session, post, visitor="preview", locked=False, include_navigation=False
    )


@router.get("/preview/page/{page_id}")
def get_preview_page(
    page_id: uuid.UUID, token: str, session: SessionDep
) -> PagePublic:
    if not verify_preview_token(page_id, token):
        raise HTTPException(status_code=404, detail="Page not found")
    page = session.get(Page, page_id)
    if page is None:
        raise HTTPException(status_code=404, detail="Page not found")
    return PagePublic(
        id=page.id,
        title=page.title,
        slug=page.slug,
        content_html=render_markdown(page.content),
        updated_at=page.updated_at,
        seo_title=page.seo_title,
        seo_description=page.seo_description,
        canonical_url=page.canonical_url,
        noindex=page.noindex,
    )


@router.get("/preview/memo/{memo_id}")
def get_preview_memo(
    memo_id: uuid.UUID, token: str, session: SessionDep
) -> MemoPublic:
    if not verify_preview_token(memo_id, token):
        raise HTTPException(status_code=404, detail="Memo not found")
    memo = session.get(Memo, memo_id)
    if memo is None:
        raise HTTPException(status_code=404, detail="Memo not found")
    return MemoPublic(
        id=memo.id,
        content=memo.content,
        content_html=render_markdown(memo.content),
        created_at=memo.created_at,
    )


@router.get("/posts/{slug}")
def get_public_post(
    slug: str,
    request: Request,
    session: SessionDep,
    current_user: OptionalUser,
) -> PostDetailPublic:
    post = _find_published_post(session, slug)
    _ensure_can_view(post, current_user)
    is_author = current_user is not None and post.author_id == current_user.id
    locked = bool(post.password_hash) and not is_author
    return _build_post_detail(
        session, post, visitor=visitor_hash(request), locked=locked
    )


@router.post("/posts/{slug}/view")
def record_post_view(
    slug: str,
    request: Request,
    session: SessionDep,
    current_user: OptionalUser,
    payload: ViewTrackRequest | None = None,
) -> PostViewResponse:
    post = _find_published_post(session, slug)
    _ensure_can_view(post, current_user)
    if current_user is not None and post.author_id == current_user.id:
        return PostViewResponse(views=post.views, counted=False)
    if post.password_hash:
        return PostViewResponse(views=post.views, counted=False)
    referrer = None
    if payload and payload.referrer:
        raw_referrer = payload.referrer.strip()
        if raw_referrer.startswith(("http://", "https://")):
            referrer = raw_referrer[:500]
    counted, views = crud.record_post_view(
        session,
        post,
        visitor=visitor_hash(request),
        viewed_on=shanghai_today(),
        referrer=referrer,
    )
    return PostViewResponse(views=views, counted=counted)


@router.post("/posts/{slug}/unlock")
def unlock_post(
    slug: str,
    payload: UnlockRequest,
    session: SessionDep,
    current_user: OptionalUser,
) -> UnlockResponse:
    post = _find_published_post(session, slug)
    _ensure_can_view(post, current_user)
    if post.password_hash and not verify_password(payload.password, post.password_hash):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN, detail="密码错误，请重试"
        )
    return UnlockResponse(content_html=render_markdown(post.content))


@router.post("/posts/{slug}/like")
def toggle_post_like(
    slug: str,
    request: Request,
    session: SessionDep,
    current_user: OptionalUser,
) -> LikeResponse:
    post = _find_published_post(session, slug)
    _ensure_can_view(post, current_user)
    visitor = visitor_hash(request)
    existing = session.exec(
        select(PostLike).where(
            PostLike.post_id == post.id, PostLike.visitor_hash == visitor
        )
    ).first()
    if existing is not None:
        session.delete(existing)
        session.commit()
        liked = False
    else:
        session.add(PostLike(post_id=post.id, visitor_hash=visitor))
        session.commit()
        liked = True
        crud.notify_post_like(session, post=post)
    return LikeResponse(liked=liked, like_count=crud.post_like_count(session, post.id))


@router.get("/archives")
def get_archives(session: SessionDep) -> list[ArchiveYear]:
    posts = list(
        session.exec(
            select(Post)
            .where(*_public_filter())
            .order_by(col(Post.published_at).desc(), col(Post.id).desc())
        ).all()
    )
    cards = crud.build_post_cards(session, posts)
    years: dict[int, dict[int, list[PostCardPublic]]] = {}
    for post, card in zip(posts, cards, strict=True):
        published = post.published_at or post.created_at
        years.setdefault(published.year, {}).setdefault(published.month, []).append(card)
    result: list[ArchiveYear] = []
    for year in sorted(years, reverse=True):
        months = years[year]
        month_items = [
            ArchiveMonth(month=month, posts=months[month])
            for month in sorted(months, reverse=True)
        ]
        result.append(
            ArchiveYear(
                year=year,
                count=sum(len(item.posts) for item in month_items),
                months=month_items,
            )
        )
    return result


@router.get("/categories")
def list_public_categories(session: SessionDep) -> list[CategoryWithCount]:
    categories = list(
        session.exec(
            select(Category).order_by(col(Category.sort_order), col(Category.name))
        ).all()
    )
    count_rows = session.exec(
        select(col(Post.category_id), func.count())
        .where(*_public_filter(), col(Post.category_id).is_not(None))
        .group_by(col(Post.category_id))
    ).all()
    direct_counts = {category_id: int(count) for category_id, count in count_rows}
    children: dict = {}
    for category in categories:
        if category.parent_id is not None:
            children.setdefault(category.parent_id, []).append(category.id)
    recent = list(
        session.exec(
            select(Post)
            .where(*_public_filter(), col(Post.category_id).is_not(None))
            .order_by(*_public_order())
        ).all()
    )

    def aggregate(category_id) -> tuple[int, list[PostBrief]]:
        ids: set = set()
        stack = [category_id]
        while stack:
            current = stack.pop()
            if current in ids:
                continue
            ids.add(current)
            stack.extend(children.get(current, []))
        count = sum(direct_counts.get(item, 0) for item in ids)
        latest: list[PostBrief] = []
        for post in recent:
            if post.category_id in ids:
                latest.append(PostBrief(id=post.id, title=post.title, slug=post.slug))
                if len(latest) == 3:
                    break
        return count, latest

    result: list[CategoryWithCount] = []
    for category in categories:
        count, latest = aggregate(category.id)
        result.append(
            CategoryWithCount(
                id=category.id,
                name=category.name,
                slug=category.slug,
                description=category.description,
                parent_id=category.parent_id,
                sort_order=category.sort_order,
                post_count=count,
                latest_posts=latest,
            )
        )
    return result


@router.get("/categories/{slug}")
def get_public_category(
    slug: str,
    session: SessionDep,
    page: Annotated[int, Query(ge=1)] = 1,
    page_size: Annotated[int, Query(ge=1, le=50)] = 10,
) -> CategoryPostsResponse:
    category = session.exec(select(Category).where(col(Category.slug) == slug)).first()
    if category is None:
        raise HTTPException(status_code=404, detail="Category not found")
    ids = list(_descendant_category_ids(session, category.id))
    # A child category page also lists posts filed directly under its ancestor
    # categories (excluding sibling subtrees), so posts attached to a parent
    # category are still visible when browsing a subcategory.
    seen_ids = set(ids)
    ancestor_id = category.parent_id
    while ancestor_id is not None and ancestor_id not in seen_ids:
        seen_ids.add(ancestor_id)
        ids.append(ancestor_id)
        ancestor = session.get(Category, ancestor_id)
        ancestor_id = ancestor.parent_id if ancestor is not None else None
    total = int(
        session.exec(
            select(func.count())
            .select_from(Post)
            .where(*_public_filter(), col(Post.category_id).in_(ids))
        ).one()
    )
    posts = list(
        session.exec(
            select(Post)
            .where(*_public_filter(), col(Post.category_id).in_(ids))
            .order_by(*_public_order())
            .offset((page - 1) * page_size)
            .limit(page_size)
        ).all()
    )
    return CategoryPostsResponse(
        category=CategoryPublic(
            id=category.id,
            name=category.name,
            slug=category.slug,
            description=category.description,
            parent_id=category.parent_id,
            sort_order=category.sort_order,
        ),
        posts=PostListResponse(
            items=crud.build_post_cards(session, posts),
            total=total,
            page=page,
            page_size=page_size,
            pages=_pages(total, page_size),
        ),
    )


@router.get("/tags")
def list_public_tags(session: SessionDep) -> list[TagWithCount]:
    return _tag_counts(session)


@router.get("/tags/{slug}")
def get_public_tag(
    slug: str,
    session: SessionDep,
    page: Annotated[int, Query(ge=1)] = 1,
    page_size: Annotated[int, Query(ge=1, le=50)] = 10,
) -> TagPostsResponse:
    tag = session.exec(select(Tag).where(col(Tag.slug) == slug)).first()
    if tag is None:
        raise HTTPException(status_code=404, detail="Tag not found")
    post_ids = select(PostTag.post_id).where(PostTag.tag_id == tag.id)
    total = int(
        session.exec(
            select(func.count())
            .select_from(Post)
            .where(*_public_filter(), col(Post.id).in_(post_ids))
        ).one()
    )
    posts = list(
        session.exec(
            select(Post)
            .where(*_public_filter(), col(Post.id).in_(post_ids))
            .order_by(*_public_order())
            .offset((page - 1) * page_size)
            .limit(page_size)
        ).all()
    )
    return TagPostsResponse(
        tag=TagPublic(id=tag.id, name=tag.name, slug=tag.slug),
        posts=PostListResponse(
            items=crud.build_post_cards(session, posts),
            total=total,
            page=page,
            page_size=page_size,
            pages=_pages(total, page_size),
        ),
    )


@router.get("/search")
def search_posts(
    session: SessionDep,
    q: Annotated[str, Query(max_length=100)] = "",
    limit: Annotated[int | None, Query(ge=1, le=50)] = None,
    page: Annotated[int, Query(ge=1)] = 1,
    page_size: Annotated[int, Query(ge=1, le=50)] = 10,
) -> SearchResponse:
    query = q.strip()
    if limit is not None:
        page_size = limit
    if not query:
        return SearchResponse(
            query="", items=[], total=0, page=page, page_size=page_size, pages=0
        )
    escaped = query.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_")
    pattern = f"%{escaped}%"
    prefix_pattern = f"{escaped}%"
    query_lower = query.lower()
    title_match = col(Post.title).ilike(pattern, escape="\\")
    summary_match = col(Post.summary).ilike(pattern, escape="\\")
    content_match = col(Post.content).ilike(pattern, escape="\\")
    condition = or_(title_match, summary_match, content_match)
    occurrences = func.greatest(
        func.coalesce(col(Post.content), ""), ""
    )
    occurrence_count = (
        func.length(occurrences)
        - func.length(func.replace(func.lower(occurrences), query_lower, ""))
    ) / max(1, len(query))
    score = (
        case((func.lower(col(Post.title)) == query_lower, 100), else_=0)
        + case((col(Post.title).ilike(prefix_pattern, escape="\\"), 40), else_=0)
        + case((title_match, 25), else_=0)
        + case((summary_match, 10), else_=0)
        + func.least(func.floor(occurrence_count), 10)
    )
    total = int(
        session.exec(
            select(func.count()).select_from(Post).where(*_public_filter(), condition)
        ).one()
    )
    posts = list(
        session.exec(
            select(Post)
            .where(*_public_filter(), condition)
            .order_by(
                score.desc(),
                col(Post.is_pinned).desc(),
                col(Post.published_at).desc(),
                col(Post.id).desc(),
            )
            .offset((page - 1) * page_size)
            .limit(page_size)
        ).all()
    )
    cards = crud.build_post_cards(session, posts)
    items = [
        SearchResultPublic(
            **card.model_dump(),
            excerpt=make_search_snippet(post.content, query)
            if not (post.summary and query_lower in post.summary.lower())
            else post.summary,
        )
        for post, card in zip(posts, cards, strict=True)
    ]
    return SearchResponse(
        query=query,
        items=items,
        total=total,
        page=page,
        page_size=page_size,
        pages=_pages(total, page_size) if total else 0,
    )


def _album_public(
    album: Album,
    *,
    photo_count: int,
    cover_url: str | None,
    cover_thumbnail_url: str | None,
) -> AlbumPublic:
    return AlbumPublic(
        id=album.id,
        title=album.title,
        slug=album.slug,
        description=album.description,
        cover_url=cover_url,
        cover_thumbnail_url=cover_thumbnail_url,
        photo_count=photo_count,
        created_at=album.created_at,
    )


def _album_photo_count(session: Session, album_id: uuid.UUID) -> int:
    return int(
        session.exec(
            select(func.count())
            .select_from(AlbumPhoto)
            .where(col(AlbumPhoto.album_id) == album_id)
        ).one()
    )


@router.get("/albums")
def list_public_albums(session: SessionDep) -> list[AlbumPublic]:
    albums = list(
        session.exec(
            select(Album).order_by(col(Album.created_at).desc(), col(Album.id).desc())
        ).all()
    )
    counts_rows = session.exec(
        select(col(AlbumPhoto.album_id), func.count()).group_by(col(AlbumPhoto.album_id))
    ).all()
    counts = {album_id: int(count) for album_id, count in counts_rows}
    result: list[AlbumPublic] = []
    for album in albums:
        cover_url, cover_thumbnail_url = crud.album_cover_urls(session, album)
        result.append(
            _album_public(
                album,
                photo_count=counts.get(album.id, 0),
                cover_url=cover_url,
                cover_thumbnail_url=cover_thumbnail_url,
            )
        )
    return result


@router.get("/albums/{slug}")
def get_public_album(
    slug: str, session: SessionDep, include_photos: bool = True
) -> AlbumDetailPublic:
    album = session.exec(select(Album).where(col(Album.slug) == slug)).first()
    if album is None:
        raise HTTPException(status_code=404, detail="Album not found")
    photos = (
        crud.build_album_photos(session, album.id)
        if include_photos
        else []
    )
    cover_url, cover_thumbnail_url = crud.album_cover_urls(session, album)
    return AlbumDetailPublic(
        **_album_public(
            album,
            photo_count=_album_photo_count(session, album.id),
            cover_url=cover_url,
            cover_thumbnail_url=cover_thumbnail_url,
        ).model_dump(),
        updated_at=album.updated_at,
        photos=photos,
    )


@router.get("/albums/{slug}/photos")
def list_public_album_photos(
    slug: str,
    session: SessionDep,
    page: Annotated[int, Query(ge=1)] = 1,
    page_size: Annotated[int, Query(ge=1, le=100)] = 24,
) -> AlbumPhotoListResponse:
    album = session.exec(select(Album).where(col(Album.slug) == slug)).first()
    if album is None:
        raise HTTPException(status_code=404, detail="Album not found")
    total = _album_photo_count(session, album.id)
    items = crud.build_album_photos(
        session,
        album.id,
        offset=(page - 1) * page_size,
        limit=page_size,
    )
    return AlbumPhotoListResponse(
        items=items,
        total=total,
        page=page,
        page_size=page_size,
        pages=_pages(total, page_size),
    )


def _public_footprint_photos(
    session: Session, footprint_ids: list[uuid.UUID]
) -> dict[uuid.UUID, list[FootprintPhotoPublic]]:
    if not footprint_ids:
        return {}
    rows = session.exec(
        select(FootprintPhoto, Media)
        .join(Media, col(FootprintPhoto.media_id) == col(Media.id))
        .where(col(FootprintPhoto.footprint_id).in_(footprint_ids))
        .order_by(
            col(FootprintPhoto.sort_order).asc(),
            col(FootprintPhoto.created_at).asc(),
            col(FootprintPhoto.id).asc(),
        )
    ).all()
    grouped: dict[uuid.UUID, list[FootprintPhotoPublic]] = {
        footprint_id: [] for footprint_id in footprint_ids
    }
    for photo, media in rows:
        grouped.setdefault(photo.footprint_id, []).append(
            FootprintPhotoPublic(
                id=photo.id,
                url=media_url(media.storage_key) or "",
                width=media.width,
                height=media.height,
            )
        )
    return grouped


def _footprint_public(
    footprint: Footprint, photos: list[FootprintPhotoPublic]
) -> FootprintPublic:
    return FootprintPublic(
        id=footprint.id,
        journey_id=footprint.journey_id,
        title=footprint.title,
        lat=footprint.lat,
        lng=footprint.lng,
        visited_on=footprint.visited_on,
        note=footprint.note,
        sort_order=footprint.sort_order,
        photos=photos,
    )


def _journey_public(
    journey: Journey, *, point_count: int, cover_url: str | None
) -> JourneyPublic:
    return JourneyPublic(
        id=journey.id,
        title=journey.title,
        slug=journey.slug,
        description=journey.description,
        started_on=journey.started_on,
        ended_on=journey.ended_on,
        cover_url=cover_url,
        point_count=point_count,
        created_at=journey.created_at,
    )


def _journey_cover_url(session: Session, journey: Journey) -> str | None:
    if not journey.cover_media_id:
        return None
    media = session.get(Media, journey.cover_media_id)
    return media_url(media.storage_key) if media is not None else None


def _point_order_key(footprint: Footprint) -> tuple:
    return (footprint.sort_order, footprint.created_at, footprint.id)


def _journey_points_public(
    session: Session, points: list[Footprint]
) -> list[FootprintPublic]:
    ordered = sorted(points, key=_point_order_key)
    photos_map = _public_footprint_photos(session, [point.id for point in ordered])
    return [
        _footprint_public(point, photos_map.get(point.id, [])) for point in ordered
    ]


@router.get("/footprints")
def list_public_footprints(session: SessionDep) -> PublicFootprintsResponse:
    journeys = list(
        session.exec(
            select(Journey)
            .where(col(Journey.is_public).is_(True))
            .order_by(
                col(Journey.started_on).desc().nulls_last(),
                col(Journey.created_at).desc(),
                col(Journey.id).desc(),
            )
        ).all()
    )
    journey_ids = [journey.id for journey in journeys]
    if journey_ids:
        footprint_filter = or_(
            col(Footprint.journey_id).is_(None),
            col(Footprint.journey_id).in_(journey_ids),
        )
    else:
        footprint_filter = col(Footprint.journey_id).is_(None)
    footprints = list(session.exec(select(Footprint).where(footprint_filter)).all())
    points_by_journey: dict[uuid.UUID, list[Footprint]] = {
        journey.id: [] for journey in journeys
    }
    places: list[Footprint] = []
    for footprint in footprints:
        if footprint.journey_id is None:
            places.append(footprint)
        else:
            points_by_journey.setdefault(footprint.journey_id, []).append(footprint)

    photos_map = _public_footprint_photos(session, [item.id for item in footprints])
    cover_ids = {
        journey.cover_media_id for journey in journeys if journey.cover_media_id
    }
    covers = (
        {
            media.id: media
            for media in session.exec(
                select(Media).where(col(Media.id).in_(cover_ids))
            ).all()
        }
        if cover_ids
        else {}
    )

    journey_items: list[JourneyDetailPublic] = []
    for journey in journeys:
        ordered_points = [
            _footprint_public(point, photos_map.get(point.id, []))
            for point in sorted(
                points_by_journey.get(journey.id, []), key=_point_order_key
            )
        ]
        cover = covers.get(journey.cover_media_id) if journey.cover_media_id else None
        base = _journey_public(
            journey,
            point_count=len(ordered_points),
            cover_url=media_url(cover.storage_key) if cover is not None else None,
        )
        journey_items.append(
            JourneyDetailPublic(**base.model_dump(), points=ordered_points)
        )

    standalone_places = sorted(
        places,
        key=lambda item: (item.visited_on, item.created_at, item.id),
        reverse=True,
    )
    place_items = [
        _footprint_public(place, photos_map.get(place.id, []))
        for place in standalone_places
    ]
    return PublicFootprintsResponse(journeys=journey_items, places=place_items)


@router.get("/footprints/{slug}")
def get_public_journey(slug: str, session: SessionDep) -> JourneyDetailPublic:
    journey = session.exec(
        select(Journey).where(
            col(Journey.slug) == slug, col(Journey.is_public).is_(True)
        )
    ).first()
    if journey is None:
        raise HTTPException(status_code=404, detail="Journey not found")
    points = list(
        session.exec(
            select(Footprint).where(col(Footprint.journey_id) == journey.id)
        ).all()
    )
    point_items = _journey_points_public(session, points)
    base = _journey_public(
        journey,
        point_count=len(point_items),
        cover_url=_journey_cover_url(session, journey),
    )
    return JourneyDetailPublic(**base.model_dump(), points=point_items)


@router.get("/pages/{slug}")
def get_public_page(slug: str, session: SessionDep) -> PagePublic:
    page = session.exec(
        select(Page).where(col(Page.slug) == slug, col(Page.is_published).is_(True))
    ).first()
    if page is None:
        raise HTTPException(status_code=404, detail="Page not found")
    return PagePublic(
        id=page.id,
        title=page.title,
        slug=page.slug,
        content_html=render_markdown(page.content),
        updated_at=page.updated_at,
        seo_title=page.seo_title,
        seo_description=page.seo_description,
        canonical_url=page.canonical_url,
        noindex=page.noindex,
    )


@router.get("/memos")
def list_public_memos(
    session: SessionDep,
    page: Annotated[int, Query(ge=1)] = 1,
    page_size: Annotated[int, Query(ge=1, le=50)] = 20,
) -> MemoPublicListResponse:
    total = int(
        session.exec(
            select(func.count())
            .select_from(Memo)
            .where(col(Memo.is_published).is_(True))
        ).one()
    )
    memos = list(
        session.exec(
            select(Memo)
            .where(col(Memo.is_published).is_(True))
            .order_by(col(Memo.created_at).desc(), col(Memo.id).desc())
            .offset((page - 1) * page_size)
            .limit(page_size)
        ).all()
    )
    return MemoPublicListResponse(
        items=[
            MemoPublic(
                id=memo.id,
                content=memo.content,
                content_html=render_markdown(memo.content),
                created_at=memo.created_at,
            )
            for memo in memos
        ],
        total=total,
        page=page,
        page_size=page_size,
        pages=_pages(total, page_size),
    )


@router.get("/shelf")
def list_public_shelf(session: SessionDep) -> ShelfListPublicResponse:
    items = list(
        session.exec(
            select(ShelfItem).order_by(
                col(ShelfItem.finished_at).desc().nulls_last(),
                col(ShelfItem.created_at).desc(),
            )
        ).all()
    )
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
    result: list[ShelfItemPublic] = []
    for item in items:
        cover = covers.get(item.cover_media_id) if item.cover_media_id else None
        result.append(
            ShelfItemPublic(
                id=item.id,
                kind=ShelfKind(item.kind),
                title=item.title,
                creator=item.creator,
                cover_url=media_url(cover.storage_key) if cover else None,
                rating=item.rating,
                status=ShelfStatus(item.status),
                review=item.review,
                finished_at=item.finished_at,
                created_at=item.created_at,
            )
        )
    return ShelfListPublicResponse(items=result)


def _absolute_url(path: str) -> str:
    base = settings.SITE_BASE_URL.rstrip("/")
    return f"{base}{path}"


def _ensure_utc(value: datetime) -> datetime:
    return value.replace(tzinfo=UTC) if value.tzinfo is None else value.astimezone(UTC)


def _xml_cdata(value: str) -> str:
    return "<![CDATA[" + value.replace("]]>", "]]]]><![CDATA[>") + "]]>"


def _feed_url(
    path: str,
    *,
    category: str | None,
    tag: str | None,
    full: bool,
    limit: int,
) -> str:
    params: dict[str, object] = {}
    if category:
        params["category"] = category
    if tag:
        params["tag"] = tag
    if not full:
        params["full"] = "false"
    if limit != 30:
        params["limit"] = limit
    url = _absolute_url(path)
    return f"{url}?{urlencode(params)}" if params else url


def _feed_posts(
    session: SessionDep,
    *,
    category: str | None,
    tag: str | None,
    limit: int,
) -> tuple[SiteConfig, list[Post], str, dict[uuid.UUID, list[str]]]:
    site = crud.get_site_config(session).site
    statement = select(Post).where(*_public_filter())
    feed_title = site.title
    if category:
        category_row = session.exec(
            select(Category).where(col(Category.slug) == category)
        ).first()
        if category_row is None:
            raise HTTPException(status_code=404, detail="Category not found")
        ids = _descendant_category_ids(session, category_row.id)
        statement = statement.where(col(Post.category_id).in_(ids))
        feed_title = f"{site.title} · {category_row.name}"
    if tag:
        tag_row = session.exec(select(Tag).where(col(Tag.slug) == tag)).first()
        if tag_row is None:
            raise HTTPException(status_code=404, detail="Tag not found")
        statement = statement.where(
            col(Post.id).in_(select(PostTag.post_id).where(PostTag.tag_id == tag_row.id))
        )
        feed_title = f"{site.title} · #{tag_row.name}"
    posts = list(
        session.exec(
            statement.order_by(
                col(Post.published_at).desc(), col(Post.id).desc()
            ).limit(limit)
        ).all()
    )
    post_ids = [post.id for post in posts]
    tags_by_post: dict[uuid.UUID, list[str]] = {post_id: [] for post_id in post_ids}
    if post_ids:
        rows = session.exec(
            select(PostTag.post_id, Tag.name)
            .join(Tag, col(PostTag.tag_id) == col(Tag.id))
            .where(col(PostTag.post_id).in_(post_ids))
            .order_by(col(Tag.name))
        ).all()
        for post_id, name in rows:
            tags_by_post[post_id].append(name)
    return site, posts, feed_title, tags_by_post


def _feed_full_html(post: Post) -> str:
    return render_markdown(post.content)


@router.get("/og/site.png")
def get_site_og_image(session: SessionDep) -> Response:
    site = crud.get_site_config(session).site
    png = render_og_image(
        title=site.title,
        description=site.description or site.subtitle,
        site_title=site.title,
        footer=site.site_url or _absolute_url("/"),
    )
    return Response(
        content=png,
        media_type="image/png",
        headers={"Cache-Control": "public, max-age=3600"},
    )


@router.get("/og/post/{slug}.png")
def get_post_og_image(slug: str, session: SessionDep) -> Response:
    post = session.exec(
        select(Post).where(col(Post.slug) == slug, *_public_filter())
    ).first()
    if post is None:
        raise HTTPException(status_code=404, detail="Post not found")
    site = crud.get_site_config(session).site
    png = render_og_image(
        title=post.title,
        description=post.summary or make_excerpt(post.content, 90),
        site_title=site.title,
        footer=f"{site.title} · {_absolute_url(f'/post/{post.slug}')}",
    )
    return Response(
        content=png,
        media_type="image/png",
        headers={"Cache-Control": "public, max-age=3600"},
    )


@router.get("/og/page/{slug}.png")
def get_page_og_image(slug: str, session: SessionDep) -> Response:
    page = session.exec(
        select(Page).where(col(Page.slug) == slug, col(Page.is_published).is_(True))
    ).first()
    if page is None:
        raise HTTPException(status_code=404, detail="Page not found")
    site = crud.get_site_config(session).site
    png = render_og_image(
        title=page.title,
        description=make_excerpt(page.content, 90),
        site_title=site.title,
        footer=site.title,
    )
    return Response(
        content=png,
        media_type="image/png",
        headers={"Cache-Control": "public, max-age=3600"},
    )


@router.get("/feed.xml")
def get_feed(
    session: SessionDep,
    full: bool = True,
    category: str | None = None,
    tag: str | None = None,
    limit: Annotated[int, Query(ge=1, le=100)] = 30,
) -> Response:
    site, posts, feed_title, tags_by_post = _feed_posts(
        session, category=category, tag=tag, limit=limit
    )
    self_url = _feed_url(
        "/api/v1/public/feed.xml",
        category=category,
        tag=tag,
        full=full,
        limit=limit,
    )
    items: list[str] = []
    for post in posts:
        published = _ensure_utc(post.published_at or post.created_at)
        link = _absolute_url(f"/post/{post.slug}")
        description = post.summary or make_excerpt(post.content, 200)
        content_xml = (
            f"<content:encoded>{_xml_cdata(_feed_full_html(post))}</content:encoded>"
            if full
            else ""
        )
        categories = "".join(
            f"<category>{xml_escape(name)}</category>"
            for name in tags_by_post.get(post.id, [])
        )
        items.append(
            "<item>"
            f"<title>{xml_escape(post.title)}</title>"
            f"<link>{xml_escape(link)}</link>"
            f'<guid isPermaLink="true">{xml_escape(link)}</guid>'
            f"<pubDate>{format_datetime(published)}</pubDate>"
            f"<description>{xml_escape(description)}</description>"
            f"{content_xml}"
            f"{categories}"
            "</item>"
        )
    latest = _ensure_utc(
        (posts[0].published_at or posts[0].updated_at or posts[0].created_at)
        if posts
        else datetime.now(UTC)
    )
    xml = (
        '<?xml version="1.0" encoding="UTF-8"?>'
        '<rss version="2.0" '
        'xmlns:content="http://purl.org/rss/1.0/modules/content/" '
        'xmlns:atom="http://www.w3.org/2005/Atom"><channel>'
        f"<title>{xml_escape(feed_title)}</title>"
        f"<link>{xml_escape(_absolute_url('/'))}</link>"
        f'<atom:link href="{xml_escape(self_url)}" rel="self" type="application/rss+xml"/>'
        f"<description>{xml_escape(site.description or site.subtitle)}</description>"
        "<language>zh-CN</language>"
        f"<lastBuildDate>{format_datetime(latest)}</lastBuildDate>"
        + "".join(items)
        + "</channel></rss>"
    )
    return Response(
        content=xml,
        media_type="application/rss+xml; charset=utf-8",
        headers={"Cache-Control": "public, max-age=600"},
    )


@router.get("/feed/category/{category}")
def get_category_feed(
    category: str,
    session: SessionDep,
    full: bool = True,
    limit: Annotated[int, Query(ge=1, le=100)] = 30,
) -> Response:
    return get_feed(session=session, full=full, category=category, tag=None, limit=limit)


@router.get("/feed/tag/{tag}")
def get_tag_feed(
    tag: str,
    session: SessionDep,
    full: bool = True,
    limit: Annotated[int, Query(ge=1, le=100)] = 30,
) -> Response:
    return get_feed(session=session, full=full, category=None, tag=tag, limit=limit)


@router.get("/atom.xml")
def get_atom_feed(
    session: SessionDep,
    full: bool = True,
    category: str | None = None,
    tag: str | None = None,
    limit: Annotated[int, Query(ge=1, le=100)] = 30,
) -> Response:
    site, posts, feed_title, tags_by_post = _feed_posts(
        session, category=category, tag=tag, limit=limit
    )
    self_url = _feed_url(
        "/api/v1/public/atom.xml",
        category=category,
        tag=tag,
        full=full,
        limit=limit,
    )
    entries: list[str] = []
    for post in posts:
        published = _ensure_utc(post.published_at or post.created_at)
        updated = _ensure_utc(post.updated_at or published)
        link = _absolute_url(f"/post/{post.slug}")
        summary = post.summary or make_excerpt(post.content, 200)
        content_xml = (
            f'<content type="html">{xml_escape(_feed_full_html(post))}</content>'
            if full
            else ""
        )
        categories = "".join(
            f'<category term="{xml_escape(name)}"/>'
            for name in tags_by_post.get(post.id, [])
        )
        entries.append(
            "<entry>"
            f"<id>{xml_escape(link)}</id>"
            f"<title>{xml_escape(post.title)}</title>"
            f'<link href="{xml_escape(link)}" rel="alternate"/>'
            f"<published>{published.isoformat()}</published>"
            f"<updated>{updated.isoformat()}</updated>"
            f"<summary>{xml_escape(summary)}</summary>"
            f"{content_xml}"
            f"{categories}"
            "</entry>"
        )
    latest = _ensure_utc(
        (posts[0].updated_at or posts[0].published_at or posts[0].created_at)
        if posts
        else datetime.now(UTC)
    )
    xml = (
        '<?xml version="1.0" encoding="UTF-8"?>'
        '<feed xmlns="http://www.w3.org/2005/Atom">'
        f"<title>{xml_escape(feed_title)}</title>"
        f"<subtitle>{xml_escape(site.description or site.subtitle)}</subtitle>"
        f'<link href="{xml_escape(_absolute_url("/"))}" rel="alternate" type="text/html"/>'
        f'<link href="{xml_escape(self_url)}" rel="self" type="application/atom+xml"/>'
        f"<id>{xml_escape(_absolute_url('/'))}</id>"
        f"<updated>{latest.isoformat()}</updated>"
        + "".join(entries)
        + "</feed>"
    )
    return Response(
        content=xml,
        media_type="application/atom+xml; charset=utf-8",
        headers={"Cache-Control": "public, max-age=600"},
    )


@router.get("/feed.json")
def get_json_feed(
    session: SessionDep,
    full: bool = True,
    category: str | None = None,
    tag: str | None = None,
    limit: Annotated[int, Query(ge=1, le=100)] = 30,
) -> Response:
    site, posts, feed_title, tags_by_post = _feed_posts(
        session, category=category, tag=tag, limit=limit
    )
    self_url = _feed_url(
        "/api/v1/public/feed.json",
        category=category,
        tag=tag,
        full=full,
        limit=limit,
    )
    items: list[dict[str, object]] = []
    for post in posts:
        published = _ensure_utc(post.published_at or post.created_at)
        updated = _ensure_utc(post.updated_at or published)
        link = _absolute_url(f"/post/{post.slug}")
        item: dict[str, object] = {
            "id": link,
            "url": link,
            "title": post.title,
            "summary": post.summary or make_excerpt(post.content, 200),
            "date_published": published.isoformat(),
            "date_modified": updated.isoformat(),
            "tags": tags_by_post.get(post.id, []),
        }
        if full:
            item["content_html"] = _feed_full_html(post)
        items.append(item)
    payload = {
        "version": "https://jsonfeed.org/version/1.1",
        "title": feed_title,
        "home_page_url": _absolute_url("/"),
        "feed_url": self_url,
        "description": site.description or site.subtitle,
        "language": "zh-CN",
        "items": items,
    }
    return Response(
        content=json.dumps(payload, ensure_ascii=False),
        media_type="application/feed+json; charset=utf-8",
        headers={"Cache-Control": "public, max-age=600"},
    )


@router.get("/sitemap.xml")
def get_sitemap(session: SessionDep) -> Response:
    paths = [
        "/",
        "/post",
        "/archives",
        "/categories",
        "/tags",
        "/albums",
        "/footprints",
        "/memos",
        "/shelf",
        "/guestbook",
    ]
    pages = session.exec(
        select(Page).where(col(Page.is_published).is_(True))
    ).all()
    for page in pages:
        paths.append("/about" if page.slug == "about" else f"/page/{page.slug}")
    posts = session.exec(select(Post).where(*_public_filter())).all()
    paths.extend(f"/post/{post.slug}" for post in posts)
    categories = session.exec(select(Category)).all()
    paths.extend(f"/category/{category.slug}" for category in categories)
    tags = session.exec(select(Tag)).all()
    paths.extend(f"/tag/{tag.slug}" for tag in tags)
    album_rows = session.exec(select(Album)).all()
    paths.extend(f"/albums/{album.slug}" for album in album_rows)
    journey_rows = session.exec(
        select(Journey).where(col(Journey.is_public).is_(True))
    ).all()
    paths.extend(f"/footprints/{journey.slug}" for journey in journey_rows)
    entries = "".join(
        f"<url><loc>{xml_escape(_absolute_url(path))}</loc></url>" for path in paths
    )
    xml = (
        '<?xml version="1.0" encoding="UTF-8"?>'
        '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'
        f"{entries}</urlset>"
    )
    return Response(content=xml, media_type="application/xml; charset=utf-8")

