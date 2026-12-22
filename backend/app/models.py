"""SQLModel table models and API schemas."""

from __future__ import annotations

import re
import uuid
from datetime import UTC, date, datetime
from enum import StrEnum
from typing import Any, Literal

from pydantic import field_validator, model_validator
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


class SubscriberStatus(StrEnum):
    PENDING = "pending"
    CONFIRMED = "confirmed"
    UNSUBSCRIBED = "unsubscribed"


class NavLink(SQLModel):
    label: str = Field(min_length=1, max_length=50)
    href: str = Field(min_length=1, max_length=500)
    new_tab: bool = False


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
    comment_rate_limit_seconds: int = 20
    comment_max_links: int = 2
    comment_blocked_keywords: list[str] = []
    subscription_enabled: bool = False
    custom_css: str | None = None
    custom_head_html: str | None = None
    nav_links: list[NavLink] = Field(default_factory=list)
    analytics_script: str | None = None

    @field_validator("nav_links")
    @classmethod
    def _validate_nav_links(cls, value: list[NavLink]) -> list[NavLink]:
        if len(value) > 20:
            raise ValueError("自定义导航链接最多 20 个")
        for item in value:
            label = item.label.strip()
            href = item.href.strip()
            if not label:
                raise ValueError("自定义导航链接名称不能为空")
            if not (href.startswith("/") or href.startswith(("http://", "https://"))):
                raise ValueError("自定义导航链接必须以 / 或 http(s) 开头")
            item.label = label
            item.href = href
        return value


class SocialLinks(SQLModel):
    github_url: str | None = None
    weibo_url: str | None = None
    email: str | None = None
    x_url: str | None = None
    bilibili_url: str | None = None


class AppearanceSettings(SQLModel):
    theme: str = "harmony"
    tokens: dict[str, dict[str, str]] = Field(default_factory=dict)

    @field_validator("tokens")
    @classmethod
    def _validate_tokens(
        cls, value: dict[str, dict[str, str]]
    ) -> dict[str, dict[str, str]]:
        token_key_re = re.compile(r"^--[a-z0-9-]+$")
        cleaned: dict[str, dict[str, str]] = {}
        for theme_id, overrides in (value or {}).items():
            if not isinstance(overrides, dict):
                raise ValueError("主题变量覆盖格式不正确")
            theme_tokens: dict[str, str] = {}
            for key, raw in overrides.items():
                if not token_key_re.match(str(key)):
                    raise ValueError(f"无效的 CSS 变量名：{key}")
                text = str(raw).strip()
                if not text:
                    continue
                if len(text) > 200 or any(char in text for char in ";{}<>"):
                    raise ValueError(f"CSS 变量 {key} 的值包含不允许的字符")
                theme_tokens[str(key)] = text
            if theme_tokens:
                cleaned[str(theme_id)] = theme_tokens
        return cleaned


class NotificationSettings(SQLModel):
    webhook_enabled: bool = False
    webhook_url: str | None = None
    email_enabled: bool = False
    email_to: str | None = None


AI_PROVIDER_TYPES = (
    "openai",
    "deepseek",
    "kimi",
    "siliconflow",
    "dashscope",
    "doubao",
    "zhipuai",
    "ernie",
    "openrouter",
    "ollama",
    "openailike",
    "minimax",
    "aihubmix",
    "gitee-moark",
    "xiaomi-mimo",
)
AIModelCapability = Literal["chat", "embedding", "rerank", "image"]
AIAgentMetaField = Literal["title", "slug", "summary", "category", "tags"]
AI_FEATURE_KEYS = (
    "copilot",
    "article_meta",
    "article_summary",
    "editor_agent",
    "rag_qa",
)


class AIProviderConfig(SQLModel):
    id: str = Field(min_length=1, max_length=64)
    name: str = Field(min_length=1, max_length=100)
    provider_type: str = Field(default="openai", max_length=50)
    base_url: str = Field(default="", max_length=500)
    api_key: str = Field(default="", max_length=500)
    enabled: bool = True

    @field_validator("name")
    @classmethod
    def _clean_name(cls, value: str) -> str:
        text = value.strip()
        if not text:
            raise ValueError("供应商名称不能为空")
        return text

    @field_validator("provider_type")
    @classmethod
    def _clean_provider_type(cls, value: str) -> str:
        text = str(value or "openai").strip().lower()
        if not re.fullmatch(r"[a-z0-9-]{1,50}", text):
            raise ValueError("无效的供应商类型")
        return text

    @field_validator("base_url")
    @classmethod
    def _clean_base_url(cls, value: str) -> str:
        text = (value or "").strip()
        if text and not re.match(r"^https?://", text):
            raise ValueError("Base URL 必须以 http:// 或 https:// 开头")
        return text

    @field_validator("api_key")
    @classmethod
    def _clean_api_key(cls, value: str) -> str:
        return (value or "").strip()


class AIModelConfig(SQLModel):
    id: str = Field(min_length=1, max_length=64)
    provider_id: str = Field(min_length=1, max_length=64)
    model_id: str = Field(min_length=1, max_length=200)
    display_name: str = Field(default="", max_length=100)
    capabilities: list[AIModelCapability] = Field(
        default_factory=lambda: ["chat"]
    )
    enabled: bool = True

    @field_validator("model_id")
    @classmethod
    def _clean_model_id(cls, value: str) -> str:
        text = value.strip()
        if not text:
            raise ValueError("模型 ID 不能为空")
        return text

    @field_validator("display_name")
    @classmethod
    def _clean_display_name(cls, value: str) -> str:
        return (value or "").strip()

    @field_validator("capabilities")
    @classmethod
    def _clean_capabilities(
        cls, value: list[AIModelCapability]
    ) -> list[AIModelCapability]:
        cleaned = list(
            dict.fromkeys(
                item
                for item in value
                if item in {"chat", "embedding", "rerank", "image"}
            )
        )
        return cleaned or ["chat"]


class AIFeatureConfig(SQLModel):
    enabled: bool = False
    model_id: str | None = Field(default=None, max_length=64)


class AIAssistantFeatures(SQLModel):
    copilot: AIFeatureConfig = Field(default_factory=AIFeatureConfig)
    article_meta: AIFeatureConfig = Field(default_factory=AIFeatureConfig)
    article_summary: AIFeatureConfig = Field(default_factory=AIFeatureConfig)
    editor_agent: AIFeatureConfig = Field(default_factory=AIFeatureConfig)
    rag_qa: AIFeatureConfig = Field(default_factory=AIFeatureConfig)
    meta_fields: list[AIAgentMetaField] = Field(
        default_factory=lambda: ["title", "slug", "summary", "category", "tags"]
    )

    @field_validator("meta_fields")
    @classmethod
    def _clean_meta_fields(
        cls, value: list[AIAgentMetaField]
    ) -> list[AIAgentMetaField]:
        allowed = {"title", "slug", "summary", "category", "tags"}
        return list(dict.fromkeys(item for item in value if item in allowed))


class AIKnowledgeBase(SQLModel):
    id: str = Field(min_length=1, max_length=64)
    name: str = Field(min_length=1, max_length=100)
    embedding_model_id: str | None = Field(default=None, max_length=64)
    vector_dimension: int | None = Field(default=None, ge=1, le=8192)
    content_scope: Literal["posts", "pages"] = "posts"

    @field_validator("name")
    @classmethod
    def _clean_name(cls, value: str) -> str:
        text = value.strip()
        if not text:
            raise ValueError("知识库名称不能为空")
        return text


class AIQaApp(SQLModel):
    id: str = Field(min_length=1, max_length=64)
    name: str = Field(min_length=1, max_length=100)
    knowledge_base_id: str | None = Field(default=None, max_length=64)
    chat_model_id: str | None = Field(default=None, max_length=64)
    greeting: str = Field(default="", max_length=500)
    system_prompt: str = Field(default="", max_length=4000)
    top_k: int = Field(default=5, ge=1, le=20)
    similarity_threshold: float = Field(default=0.7, ge=0, le=1)
    enabled: bool = False

    @field_validator("name")
    @classmethod
    def _clean_name(cls, value: str) -> str:
        text = value.strip()
        if not text:
            raise ValueError("问答应用名称不能为空")
        return text


class AIProviderProbeRequest(SQLModel):
    provider: AIProviderConfig
    proxy_url: str = Field(default="", max_length=500)

    @field_validator("proxy_url")
    @classmethod
    def _clean_proxy_url(cls, value: str) -> str:
        text = (value or "").strip()
        if text and not re.match(r"^https?://", text):
            raise ValueError("代理地址必须以 http:// 或 https:// 开头")
        return text


class AIDiscoveredModel(SQLModel):
    id: str
    name: str | None = None


class AIProviderTestResponse(SQLModel):
    success: bool
    message: str
    latency_ms: int | None = None
    model_count: int | None = None


class AIModelDiscoveryResponse(SQLModel):
    models: list[AIDiscoveredModel]
    latency_ms: int | None = None


class CopilotCompleteRequest(SQLModel):
    prefix: str = Field(default="", max_length=12000)
    suffix: str = Field(default="", max_length=4000)


class CopilotCompleteResponse(SQLModel):
    suggestion: str


class AISettings(SQLModel):
    proxy_url: str = Field(default="", max_length=500)
    providers: list[AIProviderConfig] = Field(default_factory=list)
    models: list[AIModelConfig] = Field(default_factory=list)
    features: AIAssistantFeatures = Field(default_factory=AIAssistantFeatures)
    knowledge_bases: list[AIKnowledgeBase] = Field(default_factory=list)
    qa_apps: list[AIQaApp] = Field(default_factory=list)

    @field_validator("proxy_url")
    @classmethod
    def _clean_proxy_url(cls, value: str) -> str:
        text = (value or "").strip()
        if text and not re.match(r"^https?://", text):
            raise ValueError("代理地址必须以 http:// 或 https:// 开头")
        return text

    @model_validator(mode="after")
    def _validate_references(self) -> AISettings:
        provider_ids = [item.id for item in self.providers]
        if len(provider_ids) != len(set(provider_ids)):
            raise ValueError("供应商 ID 不能重复")
        model_ids = [item.id for item in self.models]
        if len(model_ids) != len(set(model_ids)):
            raise ValueError("模型 ID 不能重复")
        provider_id_set = set(provider_ids)
        model_id_set = set(model_ids)
        for model in self.models:
            if model.provider_id not in provider_id_set:
                raise ValueError(f"模型「{model.model_id}」引用了不存在的供应商")
        for feature_key in AI_FEATURE_KEYS:
            feature = getattr(self.features, feature_key)
            if feature.model_id and feature.model_id not in model_id_set:
                raise ValueError("AI 功能引用了不存在的模型")
        kb_ids = [item.id for item in self.knowledge_bases]
        if len(kb_ids) != len(set(kb_ids)):
            raise ValueError("知识库 ID 不能重复")
        kb_id_set = set(kb_ids)
        for kb in self.knowledge_bases:
            if kb.embedding_model_id and kb.embedding_model_id not in model_id_set:
                raise ValueError(f"知识库「{kb.name}」引用了不存在的嵌入模型")
        app_ids = [item.id for item in self.qa_apps]
        if len(app_ids) != len(set(app_ids)):
            raise ValueError("问答应用 ID 不能重复")
        for app in self.qa_apps:
            if app.knowledge_base_id and app.knowledge_base_id not in kb_id_set:
                raise ValueError(f"问答应用「{app.name}」引用了不存在的知识库")
            if app.chat_model_id and app.chat_model_id not in model_id_set:
                raise ValueError(f"问答应用「{app.name}」引用了不存在的聊天模型")
        return self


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
    ai: AISettings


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
    seo_title: str | None = None
    seo_description: str | None = None
    canonical_url: str | None = None
    noindex: bool = False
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


class SearchResultPublic(PostCardPublic):
    excerpt: str | None = None


class SearchResponse(SQLModel):
    query: str
    items: list[SearchResultPublic]
    total: int
    page: int = 1
    page_size: int = 10
    pages: int = 0


class PagePublic(SQLModel):
    id: uuid.UUID
    title: str
    slug: str
    content_html: str
    updated_at: datetime
    seo_title: str | None = None
    seo_description: str | None = None
    canonical_url: str | None = None
    noindex: bool = False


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


class CommentPublic(SQLModel):
    id: uuid.UUID
    post_id: uuid.UUID
    parent_id: uuid.UUID | None = None
    author_name: str
    author_website: str | None = None
    content: str
    content_html: str = ""
    is_author: bool = False
    like_count: int = 0
    liked: bool = False
    created_at: datetime
    replies: list[CommentPublic] = []


CommentPublic.model_rebuild()


class CommentListResponse(SQLModel):
    items: list[CommentPublic]
    total: int
    page: int = 1
    page_size: int = 20
    pages: int = 1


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
    id: uuid.UUID | None = None
    delete_token: str | None = None


class SubscribeRequest(SQLModel):
    email: str = Field(min_length=3, max_length=255)


class SubscribeResponse(SQLModel):
    status: str = "pending"
    message: str


class ContentRevisionPublic(SQLModel):
    id: uuid.UUID
    entity_type: str
    entity_id: uuid.UUID
    snapshot: dict[str, Any]
    created_at: datetime


class ContentRevisionListResponse(SQLModel):
    items: list[ContentRevisionPublic]
    total: int


class RevisionRestoreResponse(SQLModel):
    entity_type: str
    entity_id: uuid.UUID


class SubscriberAdminRead(SQLModel):
    id: uuid.UUID
    email: str
    status: SubscriberStatus
    created_at: datetime
    confirmed_at: datetime | None = None


class SubscriberListResponse(SQLModel):
    items: list[SubscriberAdminRead]
    total: int
    page: int = 1
    page_size: int = 20
    pages: int = 1


class BackupImportRequest(SQLModel):
    mode: Literal["merge", "replace"] = "merge"
    data: dict[str, Any]


class BackupImportResponse(SQLModel):
    mode: str
    imported: dict[str, int] = {}


class BackupSnapshotPublic(SQLModel):
    id: uuid.UUID
    filename: str
    size_bytes: int
    trigger: str
    created_at: datetime


class BackupSnapshotListResponse(SQLModel):
    items: list[BackupSnapshotPublic]
    total: int


class RedirectCreate(SQLModel):
    source_path: str = Field(min_length=1, max_length=500)
    target_url: str = Field(min_length=1, max_length=500)
    status_code: Literal[301, 302, 307, 308] = 301


class RedirectUpdate(SQLModel):
    source_path: str | None = Field(default=None, min_length=1, max_length=500)
    target_url: str | None = Field(default=None, min_length=1, max_length=500)
    status_code: Literal[301, 302, 307, 308] | None = None


class RedirectAdminRead(SQLModel):
    id: uuid.UUID
    source_path: str
    target_url: str
    status_code: int
    hits: int
    created_at: datetime
    updated_at: datetime


class RedirectListResponse(SQLModel):
    items: list[RedirectAdminRead]
    total: int
    page: int = 1
    page_size: int = 20
    pages: int = 1


class RedirectResolveResponse(SQLModel):
    found: bool = False
    target_url: str | None = None
    status_code: int = 301


class EngineSubmitResult(SQLModel):
    configured: bool = False
    success: bool = False
    message: str = ""


class SeoSitemapSubmitResponse(SQLModel):
    sitemap_url: str
    url_count: int
    indexnow: EngineSubmitResult
    baidu: EngineSubmitResult


class SessionPublic(SQLModel):
    id: uuid.UUID
    user_agent: str | None = None
    ip: str | None = None
    created_at: datetime
    expires_at: datetime
    is_current: bool = False


class SessionListResponse(SQLModel):
    items: list[SessionPublic]


class RevokeSessionsResponse(SQLModel):
    revoked: int = 0


class AuditLogPublic(SQLModel):
    id: uuid.UUID
    user_id: uuid.UUID | None = None
    username: str | None = None
    method: str
    path: str
    query: str | None = None
    status_code: int
    ip: str | None = None
    user_agent: str | None = None
    created_at: datetime


class AuditLogListResponse(SQLModel):
    items: list[AuditLogPublic]
    total: int
    page: int = 1
    page_size: int = 20
    pages: int = 1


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
    seo_title: str | None = Field(default=None, max_length=200)
    seo_description: str | None = None
    canonical_url: str | None = Field(default=None, max_length=500)
    noindex: bool = False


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
    seo_title: str | None = Field(default=None, max_length=200)
    seo_description: str | None = None
    canonical_url: str | None = Field(default=None, max_length=500)
    noindex: bool | None = None


class PostBatchRequest(SQLModel):
    ids: list[uuid.UUID] = Field(min_length=1, max_length=100)
    action: Literal["publish", "draft", "delete", "restore", "permanent_delete"]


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
    deleted_at: datetime | None = None
    created_at: datetime
    updated_at: datetime


class PostAdminDetail(PostAdminListItem):
    summary: str | None = None
    content: str
    category_id: uuid.UUID | None = None
    cover_media_id: uuid.UUID | None = None
    seo_title: str | None = None
    seo_description: str | None = None
    canonical_url: str | None = None
    noindex: bool = False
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
    alt_text: str | None = None
    caption: str | None = None
    is_used: bool = True
    created_at: datetime


class MediaUpdate(SQLModel):
    alt_text: str | None = Field(default=None, max_length=255)
    caption: str | None = Field(default=None, max_length=500)


class MediaBatchRequest(SQLModel):
    ids: list[uuid.UUID] = Field(min_length=1, max_length=200)


class MediaDeleteResponse(SQLModel):
    deleted: int = 0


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
    seo_title: str | None = Field(default=None, max_length=200)
    seo_description: str | None = None
    canonical_url: str | None = Field(default=None, max_length=500)
    noindex: bool = False


class PageUpdate(SQLModel):
    title: str | None = Field(default=None, min_length=1, max_length=200)
    slug: str | None = Field(default=None, max_length=200)
    content: str | None = None
    is_published: bool | None = None
    seo_title: str | None = Field(default=None, max_length=200)
    seo_description: str | None = None
    canonical_url: str | None = Field(default=None, max_length=500)
    noindex: bool | None = None


class PageAdminRead(SQLModel):
    id: uuid.UUID
    title: str
    slug: str
    content: str
    is_published: bool
    seo_title: str | None = None
    seo_description: str | None = None
    canonical_url: str | None = None
    noindex: bool = False
    preview_token: str | None = None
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
    is_published: bool = True


class MemoUpdate(SQLModel):
    content: str | None = Field(default=None, min_length=1, max_length=5000)
    is_published: bool | None = None


class MemoAdminRead(SQLModel):
    id: uuid.UUID
    content: str
    is_published: bool = True
    preview_token: str | None = None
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


class ViewTrackRequest(SQLModel):
    referrer: str | None = Field(default=None, max_length=500)


class ReferrerStat(SQLModel):
    referrer: str
    views: int = 0
    visitors: int = 0


class PostViewPoint(SQLModel):
    day: date
    views: int = 0
    visitors: int = 0


class PostStatsResponse(SQLModel):
    post_id: uuid.UUID
    title: str
    slug: str
    total_views: int = 0
    like_count: int = 0
    days: int = 30
    points: list[PostViewPoint] = []
    referrers: list[ReferrerStat] = []


class PopularPostStat(SQLModel):
    id: uuid.UUID
    title: str
    slug: str
    views: int = 0
    total_views: int = 0


class PopularPostsResponse(SQLModel):
    period: str = "30"
    items: list[PopularPostStat] = []


class ReferrersResponse(SQLModel):
    days: int = 30
    items: list[ReferrerStat] = []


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
    user_agent: str | None = Field(default=None, max_length=500)
    ip: str | None = Field(default=None, max_length=100)
    created_at: datetime = Field(default_factory=utc_now, sa_type=DateTime(timezone=True))


class AuditLog(SQLModel, table=True):
    __tablename__ = "audit_logs"
    __table_args__ = (Index("ix_audit_logs_created_at", "created_at"),)

    id: uuid.UUID = Field(default_factory=uuid.uuid7, primary_key=True)
    user_id: uuid.UUID | None = Field(default=None)
    username: str | None = Field(default=None, max_length=100)
    method: str = Field(max_length=10)
    path: str = Field(max_length=500)
    query: str | None = Field(default=None, max_length=500)
    status_code: int = Field(default=200)
    ip: str | None = Field(default=None, max_length=100)
    user_agent: str | None = Field(default=None, max_length=500)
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
    alt_text: str | None = Field(default=None, max_length=255)
    caption: str | None = Field(default=None, max_length=500)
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
    seo_title: str | None = Field(default=None, max_length=200)
    seo_description: str | None = Field(default=None, sa_type=Text)
    canonical_url: str | None = Field(default=None, max_length=500)
    noindex: bool = Field(default=False)
    deleted_at: datetime | None = Field(
        default=None, sa_type=DateTime(timezone=True), index=True
    )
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
    seo_title: str | None = Field(default=None, max_length=200)
    seo_description: str | None = Field(default=None, sa_type=Text)
    canonical_url: str | None = Field(default=None, max_length=500)
    noindex: bool = Field(default=False)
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
    is_published: bool = Field(default=True)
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


class Subscriber(SQLModel, table=True):
    __tablename__ = "subscribers"
    __table_args__ = (
        CheckConstraint(
            "status IN ('pending', 'confirmed', 'unsubscribed')",
            name="ck_subscribers_status",
        ),
        Index("ix_subscribers_status", "status"),
    )

    id: uuid.UUID = Field(default_factory=uuid.uuid7, primary_key=True)
    email: str = Field(max_length=255, unique=True)
    status: str = Field(default=SubscriberStatus.PENDING.value, max_length=16)
    created_at: datetime = Field(default_factory=utc_now, sa_type=DateTime(timezone=True))
    confirmed_at: datetime | None = Field(default=None, sa_type=DateTime(timezone=True))
    updated_at: datetime = Field(
        default_factory=utc_now,
        sa_type=DateTime(timezone=True),
        sa_column_kwargs={"onupdate": utc_now},
    )


class RedirectRule(SQLModel, table=True):
    __tablename__ = "redirects"

    id: uuid.UUID = Field(default_factory=uuid.uuid7, primary_key=True)
    source_path: str = Field(max_length=500, unique=True)
    target_url: str = Field(max_length=500)
    status_code: int = Field(default=301)
    hits: int = Field(default=0)
    created_at: datetime = Field(default_factory=utc_now, sa_type=DateTime(timezone=True))
    updated_at: datetime = Field(
        default_factory=utc_now,
        sa_type=DateTime(timezone=True),
        sa_column_kwargs={"onupdate": utc_now},
    )


class ContentRevision(SQLModel, table=True):
    __tablename__ = "content_revisions"
    __table_args__ = (
        Index("ix_content_revisions_entity", "entity_type", "entity_id", "created_at"),
    )

    id: uuid.UUID = Field(default_factory=uuid.uuid7, primary_key=True)
    entity_type: str = Field(max_length=32)
    entity_id: uuid.UUID = Field(index=True)
    snapshot: dict[str, Any] = Field(sa_type=JSONB)
    created_at: datetime = Field(default_factory=utc_now, sa_type=DateTime(timezone=True))


class BackupSnapshot(SQLModel, table=True):
    __tablename__ = "backup_snapshots"
    __table_args__ = (Index("ix_backup_snapshots_created_at", "created_at"),)

    id: uuid.UUID = Field(default_factory=uuid.uuid7, primary_key=True)
    filename: str = Field(max_length=255)
    size_bytes: int = Field(sa_type=BigInteger)
    trigger: str = Field(default="manual", max_length=16)
    content: dict[str, Any] = Field(sa_type=JSONB)
    created_at: datetime = Field(default_factory=utc_now, sa_type=DateTime(timezone=True))


class PostView(SQLModel, table=True):
    __tablename__ = "post_views"
    __table_args__ = (Index("ix_post_views_viewed_on", "viewed_on"),)

    post_id: uuid.UUID = Field(
        foreign_key="posts.id", ondelete="CASCADE", primary_key=True
    )
    visitor_hash: str = Field(sa_type=CHAR(64), primary_key=True)
    viewed_on: date = Field(primary_key=True)
    referrer: str | None = Field(default=None, max_length=500)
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
