"""Admin CRUD for footprints: journeys, marker points, and point photos."""

from __future__ import annotations

import uuid

from fastapi import APIRouter, HTTPException, status
from sqlalchemy import func
from sqlmodel import Session, col, select

from app.api.deps import CurrentUser, SessionDep
from app.core.media import media_url
from app.core.slugs import normalize_slug, slug_exists, unique_slug
from app.models import (
    Footprint,
    FootprintAdminRead,
    FootprintCreate,
    FootprintListResponse,
    FootprintOrder,
    FootprintPhoto,
    FootprintPhotoAdminRead,
    FootprintUpdate,
    Journey,
    JourneyAdminDetail,
    JourneyAdminRead,
    JourneyCreate,
    JourneyListResponse,
    JourneyUpdate,
    Media,
    utc_now,
)

router = APIRouter(tags=["admin-footprints"])


def _photo_order() -> tuple:
    return (
        col(FootprintPhoto.sort_order).asc(),
        col(FootprintPhoto.created_at).asc(),
        col(FootprintPhoto.id).asc(),
    )


def _point_order() -> tuple:
    return (
        col(Footprint.sort_order).asc(),
        col(Footprint.created_at).asc(),
        col(Footprint.id).asc(),
    )


def _to_photo_admin(
    photo: FootprintPhoto, media: Media
) -> FootprintPhotoAdminRead:
    return FootprintPhotoAdminRead(
        id=photo.id,
        footprint_id=photo.footprint_id,
        media_id=photo.media_id,
        url=media_url(media.storage_key) or "",
        original_name=media.original_name,
        width=media.width,
        height=media.height,
        sort_order=photo.sort_order,
        created_at=photo.created_at,
    )


def _photos_by_footprint(
    session: Session, footprint_ids: list[uuid.UUID]
) -> dict[uuid.UUID, list[FootprintPhotoAdminRead]]:
    if not footprint_ids:
        return {}
    rows = session.exec(
        select(FootprintPhoto, Media)
        .join(Media, col(FootprintPhoto.media_id) == col(Media.id))
        .where(col(FootprintPhoto.footprint_id).in_(footprint_ids))
        .order_by(*_photo_order())
    ).all()
    grouped: dict[uuid.UUID, list[FootprintPhotoAdminRead]] = {
        footprint_id: [] for footprint_id in footprint_ids
    }
    for photo, media in rows:
        grouped.setdefault(photo.footprint_id, []).append(
            _to_photo_admin(photo, media)
        )
    return grouped


def _to_footprint_admin(
    footprint: Footprint, photos: list[FootprintPhotoAdminRead]
) -> FootprintAdminRead:
    return FootprintAdminRead(
        id=footprint.id,
        journey_id=footprint.journey_id,
        title=footprint.title,
        lat=footprint.lat,
        lng=footprint.lng,
        visited_on=footprint.visited_on,
        note=footprint.note,
        sort_order=footprint.sort_order,
        photos=photos,
        created_at=footprint.created_at,
        updated_at=footprint.updated_at,
    )


def _footprints_admin(
    session: Session, footprints: list[Footprint]
) -> list[FootprintAdminRead]:
    photos_map = _photos_by_footprint(session, [item.id for item in footprints])
    return [
        _to_footprint_admin(footprint, photos_map.get(footprint.id, []))
        for footprint in footprints
    ]


def _journey_points(session: Session, journey_id: uuid.UUID) -> list[FootprintAdminRead]:
    points = list(
        session.exec(
            select(Footprint)
            .where(col(Footprint.journey_id) == journey_id)
            .order_by(*_point_order())
        ).all()
    )
    return _footprints_admin(session, points)


def _journey_cover_url(session: Session, journey: Journey) -> str | None:
    if not journey.cover_media_id:
        return None
    media = session.get(Media, journey.cover_media_id)
    return media_url(media.storage_key) if media is not None else None


def _to_journey_admin(
    session: Session,
    journey: Journey,
    *,
    point_count: int | None = None,
) -> JourneyAdminRead:
    count = (
        int(
            session.exec(
                select(func.count())
                .select_from(Footprint)
                .where(col(Footprint.journey_id) == journey.id)
            ).one()
        )
        if point_count is None
        else point_count
    )
    return JourneyAdminRead(
        id=journey.id,
        title=journey.title,
        slug=journey.slug,
        description=journey.description,
        started_on=journey.started_on,
        ended_on=journey.ended_on,
        cover_url=_journey_cover_url(session, journey),
        cover_media_id=journey.cover_media_id,
        is_public=journey.is_public,
        point_count=count,
        created_at=journey.created_at,
        updated_at=journey.updated_at,
    )


def _to_journey_detail(session: Session, journey: Journey) -> JourneyAdminDetail:
    points = _journey_points(session, journey.id)
    admin = _to_journey_admin(session, journey, point_count=len(points))
    return JourneyAdminDetail(**admin.model_dump(), points=points)


def _resolve_journey_slug(
    session: Session,
    *,
    provided: str | None,
    title: str,
    exclude_id: uuid.UUID | None = None,
) -> str:
    if provided is None or not provided.strip():
        return unique_slug(
            session,
            Journey,
            title,
            fallback_prefix="journey",
            max_length=100,
            exclude_id=exclude_id,
        )
    slug = normalize_slug(provided)
    if not slug or len(slug) > 100:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Slug 只能包含小写字母、数字和连字符",
        )
    if slug_exists(session, Journey, slug, exclude_id=exclude_id):
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Slug 已被使用")
    return slug


def _validate_cover(session: Session, media_id: uuid.UUID | None) -> None:
    if media_id is not None and session.get(Media, media_id) is None:
        raise HTTPException(status_code=404, detail="封面图片不存在")


def _validate_dates(started_on, ended_on) -> None:
    if started_on is not None and ended_on is not None and ended_on < started_on:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="结束日期不能早于开始日期",
        )


def _get_journey_or_404(session: Session, journey_id: uuid.UUID) -> Journey:
    journey = session.get(Journey, journey_id)
    if journey is None:
        raise HTTPException(status_code=404, detail="行程不存在")
    return journey


def _get_footprint_or_404(session: Session, footprint_id: uuid.UUID) -> Footprint:
    footprint = session.get(Footprint, footprint_id)
    if footprint is None:
        raise HTTPException(status_code=404, detail="标记点不存在")
    return footprint


def _normalize_media_ids(
    session: Session, media_ids: list[uuid.UUID]
) -> list[uuid.UUID]:
    unique_ids = list(dict.fromkeys(media_ids))
    if not unique_ids:
        return []
    found = set(
        session.exec(select(Media.id).where(col(Media.id).in_(unique_ids))).all()
    )
    if any(media_id not in found for media_id in unique_ids):
        raise HTTPException(status_code=404, detail="包含不存在的媒体")
    return unique_ids


def _sync_footprint_photos(
    session: Session, footprint_id: uuid.UUID, media_ids: list[uuid.UUID]
) -> None:
    existing = list(
        session.exec(
            select(FootprintPhoto).where(
                col(FootprintPhoto.footprint_id) == footprint_id
            )
        ).all()
    )
    by_media = {row.media_id: row for row in existing}
    for index, media_id in enumerate(media_ids):
        row = by_media.pop(media_id, None)
        if row is None:
            session.add(
                FootprintPhoto(
                    footprint_id=footprint_id,
                    media_id=media_id,
                    sort_order=index,
                )
            )
            continue
        if row.sort_order != index:
            row.sort_order = index
            session.add(row)
    for row in by_media.values():
        session.delete(row)


# ── Journeys ─────────────────────────────────────────────────────────────────


@router.get("/journeys")
def list_journeys(
    _current_user: CurrentUser, session: SessionDep
) -> JourneyListResponse:
    journeys = list(
        session.exec(
            select(Journey).order_by(col(Journey.created_at).desc(), col(Journey.id).desc())
        ).all()
    )
    counts_rows = session.exec(
        select(col(Footprint.journey_id), func.count())
        .where(col(Footprint.journey_id).is_not(None))
        .group_by(col(Footprint.journey_id))
    ).all()
    counts = {journey_id: int(count) for journey_id, count in counts_rows}
    return JourneyListResponse(
        items=[
            _to_journey_admin(session, journey, point_count=counts.get(journey.id, 0))
            for journey in journeys
        ]
    )


@router.post("/journeys", status_code=status.HTTP_201_CREATED)
def create_journey(
    payload: JourneyCreate, _current_user: CurrentUser, session: SessionDep
) -> JourneyAdminRead:
    title = payload.title.strip()
    if not title:
        raise HTTPException(status_code=422, detail="名称不能为空")
    _validate_dates(payload.started_on, payload.ended_on)
    _validate_cover(session, payload.cover_media_id)
    slug = _resolve_journey_slug(session, provided=payload.slug, title=title)
    description = payload.description.strip() if payload.description else None
    journey = Journey(
        title=title,
        slug=slug,
        description=description or None,
        started_on=payload.started_on,
        ended_on=payload.ended_on,
        cover_media_id=payload.cover_media_id,
        is_public=payload.is_public,
    )
    session.add(journey)
    session.commit()
    session.refresh(journey)
    return _to_journey_admin(session, journey, point_count=0)


@router.get("/journeys/{journey_id}")
def get_journey(
    journey_id: uuid.UUID, _current_user: CurrentUser, session: SessionDep
) -> JourneyAdminDetail:
    journey = _get_journey_or_404(session, journey_id)
    return _to_journey_detail(session, journey)


@router.patch("/journeys/{journey_id}")
def update_journey(
    journey_id: uuid.UUID,
    payload: JourneyUpdate,
    _current_user: CurrentUser,
    session: SessionDep,
) -> JourneyAdminRead:
    journey = _get_journey_or_404(session, journey_id)
    fields = payload.model_fields_set
    if "title" in fields and payload.title is not None:
        title = payload.title.strip()
        if not title:
            raise HTTPException(status_code=422, detail="名称不能为空")
        journey.title = title
    if "slug" in fields and payload.slug is not None:
        journey.slug = _resolve_journey_slug(
            session, provided=payload.slug, title=journey.title, exclude_id=journey_id
        )
    if "description" in fields:
        description = payload.description.strip() if payload.description else None
        journey.description = description or None
    if "started_on" in fields:
        journey.started_on = payload.started_on
    if "ended_on" in fields:
        journey.ended_on = payload.ended_on
    _validate_dates(journey.started_on, journey.ended_on)
    if "cover_media_id" in fields:
        _validate_cover(session, payload.cover_media_id)
        journey.cover_media_id = payload.cover_media_id
    if "is_public" in fields and payload.is_public is not None:
        journey.is_public = payload.is_public
    journey.updated_at = utc_now()
    session.add(journey)
    session.commit()
    session.refresh(journey)
    return _to_journey_admin(session, journey)


@router.delete("/journeys/{journey_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_journey(
    journey_id: uuid.UUID, _current_user: CurrentUser, session: SessionDep
) -> None:
    journey = _get_journey_or_404(session, journey_id)
    session.delete(journey)
    session.commit()


@router.put("/journeys/{journey_id}/footprints/order")
def reorder_journey_points(
    journey_id: uuid.UUID,
    payload: FootprintOrder,
    _current_user: CurrentUser,
    session: SessionDep,
) -> JourneyAdminDetail:
    journey = _get_journey_or_404(session, journey_id)
    points = list(
        session.exec(
            select(Footprint).where(col(Footprint.journey_id) == journey_id)
        ).all()
    )
    by_id = {point.id: point for point in points}
    if len(payload.footprint_ids) != len(by_id) or set(payload.footprint_ids) != set(
        by_id
    ):
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="点位列表与行程内容不一致",
        )
    for index, footprint_id in enumerate(payload.footprint_ids):
        point = by_id[footprint_id]
        if point.sort_order != index:
            point.sort_order = index
            session.add(point)
    journey.updated_at = utc_now()
    session.add(journey)
    session.commit()
    session.refresh(journey)
    return _to_journey_detail(session, journey)


# ── Standalone footprints ────────────────────────────────────────────────────


@router.get("/footprints")
def list_standalone_footprints(
    _current_user: CurrentUser, session: SessionDep
) -> FootprintListResponse:
    footprints = list(
        session.exec(
            select(Footprint)
            .where(col(Footprint.journey_id).is_(None))
            .order_by(
                col(Footprint.visited_on).desc(),
                col(Footprint.created_at).desc(),
                col(Footprint.id).desc(),
            )
        ).all()
    )
    return FootprintListResponse(items=_footprints_admin(session, footprints))


@router.get("/footprints/{footprint_id}")
def get_footprint(
    footprint_id: uuid.UUID, _current_user: CurrentUser, session: SessionDep
) -> FootprintAdminRead:
    footprint = _get_footprint_or_404(session, footprint_id)
    photos_map = _photos_by_footprint(session, [footprint.id])
    return _to_footprint_admin(footprint, photos_map.get(footprint.id, []))


# ── Footprints (create/update/delete for both journey points and standalone) ─


@router.post("/footprints", status_code=status.HTTP_201_CREATED)
def create_footprint(
    payload: FootprintCreate, _current_user: CurrentUser, session: SessionDep
) -> FootprintAdminRead:
    title = payload.title.strip()
    if not title:
        raise HTTPException(status_code=422, detail="名称不能为空")
    journey = None
    sort_order = 0
    if payload.journey_id is not None:
        journey = _get_journey_or_404(session, payload.journey_id)
        max_order = session.exec(
            select(func.max(Footprint.sort_order)).where(
                col(Footprint.journey_id) == payload.journey_id
            )
        ).one()
        sort_order = int(max_order) + 1 if max_order is not None else 0
    media_ids = _normalize_media_ids(session, payload.media_ids)
    note = payload.note.strip() if payload.note else None
    footprint = Footprint(
        journey_id=payload.journey_id,
        title=title,
        lat=payload.lat,
        lng=payload.lng,
        visited_on=payload.visited_on,
        note=note or None,
        sort_order=sort_order,
    )
    session.add(footprint)
    session.flush()
    _sync_footprint_photos(session, footprint.id, media_ids)
    if journey is not None:
        journey.updated_at = utc_now()
        session.add(journey)
    session.commit()
    session.refresh(footprint)
    photos_map = _photos_by_footprint(session, [footprint.id])
    return _to_footprint_admin(footprint, photos_map.get(footprint.id, []))


@router.patch("/footprints/{footprint_id}")
def update_footprint(
    footprint_id: uuid.UUID,
    payload: FootprintUpdate,
    _current_user: CurrentUser,
    session: SessionDep,
) -> FootprintAdminRead:
    footprint = _get_footprint_or_404(session, footprint_id)
    fields = payload.model_fields_set
    if "title" in fields and payload.title is not None:
        title = payload.title.strip()
        if not title:
            raise HTTPException(status_code=422, detail="名称不能为空")
        footprint.title = title
    if "lat" in fields and payload.lat is not None:
        footprint.lat = payload.lat
    if "lng" in fields and payload.lng is not None:
        footprint.lng = payload.lng
    if "visited_on" in fields and payload.visited_on is not None:
        footprint.visited_on = payload.visited_on
    if "note" in fields:
        note = payload.note.strip() if payload.note else None
        footprint.note = note or None
    if "media_ids" in fields and payload.media_ids is not None:
        media_ids = _normalize_media_ids(session, payload.media_ids)
        _sync_footprint_photos(session, footprint.id, media_ids)
    footprint.updated_at = utc_now()
    session.add(footprint)
    if footprint.journey_id is not None:
        journey = session.get(Journey, footprint.journey_id)
        if journey is not None:
            journey.updated_at = utc_now()
            session.add(journey)
    session.commit()
    session.refresh(footprint)
    photos_map = _photos_by_footprint(session, [footprint.id])
    return _to_footprint_admin(footprint, photos_map.get(footprint.id, []))


@router.delete("/footprints/{footprint_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_footprint(
    footprint_id: uuid.UUID, _current_user: CurrentUser, session: SessionDep
) -> None:
    footprint = _get_footprint_or_404(session, footprint_id)
    journey_id = footprint.journey_id
    session.delete(footprint)
    if journey_id is not None:
        journey = session.get(Journey, journey_id)
        if journey is not None:
            journey.updated_at = utc_now()
            session.add(journey)
    session.commit()
