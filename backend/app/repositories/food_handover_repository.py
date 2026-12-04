from contextlib import contextmanager

from sqlalchemy import or_, select
from sqlalchemy.orm import Session

from app.models.food_donation import FoodDonation
from app.models.food_handover import FoodHandover
from app.models.food_listing import FoodListing
from app.models.food_reservation import FoodReservation


@contextmanager
def handover_transaction(db: Session):
    try:
        yield
        db.commit()
    except Exception:
        db.rollback()
        raise


def create_handover(db: Session, handover: FoodHandover) -> FoodHandover:
    db.add(handover)
    db.flush()
    return handover


def get_handover_by_id(db: Session, handover_id: int) -> FoodHandover | None:
    return db.scalar(select(FoodHandover).where(FoodHandover.id == handover_id))


def get_handover_for_update(db: Session, handover_id: int) -> FoodHandover | None:
    return db.scalar(
        select(FoodHandover)
        .where(FoodHandover.id == handover_id)
        .with_for_update()
        .execution_options(populate_existing=True)
    )


def get_handover_by_reservation_id(
    db: Session,
    reservation_id: int,
) -> FoodHandover | None:
    return db.scalar(
        select(FoodHandover).where(FoodHandover.reservation_id == reservation_id)
    )


def get_handover_by_donation_id(
    db: Session,
    donation_id: int,
) -> FoodHandover | None:
    return db.scalar(
        select(FoodHandover).where(FoodHandover.donation_id == donation_id)
    )


def get_user_handovers(
    db: Session,
    user_id: int,
    skip: int = 0,
    limit: int = 20,
) -> list[FoodHandover]:
    return list(
        db.scalars(
            select(FoodHandover)
            .where(
                or_(
                    FoodHandover.handed_over_by_id == user_id,
                    FoodHandover.collector_id == user_id,
                )
            )
            .order_by(FoodHandover.created_at.desc(), FoodHandover.id.desc())
            .offset(skip)
            .limit(limit)
        ).all()
    )


def get_listing_for_update(db: Session, listing_id: int) -> FoodListing | None:
    return db.scalar(
        select(FoodListing)
        .where(FoodListing.id == listing_id)
        .with_for_update()
        .execution_options(populate_existing=True)
    )


def get_reservation_for_update(
    db: Session,
    reservation_id: int,
) -> FoodReservation | None:
    return db.scalar(
        select(FoodReservation)
        .where(FoodReservation.id == reservation_id)
        .with_for_update()
        .execution_options(populate_existing=True)
    )


def get_donation_for_update(db: Session, donation_id: int) -> FoodDonation | None:
    return db.scalar(
        select(FoodDonation)
        .where(FoodDonation.id == donation_id)
        .with_for_update()
        .execution_options(populate_existing=True)
    )


def save_handover(db: Session, handover: FoodHandover) -> FoodHandover:
    db.add(handover)
    db.flush()
    return handover


def save_reservation(db: Session, reservation: FoodReservation) -> FoodReservation:
    db.add(reservation)
    db.flush()
    return reservation


def save_donation(db: Session, donation: FoodDonation) -> FoodDonation:
    db.add(donation)
    db.flush()
    return donation


def save_listing(db: Session, listing: FoodListing) -> FoodListing:
    db.add(listing)
    db.flush()
    return listing

