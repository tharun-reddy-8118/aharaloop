from datetime import datetime, timezone

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models.food_listing import FoodListing, FoodListingStatus
from app.models.food_reservation import FoodReservation, ReservationStatus


def expire_stale_listings_and_reservations(db: Session) -> dict[str, int]:
    """Idempotently expire past-due listings and reservations."""
    now = datetime.now(timezone.utc)
    expired_listings = 0
    expired_reservations = 0

    try:
        stale_reservations = list(
            db.scalars(
                select(FoodReservation)
                .where(
                    FoodReservation.status == ReservationStatus.PENDING,
                    FoodReservation.expires_at.is_not(None),
                    FoodReservation.expires_at <= now,
                )
                .with_for_update(skip_locked=True)
            ).all()
        )
        for res in stale_reservations:
            res.status = ReservationStatus.EXPIRED
            db.add(res)
            expired_reservations += 1

        stale_listings = list(
            db.scalars(
                select(FoodListing)
                .where(
                    FoodListing.status.in_(
                        [FoodListingStatus.AVAILABLE, FoodListingStatus.RESERVED]
                    ),
                    (FoodListing.expires_at <= now)
                    | (FoodListing.available_until <= now),
                )
                .with_for_update(skip_locked=True)
            ).all()
        )
        for listing in stale_listings:
            listing.status = FoodListingStatus.EXPIRED
            db.add(listing)
            expired_listings += 1

        db.commit()
    except Exception:
        db.rollback()
        raise

    return {
        "expired_listings": expired_listings,
        "expired_reservations": expired_reservations,
    }

