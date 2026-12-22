from fastapi import APIRouter

from app.api.routes import (
    admin_ai,
    admin_albums,
    admin_audit,
    admin_backup,
    admin_comments,
    admin_content,
    admin_footprints,
    admin_guestbook,
    admin_posts,
    admin_redirects,
    admin_revisions,
    admin_seo,
    admin_settings,
    admin_stats,
    admin_subscribers,
    admin_taxonomy,
    auth,
    health,
    media,
    notifications,
    public,
    public_comments,
    public_errors,
    public_guestbook,
    public_subscription,
)

api_router = APIRouter()
api_router.include_router(health.router)
api_router.include_router(auth.router)
api_router.include_router(notifications.router)
api_router.include_router(public.router)
api_router.include_router(public_comments.router)
api_router.include_router(public_errors.router)
api_router.include_router(public_guestbook.router)
api_router.include_router(public_subscription.router)
api_router.include_router(admin_subscribers.router)
api_router.include_router(media.router)
api_router.include_router(admin_posts.router)
api_router.include_router(admin_ai.router)
api_router.include_router(admin_taxonomy.router)
api_router.include_router(admin_albums.router)
api_router.include_router(admin_footprints.router)
api_router.include_router(admin_content.router)
api_router.include_router(admin_comments.router)
api_router.include_router(admin_guestbook.router)
api_router.include_router(admin_settings.router)
api_router.include_router(admin_backup.router)
api_router.include_router(admin_revisions.router)
api_router.include_router(admin_redirects.router)
api_router.include_router(admin_seo.router)
api_router.include_router(admin_stats.router)
api_router.include_router(admin_audit.router)
