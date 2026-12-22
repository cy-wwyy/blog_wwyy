"""Submit the site sitemap to search engines (IndexNow / Baidu push)."""

from __future__ import annotations

import json
import urllib.request
from urllib.parse import quote, urlsplit

from sqlmodel import Session, col, select

from app.core.config import settings
from app.models import (
    Album,
    Category,
    EngineSubmitResult,
    Journey,
    Page,
    Post,
    PostStatus,
    PostVisibility,
    SeoSitemapSubmitResponse,
    Tag,
    utc_now,
)


def _public_post_filters() -> tuple:
    return (
        Post.status == PostStatus.PUBLISHED.value,
        Post.visibility == PostVisibility.PUBLIC.value,
        col(Post.deleted_at).is_(None),
        (col(Post.published_at).is_(None)) | (col(Post.published_at) <= utc_now()),
    )


def build_public_urls(session: Session, base: str) -> list[str]:
    base = base.rstrip("/")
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
    posts = session.exec(select(Post).where(*_public_post_filters())).all()
    paths.extend(f"/post/{post.slug}" for post in posts)
    categories = session.exec(select(Category)).all()
    paths.extend(f"/category/{category.slug}" for category in categories)
    tags = session.exec(select(Tag)).all()
    paths.extend(f"/tag/{tag.slug}" for tag in tags)
    albums = session.exec(select(Album)).all()
    paths.extend(f"/albums/{album.slug}" for album in albums)
    journeys = session.exec(
        select(Journey).where(col(Journey.is_public).is_(True))
    ).all()
    paths.extend(f"/footprints/{journey.slug}" for journey in journeys)
    return [f"{base}{path}" for path in paths]


def _http_post(url: str, body: bytes, headers: dict[str, str]) -> tuple[int, str]:
    request = urllib.request.Request(url, data=body, headers=headers, method="POST")
    with urllib.request.urlopen(request, timeout=10) as response:  # noqa: S310
        return response.status, response.read().decode("utf-8", "replace")[:500]


def submit_sitemap(session: Session, base_url: str) -> SeoSitemapSubmitResponse:
    base = base_url.rstrip("/")
    urls = build_public_urls(session, base)
    sitemap_url = f"{base}/sitemap.xml"

    indexnow = EngineSubmitResult(configured=False, message="未配置 INDEXNOW_KEY")
    indexnow_key = settings.INDEXNOW_KEY.strip()
    if indexnow_key:
        indexnow = EngineSubmitResult(configured=True)
        parsed = urlsplit(base)
        payload = {
            "host": parsed.netloc,
            "key": indexnow_key,
            "keyLocation": f"{base}/api/v1/public/indexnow-key.txt",
            "urlList": urls[:10000],
        }
        try:
            status_code, body = _http_post(
                "https://api.indexnow.org/indexnow",
                json.dumps(payload).encode("utf-8"),
                {"Content-Type": "application/json; charset=utf-8"},
            )
            indexnow.success = status_code in {200, 202}
            indexnow.message = f"HTTP {status_code}" + (f" {body}" if body else "")
        except Exception as exc:  # noqa: BLE001 - report failure to admin UI
            indexnow.success = False
            indexnow.message = f"提交失败：{exc}"

    baidu = EngineSubmitResult(configured=False, message="未配置 BAIDU_PUSH_TOKEN")
    baidu_token = settings.BAIDU_PUSH_TOKEN.strip()
    if baidu_token:
        baidu = EngineSubmitResult(configured=True)
        host = urlsplit(base).netloc or base
        push_url = (
            "http://data.zz.baidu.com/urls"
            f"?site={quote(host)}&token={quote(baidu_token)}"
        )
        try:
            status_code, body = _http_post(
                push_url,
                "\n".join(urls[:2000]).encode("utf-8"),
                {"Content-Type": "text/plain; charset=utf-8"},
            )
            baidu.success = status_code == 200
            baidu.message = f"HTTP {status_code} {body}".strip()
        except Exception as exc:  # noqa: BLE001 - report failure to admin UI
            baidu.success = False
            baidu.message = f"提交失败：{exc}"

    return SeoSitemapSubmitResponse(
        sitemap_url=sitemap_url,
        url_count=len(urls),
        indexnow=indexnow,
        baidu=baidu,
    )
