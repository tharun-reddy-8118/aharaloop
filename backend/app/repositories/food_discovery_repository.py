from datetime import datetime, timezone

from geoalchemy2 import Geography
from sqlalchemy import cast, func, select
from sqlalchemy.orm import Session

from app.models.food_donation import DonationStatus, FoodDonation
from app.models.food_listing import (
    DistributionMode,
    FoodCategory,
    FoodListing,
    FoodListingStatus,
)
from app.models.food_reservation import FoodReservation, ReservationStatus


def search_nearby_listings(
    db: Session,
    latitude: float,
    longitude: float,
    radius_km: float,
    category: FoodCategory | None = None,
    distribution_mode: DistributionMode | None = None,
    is_vegetarian: bool | None = None,
    page: int = 1,
    page_size: int = 20,
) -> tuple[list[dict], int]:
    now = datetime.now(timezone.utc)
    radius_meters = radius_km * 1000.0

    user_point = func.ST_SetSRID(func.ST_MakePoint(longitude, latitude), 4326)
    listing_geog = cast(FoodListing.pickup_location, Geography)
    user_geog = cast(user_point, Geography)
    distance_meters = func.ST_Distance(listing_geog, user_geog)

    reserved_subq = (
        select(
            FoodReservation.food_listing_id,
            func.coalesce(func.sum(FoodReservation.quantity), 0).label("reserved_qty"),
        )
        .where(
            FoodReservation.status.in_(
                [ReservationStatus.PENDING, ReservationStatus.CONFIRMED]
            )
        )
        .group_by(FoodReservation.food_listing_id)
        .subquery()
    )

    donated_subq = (
        select(
            FoodDonation.food_listing_id,
            func.coalesce(func.sum(FoodDonation.quantity), 0).label("donated_qty"),
        )
        .where(
            FoodDonation.status.in_(
                [
                    DonationStatus.PENDING,
                    DonationStatus.ACCEPTED,
                    DonationStatus.READY_FOR_COLLECTION,
                    DonationStatus.COLLECTED,
                    DonationStatus.DISTRIBUTED,
                ]
            )
        )
        .group_by(FoodDonation.food_listing_id)
        .subquery()
    )

    remaining_qty_expr = (
        FoodListing.quantity
        - func.coalesce(reserved_subq.c.reserved_qty, 0)
        - func.coalesce(donated_subq.c.donated_qty, 0)
    )

    filters = [
        FoodListing.status == FoodListingStatus.AVAILABLE,
        FoodListing.available_from <= now,
        FoodListing.available_until > now,
        FoodListing.expires_at > now,
        func.ST_DWithin(listing_geog, user_geog, radius_meters),
        remaining_qty_expr > 0,
    ]

    if category is not None:
        filters.append(FoodListing.category == category)
    if distribution_mode is not None:
        filters.append(FoodListing.distribution_mode == distribution_mode)
    if is_vegetarian is not None:
        filters.append(FoodListing.is_vegetarian.is_(is_vegetarian))

    base_stmt = (
        select(
            FoodListing,
            func.ST_Y(FoodListing.pickup_location).label("latitude"),
            func.ST_X(FoodListing.pickup_location).label("longitude"),
            (distance_meters / 1000.0).label("distance_km"),
            remaining_qty_expr.label("remaining_quantity"),
        )
        .outerjoin(reserved_subq, FoodListing.id == reserved_subq.c.food_listing_id)
        .outerjoin(donated_subq, FoodListing.id == donated_subq.c.food_listing_id)
        .where(*filters)
    )

    count_stmt = (
        select(func.count(FoodListing.id))
        .outerjoin(reserved_subq, FoodListing.id == reserved_subq.c.food_listing_id)
        .outerjoin(donated_subq, FoodListing.id == donated_subq.c.food_listing_id)
        .where(*filters)
    )
    total = int(db.scalar(count_stmt) or 0)

    offset = (page - 1) * page_size
    rows = db.execute(
        base_stmt.order_by(distance_meters.asc(), FoodListing.created_at.desc())
        .offset(offset)
        .limit(page_size)
    ).all()

    items: list[dict] = []
    for listing, lat, lon, dist_km, rem_qty in rows:
        item = {
            col.key: getattr(listing, col.key)
            for col in FoodListing.__table__.columns
            if col.key != "pickup_location"
        }
        item["latitude"] = lat
        item["longitude"] = lon
        item["distance_km"] = round(float(dist_km), 3)
        item["remaining_quantity"] = int(rem_qty)
        items.append(item)

    return items, total

