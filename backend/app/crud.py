"""Database access functions."""

import uuid
from datetime import UTC, date, datetime
from typing import Any

from pydantic import ValidationError
from sqlalchemy import func
from sqlalchemy.exc import IntegrityError
from sqlmodel import Session, col, select

from app.core.markdown import make_excerpt, reading_minutes, render_comment_markdown
from app.core.media import media_thumbnail_url as build_thumbnail_url
from app.core.media import media_url as build_media_url
from app.core.security import hash_session_token, preview_token, verify_password
from app.core.time import normalize_utc
from app.models import (
    AdminSettingsPublic,
    AISettings,
    Album,
    AlbumPhoto,
    AlbumPhotoPublic,
    AppearanceSettings,
    AuthorPublic,
    AuthSession,
    Category,
    CategoryPublic,
    Comment,
    CommentAdminRead,
    CommentLike,
    CommentPublic,
    CommentStatus,
    GuestbookAdminRead,
    GuestbookMessage,
    GuestbookMessagePublic,
    Media,
    Notification,
    NotificationSettings,
    NotificationType,
    Post,
    PostAdminDetail,
    PostAdminListItem,
    PostCardPublic,
    PostLike,
    PostStatus,
    PostTag,
    PostView,
    PostVisibility,
    SiteConfig,
    SiteConfigPublic,
    SiteSetting,
    SocialLinks,
    Tag,
    TagPublic,
    User,
    utc_now,
)


def get_user_by_username(session: Session, username: str) -> User | None:
    return session.exec(select(User).where(User.username == username)).first()


def authenticate(session: Session, *, username: str, password: str) -> User | None:
    user = get_user_by_username(session, username)
    if user is None or not verify_password(password, user.password_hash):
        return None
    return user


def create_session(
    session: Session,
    *,
    user_id: uuid.UUID,
    token: str,
    expires_at: datetime,
    user_agent: str | None = None,
    ip: str | None = None,
) -> AuthSession:
    auth_session = AuthSession(
        user_id=user_id,
        token_hash=hash_session_token(token),
        expires_at=expires_at,
        user_agent=(user_agent or None) and user_agent[:500],
        ip=(ip or None) and ip[:100],
    )
    session.add(auth_session)
    session.commit()
    session.refresh(auth_session)
    return auth_session


def get_user_by_session_token(session: Session, token: str) -> User | None:
    token_hash = hash_session_token(token)
    auth_session = session.exec(
        select(AuthSession).where(AuthSession.token_hash == token_hash)
    ).first()
    if auth_session is None:
        return None
    if auth_session.expires_at <= datetime.now(UTC):
        session.delete(auth_session)
        session.commit()
        return None
    user = session.get(User, auth_session.user_id)
    if user is None or not user.is_active:
        return None
    return user


def delete_session_by_token(session: Session, token: str) -> None:
    token_hash = hash_session_token(token)
    auth_session = session.exec(
        select(AuthSession).where(AuthSession.token_hash == token_hash)
    ).first()
    if auth_session is not None:
        session.delete(auth_session)
        session.commit()


def create_notification(
    session: Session,
    *,
    type: str,
    title: str,
    content: str,
    link: str | None = None,
    details: dict[str, Any] | None = None,
) -> Notification:
    notification = Notification(
        type=type,
        title=title,
        content=content,
        link=link,
        details=details or {},
    )
    session.add(notification)
    session.commit()
    session.refresh(notification)
    return notification


def list_notifications(
    session: Session, *, unread_only: bool = False, limit: int = 20, offset: int = 0
) -> tuple[list[Notification], int]:
    statement = select(Notification)
    count_statement = select(func.count()).select_from(Notification)
    if unread_only:
        unread = col(Notification.is_read).is_(False)
        statement = statement.where(unread)
        count_statement = count_statement.where(unread)
    items = session.exec(
        statement.order_by(
            col(Notification.created_at).desc(), col(Notification.id).desc()
        ).offset(offset).limit(limit)
    ).all()
    total = int(session.exec(count_statement).one())
    return list(items), total


def get_unread_notification_count(session: Session) -> int:
    statement = (
        select(func.count())
        .select_from(Notification)
        .where(col(Notification.is_read).is_(False))
    )
    return int(session.exec(statement).one())


def mark_notification_read(
    session: Session, notification_id: uuid.UUID
) -> Notification | None:
    notification = session.get(Notification, notification_id)
    if notification is None:
        return None
    if not notification.is_read:
        notification.is_read = True
        notification.read_at = datetime.now(UTC)
        session.add(notification)
        session.commit()
        session.refresh(notification)
    return notification


def mark_all_notifications_read(session: Session) -> int:
    notifications = session.exec(
        select(Notification).where(col(Notification.is_read).is_(False))
    ).all()
    now = datetime.now(UTC)
    for notification in notifications:
        notification.is_read = True
        notification.read_at = now
        session.add(notification)
    if notifications:
        session.commit()
    return len(notifications)


def delete_notification(session: Session, notification_id: uuid.UUID) -> bool:
    notification = session.get(Notification, notification_id)
    if notification is None:
        return False
    session.delete(notification)
    session.commit()
    return True


# ── Site settings ────────────────────────────────────────────────────────────

SETTING_MODELS: dict[str, type[Any]] = {
    "site": SiteConfig,
    "social": SocialLinks,
    "appearance": AppearanceSettings,
    "notify": NotificationSettings,
    "ai": AISettings,
}


def _load_settings(session: Session) -> dict[str, Any]:
    stored: dict[str, dict[str, Any]] = {}
    settings_rows = session.exec(
        select(SiteSetting).where(col(SiteSetting.key).in_(list(SETTING_MODELS)))
    ).all()
    for row in settings_rows:
        stored[row.key] = row.value or {}

    def parse(model: type[Any], key: str) -> Any:
        try:
            return model.model_validate(stored.get(key, {}))
        except ValidationError:
            return model()

    author = session.exec(
        select(User)
        .where(col(User.is_active).is_(True))
        .order_by(col(User.created_at))
    ).first()
    author_public = (
        AuthorPublic(
            username=author.username,
            display_name=author.display_name,
            bio=author.bio,
        )
        if author is not None
        else AuthorPublic(username="admin", display_name="admin", bio=None)
    )
    return {
        "site": parse(SiteConfig, "site"),
        "social": parse(SocialLinks, "social"),
        "appearance": parse(AppearanceSettings, "appearance"),
        "author": author_public,
        "notifications": parse(NotificationSettings, "notify"),
        "ai": parse(AISettings, "ai"),
    }


def get_site_config(session: Session) -> SiteConfigPublic:
    data = _load_settings(session)
    return SiteConfigPublic(
        site=data["site"],
        social=data["social"],
        appearance=data["appearance"],
        author=data["author"],
    )


def get_admin_site_config(session: Session) -> AdminSettingsPublic:
    data = _load_settings(session)
    return AdminSettingsPublic(
        site=data["site"],
        social=data["social"],
        appearance=data["appearance"],
        author=data["author"],
        notifications=data["notifications"],
        ai=data["ai"],
    )


def update_site_setting(
    session: Session, *, key: str, value: dict[str, Any], user_id: uuid.UUID
) -> AdminSettingsPublic:
    model = SETTING_MODELS.get(key)
    if model is None:
        raise KeyError(key)
    existing = session.get(SiteSetting, key)
    current: dict[str, Any] = dict(existing.value or {}) if existing is not None else {}
    merged = {**current, **value}
    validated = model.model_validate(merged)
    new_value = validated.model_dump()
    if existing is None:
        existing = SiteSetting(key=key, value=new_value, updated_by=user_id)
        session.add(existing)
    else:
        existing.value = new_value
        existing.updated_by = user_id
        existing.updated_at = utc_now()
        session.add(existing)
    session.commit()
    return get_admin_site_config(session)


# ── Post serialization ───────────────────────────────────────────────────────


def to_category_public(category: Category) -> CategoryPublic:
    return CategoryPublic(
        id=category.id,
        name=category.name,
        slug=category.slug,
        description=category.description,
        parent_id=category.parent_id,
        sort_order=category.sort_order,
    )


def build_post_cards(session: Session, posts: list[Post]) -> list[PostCardPublic]:
    if not posts:
        return []
    post_ids = [post.id for post in posts]
    category_ids = list({post.category_id for post in posts if post.category_id})
    media_ids = list({post.cover_media_id for post in posts if post.cover_media_id})

    categories = (
        {
            category.id: category
            for category in session.exec(
                select(Category).where(col(Category.id).in_(category_ids))
            ).all()
        }
        if category_ids
        else {}
    )
    media_map = (
        {
            media.id: media
            for media in session.exec(
                select(Media).where(col(Media.id).in_(media_ids))
            ).all()
        }
        if media_ids
        else {}
    )
    tags_by_post: dict[uuid.UUID, list[TagPublic]] = {post_id: [] for post_id in post_ids}
    tag_rows = session.exec(
        select(PostTag, Tag)
        .join(Tag, col(PostTag.tag_id) == col(Tag.id))
        .where(col(PostTag.post_id).in_(post_ids))
        .order_by(col(Tag.name))
    ).all()
    for post_tag, tag in tag_rows:
        tags_by_post[post_tag.post_id].append(
            TagPublic(id=tag.id, name=tag.name, slug=tag.slug)
        )
    like_rows = session.exec(
        select(col(PostLike.post_id), func.count())
        .where(col(PostLike.post_id).in_(post_ids))
        .group_by(col(PostLike.post_id))
    ).all()
    like_counts = {post_id: int(count) for post_id, count in like_rows}

    cards: list[PostCardPublic] = []
    for post in posts:
        category = categories.get(post.category_id) if post.category_id else None
        cover = media_map.get(post.cover_media_id) if post.cover_media_id else None
        cards.append(
            PostCardPublic(
                id=post.id,
                title=post.title,
                slug=post.slug,
                summary=post.summary or make_excerpt(post.content),
                cover_url=build_media_url(cover.storage_key) if cover else None,
                is_pinned=post.is_pinned,
                views=post.views,
                reading_minutes=reading_minutes(post.content),
                published_at=post.published_at,
                category=to_category_public(category) if category else None,
                tags=tags_by_post.get(post.id, []),
                like_count=like_counts.get(post.id, 0),
            )
        )
    return cards


def build_admin_post_item(post: Post, card: PostCardPublic) -> PostAdminListItem:
    published_at = normalize_utc(post.published_at)
    is_scheduled = bool(
        post.status == PostStatus.PUBLISHED.value
        and published_at is not None
        and published_at > utc_now()
    )
    return PostAdminListItem(
        id=card.id,
        title=card.title,
        slug=card.slug,
        status=PostStatus(post.status),
        visibility=PostVisibility(post.visibility),
        is_pinned=card.is_pinned,
        has_password=bool(post.password_hash),
        views=post.views,
        reading_minutes=card.reading_minutes,
        cover_url=card.cover_url,
        category=card.category,
        tags=card.tags,
        published_at=card.published_at,
        is_scheduled=is_scheduled,
        deleted_at=post.deleted_at,
        created_at=post.created_at,
        updated_at=post.updated_at,
    )


def build_admin_post_items(session: Session, posts: list[Post]) -> list[PostAdminListItem]:
    cards = build_post_cards(session, posts)
    return [build_admin_post_item(post, card) for post, card in zip(posts, cards, strict=True)]


def build_admin_post_detail(session: Session, post: Post) -> PostAdminDetail:
    card = build_post_cards(session, [post])[0]
    item = build_admin_post_item(post, card)
    return PostAdminDetail(
        **item.model_dump(),
        summary=post.summary,
        content=post.content,
        category_id=post.category_id,
        cover_media_id=post.cover_media_id,
        seo_title=post.seo_title,
        seo_description=post.seo_description,
        canonical_url=post.canonical_url,
        noindex=post.noindex,
        preview_token=preview_token(post.id),
    )


def record_post_view(
    session: Session,
    post: Post,
    *,
    visitor: str,
    viewed_on: date,
    referrer: str | None = None,
) -> tuple[bool, int]:
    """Count a view once per visitor/post/day; returns (counted, total_views)."""
    existing = session.exec(
        select(PostView).where(
            PostView.post_id == post.id,
            PostView.visitor_hash == visitor,
            PostView.viewed_on == viewed_on,
        )
    ).first()
    if existing is not None:
        return False, post.views
    session.add(
        PostView(
            post_id=post.id,
            visitor_hash=visitor,
            viewed_on=viewed_on,
            referrer=referrer,
        )
    )
    post.views += 1
    session.add(post)
    try:
        session.commit()
    except IntegrityError:
        session.rollback()
        session.refresh(post)
        return False, post.views
    session.refresh(post)
    return True, post.views


def get_post_tag_ids(session: Session, post_id: uuid.UUID) -> list[uuid.UUID]:
    rows = session.exec(select(PostTag).where(col(PostTag.post_id) == post_id)).all()
    return [row.tag_id for row in rows]


def post_like_count(session: Session, post_id: uuid.UUID) -> int:
    statement = (
        select(func.count())
        .select_from(PostLike)
        .where(col(PostLike.post_id) == post_id)
    )
    return int(session.exec(statement).one())


def is_post_liked(session: Session, post_id: uuid.UUID, visitor_hash: str) -> bool:
    return (
        session.exec(
            select(PostLike).where(
                PostLike.post_id == post_id,
                PostLike.visitor_hash == visitor_hash,
            )
        ).first()
        is not None
    )


def notify_post_like(
    session: Session, *, post: Post, author_name: str | None = None
) -> None:
    """Create a like notification, coalescing repeats for the same post within 24h."""
    recent = session.exec(
        select(Notification)
        .where(Notification.type == NotificationType.LIKE.value)
        .order_by(col(Notification.created_at).desc())
        .limit(20)
    ).all()
    now = utc_now()
    for notification in recent:
        details = notification.details or {}
        if details.get("post_id") == str(post.id):
            created_at = notification.created_at
            if created_at.tzinfo is None:
                created_at = created_at.replace(tzinfo=UTC)
            if (now - created_at).total_seconds() < 24 * 3600:
                return
    create_notification(
        session,
        type=NotificationType.LIKE.value,
        title="文章被点赞",
        content=f"《{post.title}》收到了新的点赞",
        link=f"/post/{post.slug}",
        details={"post_id": str(post.id), "post_slug": post.slug},
    )


# ── Comment serialization ────────────────────────────────────────────────────


def build_comment_tree(
    session: Session, comments: list[Comment], *, visitor_hash: str
) -> list[CommentPublic]:
    if not comments:
        return []
    comment_ids = [comment.id for comment in comments]
    like_rows = session.exec(
        select(col(CommentLike.comment_id), func.count())
        .where(col(CommentLike.comment_id).in_(comment_ids))
        .group_by(col(CommentLike.comment_id))
    ).all()
    like_counts = {comment_id: int(count) for comment_id, count in like_rows}
    liked_ids = set(
        session.exec(
            select(CommentLike.comment_id).where(
                col(CommentLike.comment_id).in_(comment_ids),
                CommentLike.visitor_hash == visitor_hash,
            )
        ).all()
    )
    nodes: dict[uuid.UUID, CommentPublic] = {}
    for comment in comments:
        nodes[comment.id] = CommentPublic(
            id=comment.id,
            post_id=comment.post_id,
            parent_id=comment.parent_id,
            author_name=comment.author_name,
            author_website=comment.author_website,
            content=comment.content,
            content_html=render_comment_markdown(comment.content),
            is_author=comment.is_author,
            like_count=like_counts.get(comment.id, 0),
            liked=comment.id in liked_ids,
            created_at=comment.created_at,
        )
    roots: list[CommentPublic] = []
    for comment in comments:
        node = nodes[comment.id]
        parent = nodes.get(comment.parent_id) if comment.parent_id else None
        if parent is not None:
            parent.replies.append(node)
        else:
            roots.append(node)
    roots.sort(key=lambda item: item.created_at, reverse=True)
    for root in roots:
        root.replies.sort(key=lambda item: item.created_at)
    return roots


def build_guestbook_tree(
    messages: list[GuestbookMessage],
) -> list[GuestbookMessagePublic]:
    nodes: dict[uuid.UUID, GuestbookMessagePublic] = {}
    for message in messages:
        nodes[message.id] = GuestbookMessagePublic(
            id=message.id,
            parent_id=message.parent_id,
            author_name=message.author_name,
            author_website=message.author_website,
            content=message.content,
            is_author=message.is_author,
            created_at=message.created_at,
        )
    roots: list[GuestbookMessagePublic] = []
    for message in messages:
        node = nodes[message.id]
        parent = nodes.get(message.parent_id) if message.parent_id else None
        if parent is not None:
            parent.replies.append(node)
        else:
            roots.append(node)
    roots.sort(key=lambda item: item.created_at, reverse=True)
    for root in roots:
        root.replies.sort(key=lambda item: item.created_at)
    return roots


def build_admin_guestbook(
    session: Session, messages: list[GuestbookMessage]
) -> list[GuestbookAdminRead]:
    parent_ids = list({message.parent_id for message in messages if message.parent_id})
    parents = (
        {
            parent.id: parent
            for parent in session.exec(
                select(GuestbookMessage).where(col(GuestbookMessage.id).in_(parent_ids))
            ).all()
        }
        if parent_ids
        else {}
    )
    items: list[GuestbookAdminRead] = []
    for message in messages:
        parent = parents.get(message.parent_id) if message.parent_id else None
        items.append(
            GuestbookAdminRead(
                id=message.id,
                parent_id=message.parent_id,
                parent_author_name=parent.author_name if parent else None,
                author_name=message.author_name,
                author_email=message.author_email,
                author_website=message.author_website,
                content=message.content,
                status=CommentStatus(message.status),
                is_author=message.is_author,
                created_at=message.created_at,
            )
        )
    return items


def build_admin_comments(session: Session, comments: list[Comment]) -> list[CommentAdminRead]:
    if not comments:
        return []
    post_ids = list({comment.post_id for comment in comments})
    parent_ids = list({comment.parent_id for comment in comments if comment.parent_id})
    posts = {
        post.id: post
        for post in session.exec(select(Post).where(col(Post.id).in_(post_ids))).all()
    }
    parents = {
        parent.id: parent
        for parent in session.exec(
            select(Comment).where(col(Comment.id).in_(parent_ids))
        ).all()
    } if parent_ids else {}
    comment_ids = [comment.id for comment in comments]
    like_rows = session.exec(
        select(col(CommentLike.comment_id), func.count())
        .where(col(CommentLike.comment_id).in_(comment_ids))
        .group_by(col(CommentLike.comment_id))
    ).all()
    like_counts = {comment_id: int(count) for comment_id, count in like_rows}

    items: list[CommentAdminRead] = []
    for comment in comments:
        post = posts.get(comment.post_id)
        parent = parents.get(comment.parent_id) if comment.parent_id else None
        items.append(
            CommentAdminRead(
                id=comment.id,
                post_id=comment.post_id,
                post_title=post.title if post else "",
                post_slug=post.slug if post else "",
                parent_id=comment.parent_id,
                parent_author_name=parent.author_name if parent else None,
                author_name=comment.author_name,
                author_email=comment.author_email,
                author_website=comment.author_website,
                content=comment.content,
                status=CommentStatus(comment.status),
                is_author=comment.is_author,
                like_count=like_counts.get(comment.id, 0),
                created_at=comment.created_at,
            )
        )
    return items


def _album_photo_order() -> tuple:
    return (
        col(AlbumPhoto.sort_order).asc(),
        col(AlbumPhoto.created_at).asc(),
        col(AlbumPhoto.id).asc(),
    )


def build_album_photos(
    session: Session,
    album_id: uuid.UUID,
    *,
    offset: int | None = None,
    limit: int | None = None,
) -> list[AlbumPhotoPublic]:
    statement = (
        select(AlbumPhoto, Media)
        .join(Media, col(AlbumPhoto.media_id) == col(Media.id))
        .where(col(AlbumPhoto.album_id) == album_id)
        .order_by(*_album_photo_order())
    )
    if offset is not None:
        statement = statement.offset(offset)
    if limit is not None:
        statement = statement.limit(limit)
    rows = session.exec(statement).all()
    return [
        AlbumPhotoPublic(
            id=photo.id,
            url=build_media_url(media.storage_key) or "",
            thumbnail_url=build_thumbnail_url(media.storage_key),
            width=media.width,
            height=media.height,
            caption=photo.caption,
        )
        for photo, media in rows
    ]


def album_cover_urls(session: Session, album: Album) -> tuple[str | None, str | None]:
    cover: Media | None = None
    if album.cover_media_id:
        cover = session.get(Media, album.cover_media_id)
    if cover is None:
        cover = session.exec(
            select(Media)
            .join(AlbumPhoto, col(AlbumPhoto.media_id) == col(Media.id))
            .where(col(AlbumPhoto.album_id) == album.id)
            .order_by(*_album_photo_order())
            .limit(1)
        ).first()
    if cover is None:
        return None, None
    return build_media_url(cover.storage_key), build_thumbnail_url(cover.storage_key)
