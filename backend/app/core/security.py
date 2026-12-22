import hashlib
import hmac
import secrets
import uuid

from pwdlib import PasswordHash
from pwdlib.hashers.argon2 import Argon2Hasher

from app.core.config import settings

_password_hasher = PasswordHash((Argon2Hasher(),))
SESSION_TOKEN_BYTES = 32


def hash_password(password: str) -> str:
    return _password_hasher.hash(password)


def verify_password(plain_password: str, hashed_password: str) -> bool:
    return _password_hasher.verify(plain_password, hashed_password)


def generate_session_token() -> str:
    return secrets.token_urlsafe(SESSION_TOKEN_BYTES)


def hash_session_token(token: str) -> str:
    return hashlib.sha256(token.encode()).hexdigest()


def hash_visitor(ip: str, user_agent: str) -> str:
    """Stable anonymous visitor fingerprint for like de-duplication."""
    payload = f"{ip}|{user_agent}|{settings.VISITOR_HASH_SALT}"
    return hashlib.sha256(payload.encode()).hexdigest()


def preview_token(post_id: uuid.UUID) -> str:
    """Deterministic, unguessable token for draft/preview links."""
    return hmac.new(
        settings.VISITOR_HASH_SALT.encode(),
        f"preview|{post_id}".encode(),
        hashlib.sha256,
    ).hexdigest()[:32]


def verify_preview_token(post_id: uuid.UUID, token: str) -> bool:
    return hmac.compare_digest(preview_token(post_id), token.strip())


def comment_delete_token(comment_id: uuid.UUID) -> str:
    """Unguessable token allowing the commenter to delete their own comment."""
    return hmac.new(
        settings.VISITOR_HASH_SALT.encode(),
        f"comment-delete|{comment_id}".encode(),
        hashlib.sha256,
    ).hexdigest()[:32]


def verify_comment_delete_token(comment_id: uuid.UUID, token: str) -> bool:
    return hmac.compare_digest(comment_delete_token(comment_id), token.strip())


def subscriber_token(subscriber_id: uuid.UUID, purpose: str) -> str:
    return hmac.new(
        settings.VISITOR_HASH_SALT.encode(),
        f"subscriber-{purpose}|{subscriber_id}".encode(),
        hashlib.sha256,
    ).hexdigest()[:32]


def verify_subscriber_token(
    subscriber_id: uuid.UUID, purpose: str, token: str
) -> bool:
    return hmac.compare_digest(subscriber_token(subscriber_id, purpose), token.strip())
