"""SQLModel table models and API schemas."""

from __future__ import annotations

import uuid
from datetime import UTC, date, datetime
from enum import StrEnum
from typing import Any, Literal

from sqlalchemy import BigInteger, CheckConstraint, DateTime, Index, Text, UniqueConstraint
from sqlalchemy.dialects.postgresql import CHAR, JSONB
from sqlmodel import Field, SQLModel


def utc_now() -> datetime:
    return datetime.now(UTC)


class PostStatus(StrEnum):
    DRAFT = "draft"
    PUBLISHED = "published"


class PostVisibility(StrEnum):
    PUBLIC = "public"
    UNLISTED = "unlisted"
    PRIVATE = "private"


class NotificationType(StrEnum):
    LOGIN = "login"
    COMMENT = "comment"
    REPLY = "reply"
    LIKE = "like"
    SYSTEM = "system"


class CommentStatus(StrEnum):
    PENDING = "pending"
    APPROVED = "approved"
    REJECTED = "rejected"


class ShelfKind(StrEnum):
    BOOK = "book"
    MOVIE = "movie"
    SERIES = "series"


class ShelfStatus(StrEnum):
    WISHLIST = "wishlist"
    DOING = "doing"
    DONE = "done"


class LoginRequest(SQLModel):
    username: str = Field(min_length=4, max_length=50)
    password: str = Field(min_length=4, max_length=20)
    remember: bool = False


class UserPublic(SQLModel):
    id: uuid.UUID
    username: str
    email: str | None
    display_name: str
    bio: str | None


class NotificationPublic(SQLModel):
    id: uuid.UUID
    type: str
    title: str
    content: str
    link: str | None
    details: dict[str, Any]
    is_read: bool
    read_at: datetime | None
    created_at: datetime


class NotificationListResponse(SQLModel):
    items: list[NotificationPublic]
    total: int
    unread_count: int


class UnreadCountResponse(SQLModel):
    count: int


class ReadAllResponse(SQLModel):
    updated: int


# ── Site configuration ───────────────────────────────────────────────────────


class SiteConfig(SQLModel):
    title: str = "blog_wwyy"
    subtitle: str = "记录思考与生活"
    description: str = ""
    keywords: str = ""
    footer_text: str = ""
    avatar_url: str | None = None
    featured_post_slug: str | None = None
    hero_image_url: str | None = None
    site_url: str | None = None
    site_started_at: str | None = None
    icp_number: str | None = None
    comments_enabled: bool = True
    analytics_script: str | None = None


class SocialLinks(SQLModel):
    github_url: str | None = None
    weibo_url: str | None = None
    email: str | None = None
    x_url: str | None = None
    bilibili_url: str | None = None


class AppearanceSettings(SQLModel):
    theme: str = "flavor"


class NotificationSettings(SQLModel):
    webhook_enabled: bool = False
    webhook_url: str | None = None
    email_enabled: bool = False
    email_to: str | None = None


class AuthorPublic(SQLModel):
    username: str
    display_name: str
    bio: str | None = None


class SiteConfigPublic(SQLModel):
    site: SiteConfig
    social: SocialLinks
    appearance: AppearanceSettings
    author: AuthorPublic


class AdminSettingsPublic(SiteConfigPublic):
    notifications: NotificationSettings


class SettingsKeyUpdate(SQLModel):
    value: dict[str, Any]


# ── Public content schemas ───────────────────────────────────────────────────


class TagPublic(SQLModel):
    id: uuid.UUID
    name: str
    slug: str


class TagWithCount(TagPublic):
    post_count: int = 0


class CategoryPublic(SQLModel):
    id: uuid.UUID
    name: str
    slug: str
    description: str | None = None
    parent_id: uuid.UUID | None = None
    sort_order: int = 0


class PostBrief(SQLModel):
    id: uuid.UUID
    title: str
    slug: str


class AlbumPhotoPublic(SQLModel):
    id: uuid.UUID
    url: str
    thumbnail_url: str | None = None
    width: int | None = None
    height: int | None = None
    caption: str | None = None


class AlbumPhotoListResponse(SQLModel):
    items: list[AlbumPhotoPublic]
    total: int
    page: int
    page_size: int
    pages: int


class AlbumPublic(SQLModel):
    id: uuid.UUID
    title: str
    slug: str
    description: str | None = None
    cover_url: str | None = None
    cover_thumbnail_url: str | None = None
    photo_count: int = 0
    created_at: datetime


class AlbumDetailPublic(AlbumPublic):
    updated_at: datetime
    photos: list[AlbumPhotoPublic] = []


class FootprintPhotoPublic(SQLModel):
    id: uuid.UUID
    url: str
    width: int | None = None
    height: int | None = None


class FootprintPublic(SQLModel):
    id: uuid.UUID
    journey_id: uuid.UUID | None = None
    title: str
    lat: float
    lng: float
    visited_on: date
    note: str | None = None
    sort_order: int = 0
    photos: list[FootprintPhotoPublic] = []


class JourneyPublic(SQLModel):
    id: uuid.UUID
    title: str
    slug: str
    description: str | None = None
    started_on: date | None = None
    ended_on: date | None = None
    cover_url: str | None = None
    point_count: int = 0
    created_at: datetime


class JourneyDetailPublic(JourneyPublic):
    points: list[FootprintPublic] = []


class PublicFootprintsResponse(SQLModel):
    journeys: list[JourneyDetailPublic] = []
    places: list[FootprintPublic] = []


class CategoryWithCount(CategoryPublic):
    post_count: int = 0
    latest_posts: list[PostBrief] = []


class TocItem(SQLModel):
    id: str
    text: str
    level: int


class PostCardPublic(SQLModel):
    id: uuid.UUID
    title: str
    slug: str
    summary: str | None = None
    cover_url: str | None = None
    is_pinned: bool = False
    views: int = 0
    reading_minutes: int = 1
    published_at: datetime | None = None
    category: CategoryPublic | None = None
    tags: list[TagPublic] = []
    like_count: int = 0


class PostNavItem(SQLModel):
    id: uuid.UUID
    title: str
    slug: str


class PostDetailPublic(PostCardPublic):
    content_html: str | None = None
    locked: bool = False
    has_password: bool = False
    liked: bool = False
    updated_at: datetime | None = None
    toc: list[TocItem] = []
    prev: PostNavItem | None = None
    next: PostNavItem | None = None
    related: list[PostCardPublic] = []


class RandomPostResponse(SQLModel):
    post: PostBrief | None = None


class PostViewResponse(SQLModel):
    views: int
    counted: bool = False


class UnlockRequest(SQLModel):
    password: str


class UnlockResponse(SQLModel):
    content_html: str


class LikeResponse(SQLModel):
    liked: bool
    like_count: int


class LatestCommentPublic(SQLModel):
    id: uuid.UUID
    post_title: str
    post_slug: str
    author_name: str
    content: str
    created_at: datetime


class HomeResponse(SQLModel):
    site: SiteConfigPublic
    hero: PostCardPublic | None = None
    popular: list[PostCardPublic] = []
    latest: list[PostCardPublic] = []
    latest_total: int = 0
    tags: list[TagWithCount] = []
    latest_comments: list[LatestCommentPublic] = []
    post_count: int = 0
    category_count: int = 0
    comment_count: int = 0
    tag_count: int = 0


class PostListResponse(SQLModel):
    items: list[PostCardPublic]
    total: int
    page: int
    page_size: int
    pages: int


class ArchiveMonth(SQLModel):
    month: int
    posts: list[PostCardPublic]


class ArchiveYear(SQLModel):
    year: int
    count: int
    months: list[ArchiveMonth]


class CategoryPostsResponse(SQLModel):
    category: CategoryPublic
    posts: PostListResponse


class TagPostsResponse(SQLModel):
    tag: TagPublic
    posts: PostListResponse


class SearchResponse(SQLModel):
    query: str
    items: list[PostCardPublic]
    total: int


class PagePublic(SQLModel):
    id: uuid.UUID
    title: str
    slug: str
    content_html: str
    updated_at: datetime


class MemoPublic(SQLModel):
    id: uuid.UUID
    content: str
    content_html: str
    created_at: datetime


class MemoPublicListResponse(SQLModel):
    items: list[MemoPublic]
    total: int
    page: int
    page_size: int
    pages: int


class ShelfItemPublic(SQLModel):
    id: uuid.UUID
    kind: ShelfKind
    title: str
    creator: str | None = None
    cover_url: str | None = None
    rating: int | None = None
    status: ShelfStatus
    review: str | None = None
    finished_at: date | None = None
    created_at: datetime


class ShelfListPublicResponse(SQLModel):
    items: list[ShelfItemPublic]


class FriendLinkPublic(SQLModel):
    id: uuid.UUID
    name: str
    url: str
    description: str | None = None
    avatar_url: str | None = None
    sort_order: int = 0


class FriendLinkPublicListResponse(SQLModel):
    items: list[FriendLinkPublic]


class CommentPublic(SQLModel):
    id: uuid.UUID
    post_id: uuid.UUID
    parent_id: uuid.UUID | None = None
    author_name: str
    author_website: str | None = None
    content: str
    is_author: bool = False
    like_count: int = 0
    liked: bool = False
    created_at: datetime
    replies: list[CommentPublic] = []


CommentPublic.model_rebuild()


class CommentListResponse(SQLModel):
    items: list[CommentPublic]
    total: int


class CommentCreate(SQLModel):
    author_name: str = Field(min_length=1, max_length=50)
    author_email: str = Field(min_length=3, max_length=255)
    author_website: str | None = Field(default=None, max_length=500)
    content: str = Field(min_length=1, max_length=2000)
    parent_id: uuid.UUID | None = None
    honeypot: str = ""


class CommentSubmitResponse(SQLModel):
    status: str
    message: str


# ── Admin schemas ────────────────────────────────────────────────────────────


class ProfileUpdate(SQLModel):
    display_name: str = Field(min_length=1, max_length=100)
    bio: str | None = Field(default=None, max_length=2000)
    email: str | None = Field(default=None, max_length=255)


class ChangePasswordRequest(SQLModel):
    current_password: str = Field(min_length=1, max_length=100)
    new_password: str = Field(min_length=4, max_length=20)


class CategoryCreate(SQLModel):
    name: str = Field(min_length=1, max_length=50)
    slug: str | None = Field(default=None, max_length=50)
    description: str | None = None
    parent_id: uuid.UUID | None = None
    sort_order: int = 0


class CategoryUpdate(SQLModel):
    name: str | None = Field(default=None, min_length=1, max_length=50)
    slug: str | None = Field(default=None, max_length=50)
    description: str | None = None
    parent_id: uuid.UUID | None = None
    sort_order: int | None = None


class CategoryAdminRead(CategoryPublic):
    post_count: int = 0
    created_at: datetime


class CategoryListResponse(SQLModel):
    items: list[CategoryAdminRead]


class TagCreate(SQLModel):
    name: str = Field(min_length=1, max_length=50)
    slug: str | None = Field(default=None, max_length=50)


class TagUpdate(SQLModel):
    name: str | None = Field(default=None, min_length=1, max_length=50)
    slug: str | None = Field(default=None, max_length=50)


class TagAdminRead(TagPublic):
    post_count: int = 0
    created_at: datetime


class TagListResponse(SQLModel):
    items: list[TagAdminRead]


class PostCreate(SQLModel):
    title: str = Field(min_length=1, max_length=200)
    slug: str | None = Field(default=None, max_length=200)
    summary: str | None = None
    content: str = ""
    status: PostStatus = PostStatus.DRAFT
    visibility: PostVisibility = PostVisibility.PUBLIC
    is_pinned: bool = False
    category_id: uuid.UUID | None = None
    tag_ids: list[uuid.UUID] = []
    cover_media_id: uuid.UUID | None = None
    published_at: datetime | None = None
    password: str | None = None


class PostUpdate(SQLModel):
    title: str | None = Field(default=None, min_length=1, max_length=200)
    slug: str | None = Field(default=None, max_length=200)
    summary: str | None = None
    content: str | None = None
    status: PostStatus | None = None
    visibility: PostVisibility | None = None
    is_pinned: bool | None = None
    category_id: uuid.UUID | None = None
    tag_ids: list[uuid.UUID] | None = None
    cover_media_id: uuid.UUID | None = None
    published_at: datetime | None = None
    password: str | None = None


class PostBatchRequest(SQLModel):
    ids: list[uuid.UUID] = Field(min_length=1, max_length=100)
    action: Literal["publish", "draft", "delete"]


class PostBatchResponse(SQLModel):
    updated: int = 0


class PostRevisionPublic(SQLModel):
    id: uuid.UUID
    post_id: uuid.UUID
    title: str
    summary: str | None = None
    content: str
    created_at: datetime


class PostRevisionListResponse(SQLModel):
    items: list[PostRevisionPublic] = []
    total: int = 0


class AlbumCreate(SQLModel):
    title: str = Field(min_length=1, max_length=100)
    slug: str | None = Field(default=None, max_length=100)
    description: str | None = None
    cover_media_id: uuid.UUID | None = None


class AlbumUpdate(SQLModel):
    title: str | None = Field(default=None, min_length=1, max_length=100)
    slug: str | None = Field(default=None, max_length=100)
    description: str | None = None
    cover_media_id: uuid.UUID | None = None


class AlbumPhotoAdminRead(AlbumPhotoPublic):
    album_id: uuid.UUID
    media_id: uuid.UUID
    original_name: str
    sort_order: int = 0
    created_at: datetime


class AlbumAdminRead(AlbumPublic):
    cover_media_id: uuid.UUID | None = None
    updated_at: datetime


class AlbumAdminDetail(AlbumAdminRead):
    photos: list[AlbumPhotoAdminRead] = []


class AlbumListResponse(SQLModel):
    items: list[AlbumAdminRead]


class AlbumPhotosAdd(SQLModel):
    media_ids: list[uuid.UUID] = Field(min_length=1, max_length=100)


class AlbumPhotoUpdate(SQLModel):
    caption: str | None = Field(default=None, max_length=200)


class AlbumPhotoOrder(SQLModel):
    photo_ids: list[uuid.UUID] = Field(max_length=500)


class JourneyCreate(SQLModel):
    title: str = Field(min_length=1, max_length=100)
    slug: str | None = Field(default=None, max_length=100)
    description: str | None = Field(default=None, max_length=2000)
    started_on: date | None = None
    ended_on: date | None = None
    cover_media_id: uuid.UUID | None = None
    is_public: bool = True


class JourneyUpdate(SQLModel):
    title: str | None = Field(default=None, min_length=1, max_length=100)
    slug: str | None = Field(default=None, max_length=100)
    description: str | None = Field(default=None, max_length=2000)
    started_on: date | None = None
    ended_on: date | None = None
    cover_media_id: uuid.UUID | None = None
    is_public: bool | None = None


class JourneyAdminRead(JourneyPublic):
    cover_media_id: uuid.UUID | None = None
    is_public: bool = True
    updated_at: datetime


class JourneyAdminDetail(JourneyAdminRead):
    points: list[FootprintAdminRead] = []


class JourneyListResponse(SQLModel):
    items: list[JourneyAdminRead]


class FootprintPhotoAdminRead(FootprintPhotoPublic):
    footprint_id: uuid.UUID
    media_id: uuid.UUID
    original_name: str
    sort_order: int = 0
    created_at: datetime


class FootprintAdminRead(SQLModel):
    id: uuid.UUID
    journey_id: uuid.UUID | None = None
    title: str
    lat: float
    lng: float
    visited_on: date
    note: str | None = None
    sort_order: int = 0
    photos: list[FootprintPhotoAdminRead] = []
    created_at: datetime
    updated_at: datetime


class FootprintListResponse(SQLModel):
    items: list[FootprintAdminRead] = []


class FootprintCreate(SQLModel):
    journey_id: uuid.UUID | None = None
    title: str = Field(min_length=1, max_length=100)
    lat: float = Field(ge=-90, le=90)
    lng: float = Field(ge=-180, le=180)
    visited_on: date
    note: str | None = Field(default=None, max_length=2000)
    media_ids: list[uuid.UUID] = Field(default_factory=list, max_length=50)


class FootprintUpdate(SQLModel):
    title: str | None = Field(default=None, min_length=1, max_length=100)
    lat: float | None = Field(default=None, ge=-90, le=90)
    lng: float | None = Field(default=None, ge=-180, le=180)
    visited_on: date | None = None
    note: str | None = Field(default=None, max_length=2000)
    media_ids: list[uuid.UUID] | None = Field(default=None, max_length=50)


class FootprintOrder(SQLModel):
    footprint_ids: list[uuid.UUID] = Field(max_length=1000)


JourneyAdminDetail.model_rebuild()


class PostAdminListItem(SQLModel):
    id: uuid.UUID
    title: str
    slug: str
    status: PostStatus
    visibility: PostVisibility
    is_pinned: bool
    has_password: bool
    views: int
    reading_minutes: int
    cover_url: str | None = None
    category: CategoryPublic | None = None
    tags: list[TagPublic] = []
    published_at: datetime | None = None
    is_scheduled: bool = False
    created_at: datetime
    updated_at: datetime


class PostAdminDetail(PostAdminListItem):
    summary: str | None = None
    content: str
    category_id: uuid.UUID | None = None
    cover_media_id: uuid.UUID | None = None
    preview_token: str | None = None


class PostAdminListResponse(SQLModel):
    items: list[PostAdminListItem]
    total: int
    page: int
    page_size: int
    pages: int


class PostPreviewRequest(SQLModel):
    content: str


class PostPreviewResponse(SQLModel):
    html: str


class MediaPublic(SQLModel):
    id: uuid.UUID
    url: str
    thumbnail_url: str = ""
    original_name: str
    mime_type: str
    size_bytes: int
    width: int | None = None
    height: int | None = None
    is_used: bool = True
    created_at: datetime


class MediaListResponse(SQLModel):
    items: list[MediaPublic]
    total: int
    page: int
    page_size: int
    pages: int


class PageCreate(SQLModel):
    title: str = Field(min_length=1, max_length=200)
    slug: str | None = Field(default=None, max_length=200)
    content: str = ""
    is_published: bool = True


class PageUpdate(SQLModel):
    title: str | None = Field(default=None, min_length=1, max_length=200)
    slug: str | None = Field(default=None, max_length=200)
    content: str | None = None
    is_published: bool | None = None


class PageAdminRead(SQLModel):
    id: uuid.UUID
    title: str
    slug: str
    content: str
    is_published: bool
    created_at: datetime
    updated_at: datetime


class PageListResponse(SQLModel):
    items: list[PageAdminRead]
    total: int
    page: int
    page_size: int
    pages: int


class MemoCreate(SQLModel):
    content: str = Field(min_length=1, max_length=5000)


class MemoUpdate(SQLModel):
    content: str | None = Field(default=None, min_length=1, max_length=5000)


class MemoAdminRead(SQLModel):
    id: uuid.UUID
    content: str
    created_at: datetime
    updated_at: datetime


class MemoListResponse(SQLModel):
    items: list[MemoAdminRead]
    total: int
    page: int
    page_size: int
    pages: int


class ShelfItemCreate(SQLModel):
    kind: ShelfKind
    title: str = Field(min_length=1, max_length=200)
    creator: str | None = Field(default=None, max_length=200)
    cover_media_id: uuid.UUID | None = None
    rating: int | None = Field(default=None, ge=1, le=10)
    status: ShelfStatus = ShelfStatus.DONE
    review: str | None = None
    finished_at: date | None = None


class ShelfItemUpdate(SQLModel):
    kind: ShelfKind | None = None
    title: str | None = Field(default=None, min_length=1, max_length=200)
    creator: str | None = Field(default=None, max_length=200)
    cover_media_id: uuid.UUID | None = None
    rating: int | None = Field(default=None, ge=1, le=10)
    status: ShelfStatus | None = None
    review: str | None = None
    finished_at: date | None = None


class ShelfItemAdminRead(ShelfItemPublic):
    cover_media_id: uuid.UUID | None = None


class ShelfListAdminResponse(SQLModel):
    items: list[ShelfItemAdminRead]
    total: int
    page: int
    page_size: int
    pages: int


class FriendLinkCreate(SQLModel):
    name: str = Field(min_length=1, max_length=100)
    url: str = Field(min_length=1, max_length=500)
    description: str | None = Field(default=None, max_length=500)
    avatar_url: str | None = Field(default=None, max_length=500)
    sort_order: int = 0
    is_active: bool = True


class FriendLinkUpdate(SQLModel):
    name: str | None = Field(default=None, min_length=1, max_length=100)
    url: str | None = Field(default=None, min_length=1, max_length=500)
    description: str | None = Field(default=None, max_length=500)
    avatar_url: str | None = Field(default=None, max_length=500)
    sort_order: int | None = None
    is_active: bool | None = None


class FriendLinkAdminRead(FriendLinkPublic):
    is_active: bool = True
    created_at: datetime


class FriendLinkListResponse(SQLModel):
    items: list[FriendLinkAdminRead]
    total: int


class CommentAdminRead(SQLModel):
    id: uuid.UUID
    post_id: uuid.UUID
    post_title: str
    post_slug: str
    parent_id: uuid.UUID | None = None
    parent_author_name: str | None = None
    author_name: str
    author_email: str | None = None
    author_website: str | None = None
    content: str
    status: CommentStatus
    is_author: bool = False
    like_count: int = 0
    created_at: datetime


class CommentAdminListResponse(SQLModel):
    items: list[CommentAdminRead]
    total: int
    pending_count: int
    approved_count: int


class CommentModerateRequest(SQLModel):
    status: CommentStatus


class CommentReplyRequest(SQLModel):
    content: str = Field(min_length=1, max_length=2000)


class CommentBatchRequest(SQLModel):
    ids: list[uuid.UUID] = Field(min_length=1, max_length=100)
    action: Literal["approve", "reject", "delete"]


class CommentBatchResponse(SQLModel):
    updated: int = 0


class GuestbookMessagePublic(SQLModel):
    id: uuid.UUID
    parent_id: uuid.UUID | None = None
    author_name: str
    author_website: str | None = None
    content: str
    is_author: bool = False
    created_at: datetime
    replies: list[GuestbookMessagePublic] = []


GuestbookMessagePublic.model_rebuild()


class GuestbookListResponse(SQLModel):
    items: list[GuestbookMessagePublic]
    total: int


class GuestbookCreate(SQLModel):
    author_name: str = Field(min_length=1, max_length=50)
    author_email: str = Field(min_length=3, max_length=255)
    author_website: str | None = Field(default=None, max_length=500)
    content: str = Field(min_length=1, max_length=2000)
    parent_id: uuid.UUID | None = None
    honeypot: str = ""


class GuestbookSubmitResponse(SQLModel):
    status: str
    message: str


class GuestbookAdminRead(SQLModel):
    id: uuid.UUID
    parent_id: uuid.UUID | None = None
    parent_author_name: str | None = None
    author_name: str
    author_email: str | None = None
    author_website: str | None = None
    content: str
    status: CommentStatus
    is_author: bool = False
    created_at: datetime


class GuestbookAdminListResponse(SQLModel):
    items: list[GuestbookAdminRead]
    total: int
    pending_count: int
    approved_count: int


class DailyViewStat(SQLModel):
    day: date
    views: int = 0
    visitors: int = 0


class OverviewResponse(SQLModel):
    posts_total: int = 0
    posts_published: int = 0
    posts_draft: int = 0
    categories: int = 0
    tags: int = 0
    media: int = 0
    comments_pending: int = 0
    comments_approved: int = 0
    pages: int = 0
    memos: int = 0
    shelf_items: int = 0
    friend_links: int = 0
    total_views: int = 0
    views_today: int = 0
    visitors_today: int = 0
    views_7d: int = 0
    visitors_7d: int = 0
    daily_views: list[DailyViewStat] = []
    unread_notifications: int = 0
    recent_posts: list[PostAdminListItem] = []


class User(SQLModel, table=True):
    __tablename__ = "users"

    id: uuid.UUID = Field(default_factory=uuid.uuid7, primary_key=True)
    username: str = Field(max_length=50, unique=True)
    email: str | None = Field(default=None, max_length=255, unique=True)
    password_hash: str = Field(max_length=255)
    display_name: str = Field(max_length=100)
    bio: str | None = Field(default=None, sa_type=Text)
    is_active: bool = Field(default=True)
    created_at: datetime = Field(default_factory=utc_now, sa_type=DateTime(timezone=True))
    updated_at: datetime = Field(
        default_factory=utc_now,
        sa_type=DateTime(timezone=True),
        sa_column_kwargs={"onupdate": utc_now},
    )


class AuthSession(SQLModel, table=True):
    __tablename__ = "sessions"

    id: uuid.UUID = Field(default_factory=uuid.uuid7, primary_key=True)
    user_id: uuid.UUID = Field(foreign_key="users.id", ondelete="CASCADE", index=True)
    token_hash: str = Field(sa_type=CHAR(64), unique=True)
    expires_at: datetime = Field(sa_type=DateTime(timezone=True), index=True)
    created_at: datetime = Field(default_factory=utc_now, sa_type=DateTime(timezone=True))


class Category(SQLModel, table=True):
    __tablename__ = "categories"
    __table_args__ = (
        CheckConstraint("parent_id <> id", name="ck_categories_parent_not_self"),
    )

    id: uuid.UUID = Field(default_factory=uuid.uuid7, primary_key=True)
    parent_id: uuid.UUID | None = Field(
        default=None, foreign_key="categories.id", ondelete="SET NULL", index=True
    )
    name: str = Field(max_length=50, unique=True)
    slug: str = Field(max_length=50, unique=True)
    description: str | None = Field(default=None, sa_type=Text)
    sort_order: int = Field(default=0)
    created_at: datetime = Field(default_factory=utc_now, sa_type=DateTime(timezone=True))


class Tag(SQLModel, table=True):
    __tablename__ = "tags"

    id: uuid.UUID = Field(default_factory=uuid.uuid7, primary_key=True)
    name: str = Field(max_length=50, unique=True)
    slug: str = Field(max_length=50, unique=True)
    created_at: datetime = Field(default_factory=utc_now, sa_type=DateTime(timezone=True))


class Media(SQLModel, table=True):
    __tablename__ = "media"

    id: uuid.UUID = Field(default_factory=uuid.uuid7, primary_key=True)
    uploader_id: uuid.UUID = Field(foreign_key="users.id", ondelete="RESTRICT", index=True)
    original_name: str = Field(max_length=255)
    storage_key: str = Field(max_length=500, unique=True)
    mime_type: str = Field(max_length=100)
    size_bytes: int = Field(sa_type=BigInteger)
    width: int | None = Field(default=None)
    height: int | None = Field(default=None)
    created_at: datetime = Field(default_factory=utc_now, sa_type=DateTime(timezone=True))


class Album(SQLModel, table=True):
    __tablename__ = "albums"

    id: uuid.UUID = Field(default_factory=uuid.uuid7, primary_key=True)
    title: str = Field(max_length=100, unique=True)
    slug: str = Field(max_length=100, unique=True)
    description: str | None = Field(default=None, sa_type=Text)
    cover_media_id: uuid.UUID | None = Field(
        default=None, foreign_key="media.id", ondelete="SET NULL", index=True
    )
    created_at: datetime = Field(default_factory=utc_now, sa_type=DateTime(timezone=True))
    updated_at: datetime = Field(
        default_factory=utc_now,
        sa_type=DateTime(timezone=True),
        sa_column_kwargs={"onupdate": utc_now},
    )


class AlbumPhoto(SQLModel, table=True):
    __tablename__ = "album_photos"
    __table_args__ = (
        UniqueConstraint("album_id", "media_id", name="uq_album_photos_album_media"),
    )

    id: uuid.UUID = Field(default_factory=uuid.uuid7, primary_key=True)
    album_id: uuid.UUID = Field(
        foreign_key="albums.id", ondelete="CASCADE", index=True
    )
    media_id: uuid.UUID = Field(foreign_key="media.id", ondelete="CASCADE", index=True)
    caption: str | None = Field(default=None, max_length=200)
    sort_order: int = Field(default=0)
    created_at: datetime = Field(default_factory=utc_now, sa_type=DateTime(timezone=True))


class Journey(SQLModel, table=True):
    __tablename__ = "journeys"

    id: uuid.UUID = Field(default_factory=uuid.uuid7, primary_key=True)
    title: str = Field(max_length=100)
    slug: str = Field(max_length=100, unique=True)
    description: str | None = Field(default=None, sa_type=Text)
    started_on: date | None = Field(default=None)
    ended_on: date | None = Field(default=None)
    cover_media_id: uuid.UUID | None = Field(
        default=None, foreign_key="media.id", ondelete="SET NULL", index=True
    )
    is_public: bool = Field(default=True, index=True)
    created_at: datetime = Field(default_factory=utc_now, sa_type=DateTime(timezone=True))
    updated_at: datetime = Field(
        default_factory=utc_now,
        sa_type=DateTime(timezone=True),
        sa_column_kwargs={"onupdate": utc_now},
    )


class Footprint(SQLModel, table=True):
    __tablename__ = "footprints"
    __table_args__ = (
        Index("ix_footprints_journey_order", "journey_id", "sort_order"),
    )

    id: uuid.UUID = Field(default_factory=uuid.uuid7, primary_key=True)
    journey_id: uuid.UUID | None = Field(
        default=None, foreign_key="journeys.id", ondelete="CASCADE", index=True
    )
    title: str = Field(max_length=100)
    lat: float
    lng: float
    visited_on: date
    note: str | None = Field(default=None, sa_type=Text)
    sort_order: int = Field(default=0)
    created_at: datetime = Field(default_factory=utc_now, sa_type=DateTime(timezone=True))
    updated_at: datetime = Field(
        default_factory=utc_now,
        sa_type=DateTime(timezone=True),
        sa_column_kwargs={"onupdate": utc_now},
    )


class FootprintPhoto(SQLModel, table=True):
    __tablename__ = "footprint_photos"
    __table_args__ = (
        UniqueConstraint(
            "footprint_id", "media_id", name="uq_footprint_photos_footprint_media"
        ),
    )

    id: uuid.UUID = Field(default_factory=uuid.uuid7, primary_key=True)
    footprint_id: uuid.UUID = Field(
        foreign_key="footprints.id", ondelete="CASCADE", index=True
    )
    media_id: uuid.UUID = Field(foreign_key="media.id", ondelete="CASCADE", index=True)
    sort_order: int = Field(default=0)
    created_at: datetime = Field(default_factory=utc_now, sa_type=DateTime(timezone=True))


class Post(SQLModel, table=True):
    __tablename__ = "posts"
    __table_args__ = (
        CheckConstraint("status IN ('draft', 'published')", name="ck_posts_status"),
        CheckConstraint(
            "visibility IN ('public', 'unlisted', 'private')",
            name="ck_posts_visibility",
        ),
        Index("ix_posts_public_listing", "status", "visibility", "published_at"),
    )

    id: uuid.UUID = Field(default_factory=uuid.uuid7, primary_key=True)
    author_id: uuid.UUID = Field(foreign_key="users.id", ondelete="RESTRICT", index=True)
    category_id: uuid.UUID | None = Field(
        default=None, foreign_key="categories.id", ondelete="SET NULL", index=True
    )
    cover_media_id: uuid.UUID | None = Field(
        default=None, foreign_key="media.id", ondelete="SET NULL", index=True
    )
    title: str = Field(max_length=200)
    slug: str = Field(max_length=200, unique=True)
    summary: str | None = Field(default=None, sa_type=Text)
    content: str = Field(sa_type=Text)
    password_hash: str | None = Field(default=None, max_length=255)
    status: str = Field(default=PostStatus.DRAFT.value, max_length=16)
    visibility: str = Field(default=PostVisibility.PUBLIC.value, max_length=16)
    is_pinned: bool = Field(default=False)
    views: int = Field(default=0)
    published_at: datetime | None = Field(default=None, sa_type=DateTime(timezone=True))
    created_at: datetime = Field(default_factory=utc_now, sa_type=DateTime(timezone=True))
    updated_at: datetime = Field(
        default_factory=utc_now,
        sa_type=DateTime(timezone=True),
        sa_column_kwargs={"onupdate": utc_now},
    )


class PostTag(SQLModel, table=True):
    __tablename__ = "post_tags"
    __table_args__ = (Index("ix_post_tags_tag_id", "tag_id"),)

    post_id: uuid.UUID = Field(foreign_key="posts.id", ondelete="CASCADE", primary_key=True)
    tag_id: uuid.UUID = Field(foreign_key="tags.id", ondelete="CASCADE", primary_key=True)


class SiteSetting(SQLModel, table=True):
    __tablename__ = "site_settings"

    key: str = Field(max_length=100, primary_key=True)
    value: dict[str, Any] = Field(sa_type=JSONB)
    updated_by: uuid.UUID | None = Field(
        default=None, foreign_key="users.id", ondelete="SET NULL"
    )
    updated_at: datetime = Field(
        default_factory=utc_now,
        sa_type=DateTime(timezone=True),
        sa_column_kwargs={"onupdate": utc_now},
    )


class Notification(SQLModel, table=True):
    __tablename__ = "notifications"
    __table_args__ = (
        CheckConstraint(
            "type IN ('login', 'comment', 'reply', 'like', 'system')",
            name="ck_notifications_type",
        ),
        Index("ix_notifications_unread_created", "is_read", "created_at"),
    )

    id: uuid.UUID = Field(default_factory=uuid.uuid7, primary_key=True)
    type: str = Field(max_length=32)
    title: str = Field(max_length=200)
    content: str = Field(sa_type=Text)
    link: str | None = Field(default=None, max_length=500)
    details: dict[str, Any] = Field(default_factory=dict, sa_type=JSONB)
    is_read: bool = Field(default=False)
    read_at: datetime | None = Field(default=None, sa_type=DateTime(timezone=True))
    created_at: datetime = Field(default_factory=utc_now, sa_type=DateTime(timezone=True))


class Page(SQLModel, table=True):
    __tablename__ = "pages"

    id: uuid.UUID = Field(default_factory=uuid.uuid7, primary_key=True)
    title: str = Field(max_length=200)
    slug: str = Field(max_length=200, unique=True)
    content: str = Field(sa_type=Text)
    is_published: bool = Field(default=True)
    created_at: datetime = Field(default_factory=utc_now, sa_type=DateTime(timezone=True))
    updated_at: datetime = Field(
        default_factory=utc_now,
        sa_type=DateTime(timezone=True),
        sa_column_kwargs={"onupdate": utc_now},
    )


class Memo(SQLModel, table=True):
    __tablename__ = "memos"

    id: uuid.UUID = Field(default_factory=uuid.uuid7, primary_key=True)
    content: str = Field(sa_type=Text)
    created_at: datetime = Field(default_factory=utc_now, sa_type=DateTime(timezone=True))
    updated_at: datetime = Field(
        default_factory=utc_now,
        sa_type=DateTime(timezone=True),
        sa_column_kwargs={"onupdate": utc_now},
    )


class ShelfItem(SQLModel, table=True):
    __tablename__ = "shelf_items"
    __table_args__ = (
        CheckConstraint(
            "kind IN ('book', 'movie', 'series')", name="ck_shelf_items_kind"
        ),
        CheckConstraint(
            "status IN ('wishlist', 'doing', 'done')",
            name="ck_shelf_items_status",
        ),
        Index("ix_shelf_items_kind", "kind"),
    )

    id: uuid.UUID = Field(default_factory=uuid.uuid7, primary_key=True)
    kind: str = Field(max_length=16)
    title: str = Field(max_length=200)
    creator: str | None = Field(default=None, max_length=200)
    cover_media_id: uuid.UUID | None = Field(
        default=None, foreign_key="media.id", ondelete="SET NULL", index=True
    )
    rating: int | None = Field(default=None)
    status: str = Field(default=ShelfStatus.DONE.value, max_length=16)
    review: str | None = Field(default=None, sa_type=Text)
    finished_at: date | None = Field(default=None)
    created_at: datetime = Field(default_factory=utc_now, sa_type=DateTime(timezone=True))
    updated_at: datetime = Field(
        default_factory=utc_now,
        sa_type=DateTime(timezone=True),
        sa_column_kwargs={"onupdate": utc_now},
    )


class FriendLink(SQLModel, table=True):
    __tablename__ = "friend_links"

    id: uuid.UUID = Field(default_factory=uuid.uuid7, primary_key=True)
    name: str = Field(max_length=100)
    url: str = Field(max_length=500)
    description: str | None = Field(default=None, max_length=500)
    avatar_url: str | None = Field(default=None, max_length=500)
    sort_order: int = Field(default=0)
    is_active: bool = Field(default=True)
    created_at: datetime = Field(default_factory=utc_now, sa_type=DateTime(timezone=True))
    updated_at: datetime = Field(
        default_factory=utc_now,
        sa_type=DateTime(timezone=True),
        sa_column_kwargs={"onupdate": utc_now},
    )


class Comment(SQLModel, table=True):
    __tablename__ = "comments"
    __table_args__ = (
        CheckConstraint(
            "status IN ('pending', 'approved', 'rejected')",
            name="ck_comments_status",
        ),
        Index("ix_comments_post_status", "post_id", "status"),
    )

    id: uuid.UUID = Field(default_factory=uuid.uuid7, primary_key=True)
    post_id: uuid.UUID = Field(foreign_key="posts.id", ondelete="CASCADE", index=True)
    parent_id: uuid.UUID | None = Field(
        default=None, foreign_key="comments.id", ondelete="SET NULL", index=True
    )
    author_name: str = Field(max_length=50)
    author_email: str | None = Field(default=None, max_length=255)
    author_website: str | None = Field(default=None, max_length=500)
    content: str = Field(sa_type=Text)
    status: str = Field(default=CommentStatus.PENDING.value, max_length=16)
    is_author: bool = Field(default=False)
    visitor_hash: str | None = Field(default=None, sa_type=CHAR(64))
    created_at: datetime = Field(default_factory=utc_now, sa_type=DateTime(timezone=True))


class PostLike(SQLModel, table=True):
    __tablename__ = "post_likes"

    post_id: uuid.UUID = Field(
        foreign_key="posts.id", ondelete="CASCADE", primary_key=True
    )
    visitor_hash: str = Field(sa_type=CHAR(64), primary_key=True)
    created_at: datetime = Field(default_factory=utc_now, sa_type=DateTime(timezone=True))


class CommentLike(SQLModel, table=True):
    __tablename__ = "comment_likes"

    comment_id: uuid.UUID = Field(
        foreign_key="comments.id", ondelete="CASCADE", primary_key=True
    )
    visitor_hash: str = Field(sa_type=CHAR(64), primary_key=True)
    created_at: datetime = Field(default_factory=utc_now, sa_type=DateTime(timezone=True))


class PostView(SQLModel, table=True):
    __tablename__ = "post_views"
    __table_args__ = (Index("ix_post_views_viewed_on", "viewed_on"),)

    post_id: uuid.UUID = Field(
        foreign_key="posts.id", ondelete="CASCADE", primary_key=True
    )
    visitor_hash: str = Field(sa_type=CHAR(64), primary_key=True)
    viewed_on: date = Field(primary_key=True)
    created_at: datetime = Field(default_factory=utc_now, sa_type=DateTime(timezone=True))


class PostRevision(SQLModel, table=True):
    __tablename__ = "post_revisions"

    id: uuid.UUID = Field(default_factory=uuid.uuid7, primary_key=True)
    post_id: uuid.UUID = Field(foreign_key="posts.id", ondelete="CASCADE", index=True)
    title: str = Field(max_length=200)
    summary: str | None = Field(default=None, sa_type=Text)
    content: str = Field(sa_type=Text)
    created_at: datetime = Field(default_factory=utc_now, sa_type=DateTime(timezone=True))


class GuestbookMessage(SQLModel, table=True):
    __tablename__ = "guestbook_messages"
    __table_args__ = (
        CheckConstraint(
            "status IN ('pending', 'approved', 'rejected')",
            name="ck_guestbook_messages_status",
        ),
        Index("ix_guestbook_messages_status", "status"),
    )

    id: uuid.UUID = Field(default_factory=uuid.uuid7, primary_key=True)
    parent_id: uuid.UUID | None = Field(
        default=None, foreign_key="guestbook_messages.id", ondelete="SET NULL", index=True
    )
    author_name: str = Field(max_length=50)
    author_email: str | None = Field(default=None, max_length=255)
    author_website: str | None = Field(default=None, max_length=500)
    content: str = Field(sa_type=Text)
    status: str = Field(default=CommentStatus.PENDING.value, max_length=16)
    is_author: bool = Field(default=False)
    visitor_hash: str | None = Field(default=None, sa_type=CHAR(64))
    created_at: datetime = Field(default_factory=utc_now, sa_type=DateTime(timezone=True))
