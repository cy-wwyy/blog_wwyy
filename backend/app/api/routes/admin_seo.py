"""Admin SEO utilities (search engine sitemap submission)."""

from __future__ import annotations

from fastapi import APIRouter

from app import crud
from app.api.deps import CurrentUser, SessionDep
from app.core.config import settings
from app.core.seo_submit import submit_sitemap
from app.models import SeoSitemapSubmitResponse

router = APIRouter(prefix="/seo", tags=["admin-seo"])


@router.post("/submit-sitemap")
def submit_sitemap_route(
    _current_user: CurrentUser, session: SessionDep
) -> SeoSitemapSubmitResponse:
    site = crud.get_site_config(session).site
    base = (site.site_url or settings.SITE_BASE_URL or "http://localhost").rstrip("/")
    return submit_sitemap(session, base)
