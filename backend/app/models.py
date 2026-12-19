"""SQLModel table models and API schemas."""

import uuid
from datetime import UTC, datetime
from enum import StrEnum
from typing import Any

from sqlalchemy import BigInteger, CheckConstraint, DateTime, Index, Text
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
