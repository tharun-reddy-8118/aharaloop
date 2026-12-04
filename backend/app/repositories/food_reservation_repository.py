from contextlib import contextmanager

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.models.food_listing import FoodListing
from app.models.food_reservation import (
    FoodReservation,
    ReservationStatus,
)


@contextmanager
def reservation_transaction(db: Session):
    try:
        yield
        db.commit()
    except Exception:
        db.rollback()
        raise


def get_listing_for_update(
    db: Session,
    listing_id: int,
) -> FoodListing | None:
    return db.scalar(
        select(FoodListing)
        .where(FoodListing.id == listing_id)
        .with_for_update()
        .execution_options(populate_existing=True)
    )


def create_reservation(
    db: Session,
    reservation: FoodReservation,
) -> FoodReservation:
    db.add(reservation)
    db.flush()
    return reservation

def get_reservation_by_id(db:Session, reservation_id:int)->FoodReservation | None:
    return db.scalar(
        select(FoodReservation).where(
            FoodReservation.id==reservation_id
        )
    )


def get_reservation_for_update(
    db: Session,
    reservation_id: int,
    food_listing_id: int,
) -> FoodReservation | None:
    return db.scalar(
        select(FoodReservation)
        .where(
            FoodReservation.id == reservation_id,
            FoodReservation.food_listing_id == food_listing_id,
        )
        .with_for_update()
        .execution_options(populate_existing=True)
    )


def get_donor_reservations(
    db: Session,
    donor_id: int,
    status: ReservationStatus | None = None,
    skip: int = 0,
    limit: int = 20,
) -> list[dict]:
    statement = (
        select(FoodReservation, FoodListing.title.label("listing_title"))
        .join(FoodListing, FoodReservation.food_listing_id == FoodListing.id)
        .where(FoodListing.donor_id == donor_id)
    )

    if status is not None:
        statement = statement.where(FoodReservation.status == status)

    statement = (
        statement.order_by(FoodReservation.created_at.desc(), FoodReservation.id.desc())
        .offset(skip)
        .limit(limit)
    )

    rows = db.execute(statement).all()
    return [
        {
            "id": reservation.id,
            "food_listing_id": reservation.food_listing_id,
            "listing_title": listing_title,
            "recipient_id": reservation.recipient_id,
            "quantity": reservation.quantity,
            "status": reservation.status,
            "recipient_message": reservation.recipient_message,
            "rejection_reason": reservation.rejection_reason,
            "reserved_at": reservation.reserved_at,
            "expires_at": reservation.expires_at,
            "collected_at": reservation.collected_at,
            "created_at": reservation.created_at,
            "updated_at": reservation.updated_at,
        }
        for reservation, listing_title in rows
    ]


def count_donor_reservations(
    db: Session,
    donor_id: int,
    status: ReservationStatus | None = None,
) -> int:
    statement = (
        select(func.count(FoodReservation.id))
        .join(FoodListing, FoodReservation.food_listing_id == FoodListing.id)
        .where(FoodListing.donor_id == donor_id)
    )

    if status is not None:
        statement = statement.where(FoodReservation.status == status)

    result = db.scalar(statement)
    return int(result or 0)


def get_donor_reservation_by_id(
    db: Session,
    reservation_id: int,
    donor_id: int,
) -> dict | None:
    statement = (
        select(FoodReservation, FoodListing.title.label("listing_title"))
        .join(FoodListing, FoodReservation.food_listing_id == FoodListing.id)
        .where(
            FoodReservation.id == reservation_id,
            FoodListing.donor_id == donor_id,
        )
    )
    row = db.execute(statement).first()
    if not row:
        return None
    reservation, listing_title = row
    return {
        "id": reservation.id,
        "food_listing_id": reservation.food_listing_id,
        "listing_title": listing_title,
        "recipient_id": reservation.recipient_id,
        "quantity": reservation.quantity,
        "status": reservation.status,
        "recipient_message": reservation.recipient_message,
        "rejection_reason": reservation.rejection_reason,
        "reserved_at": reservation.reserved_at,
        "expires_at": reservation.expires_at,
        "collected_at": reservation.collected_at,
        "created_at": reservation.created_at,
        "updated_at": reservation.updated_at,
    }

def get_recipient_reservation(
    db: Session,
    reservation_id: int,
    recipient_id: int,
) -> FoodReservation | None:
    return db.scalar(
        select(FoodReservation).where(
            FoodReservation.id == reservation_id,
            FoodReservation.recipient_id == recipient_id,
        )
    )

def get_recipient_reservations(db: Session,recipient_id: int,skip: int = 0,limit: int = 20,) -> list[FoodReservation]:
    return list(
        db.scalars(
            select(FoodReservation)
            .where(FoodReservation.recipient_id == recipient_id)
            .order_by(FoodReservation.created_at.desc())
            .offset(skip)
            .limit(limit)
        ).all()
    )


# Get all reservations for a food listing
def get_listing_reservations(db: Session,food_listing_id: int,) -> list[FoodReservation]:
    return list(
        db.scalars(
            select(FoodReservation)
            .where(
                FoodReservation.food_listing_id == food_listing_id
            )
            .order_by(FoodReservation.created_at.desc())
        ).all()
    )


# Calculate quantity currently reserved
def get_reserved_quantity(db: Session,food_listing_id: int,) -> int:
    result = db.scalar(
        select(func.coalesce(func.sum(FoodReservation.quantity), 0))
        .where(
            FoodReservation.food_listing_id == food_listing_id,
            FoodReservation.status.in_([
                ReservationStatus.PENDING,
                ReservationStatus.CONFIRMED,
            ]),
        )
    )

    return int(result or 0)


# Update an existing reservation
def update_reservation(db: Session,reservation: FoodReservation,) -> FoodReservation:
    db.add(reservation)
    db.flush()
    db.refresh(reservation)
    return reservation


def save_reservation_changes(
    db: Session,
    reservation: FoodReservation,
) -> FoodReservation:
    db.add(reservation)
    db.flush()
    return reservation


def save_listing_changes(
    db: Session,
    listing: FoodListing,
) -> FoodListing:
    db.add(listing)
    db.flush()
    return listing
