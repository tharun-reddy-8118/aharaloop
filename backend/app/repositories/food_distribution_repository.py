from contextlib import contextmanager

from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session

from app.models.food_distribution import DistributionStatus, FoodDistribution
from app.models.food_donation import DonationStatus, FoodDonation
from app.models.food_listing import FoodListing
from app.models.ngo import NGO


@contextmanager
def distribution_transaction(db: Session):
    try:
        yield
        db.commit()
    except Exception:
        db.rollback()
        raise


def get_listing_for_update(db: Session, listing_id: int) -> FoodListing | None:
    return db.scalar(
        select(FoodListing)
        .where(FoodListing.id == listing_id)
        .with_for_update()
        .execution_options(populate_existing=True)
    )


def get_donated_quantity(db: Session, food_listing_id: int) -> int:
    result = db.scalar(
        select(func.coalesce(func.sum(FoodDonation.quantity), 0)).where(
            FoodDonation.food_listing_id == food_listing_id,
            FoodDonation.status.in_(
                [
                    DonationStatus.PENDING,
                    DonationStatus.ACCEPTED,
                    DonationStatus.READY_FOR_COLLECTION,
                    DonationStatus.COLLECTED,
                    DonationStatus.DISTRIBUTED,
                ]
            ),
        )
    )
    return int(result or 0)


def create_donation(db: Session, donation: FoodDonation) -> FoodDonation:
    db.add(donation)
    db.flush()
    return donation


def get_donation_by_id(db: Session, donation_id: int) -> FoodDonation | None:
    return db.scalar(select(FoodDonation).where(FoodDonation.id == donation_id))


def get_donation_for_update(db: Session, donation_id: int) -> FoodDonation | None:
    return db.scalar(
        select(FoodDonation)
        .where(FoodDonation.id == donation_id)
        .with_for_update()
        .execution_options(populate_existing=True)
    )


def list_donations_for_user(
    db: Session,
    user_id: int,
    is_admin: bool = False,
    skip: int = 0,
    limit: int = 20,
) -> list[FoodDonation]:
    if is_admin:
        stmt = select(FoodDonation)
    else:
        stmt = (
            select(FoodDonation)
            .join(FoodListing, FoodDonation.food_listing_id == FoodListing.id)
            .join(NGO, FoodDonation.ngo_id == NGO.id)
            .where(
                or_(
                    FoodDonation.requested_by_id == user_id,
                    FoodListing.donor_id == user_id,
                    NGO.primary_admin_id == user_id,
                )
            )
        )
    return list(
        db.scalars(
            stmt.order_by(FoodDonation.created_at.desc()).offset(skip).limit(limit)
        ).all()
    )


def save_donation(db: Session, donation: FoodDonation) -> FoodDonation:
    db.add(donation)
    db.flush()
    return donation


def save_listing(db: Session, listing: FoodListing) -> FoodListing:
    db.add(listing)
    db.flush()
    return listing


# --- Distributions ---

def get_distributed_quantity(db: Session, donation_id: int) -> int:
    result = db.scalar(
        select(func.coalesce(func.sum(FoodDistribution.quantity), 0)).where(
            FoodDistribution.donation_id == donation_id,
            FoodDistribution.status.in_(
                [
                    DistributionStatus.PENDING,
                    DistributionStatus.ASSIGNED,
                    DistributionStatus.DELIVERED,
                ]
            ),
        )
    )
    return int(result or 0)


def get_delivered_quantity(db: Session, donation_id: int) -> int:
    result = db.scalar(
        select(func.coalesce(func.sum(FoodDistribution.quantity), 0)).where(
            FoodDistribution.donation_id == donation_id,
            FoodDistribution.status == DistributionStatus.DELIVERED,
        )
    )
    return int(result or 0)


def create_distribution(
    db: Session,
    distribution: FoodDistribution,
) -> FoodDistribution:
    db.add(distribution)
    db.flush()
    return distribution


def get_distribution_by_id(
    db: Session,
    distribution_id: int,
) -> FoodDistribution | None:
    return db.scalar(
        select(FoodDistribution).where(FoodDistribution.id == distribution_id)
    )


def get_distribution_for_update(
    db: Session,
    distribution_id: int,
) -> FoodDistribution | None:
    return db.scalar(
        select(FoodDistribution)
        .where(FoodDistribution.id == distribution_id)
        .with_for_update()
        .execution_options(populate_existing=True)
    )


def list_distributions_for_user(
    db: Session,
    user_id: int,
    volunteer_id: int | None = None,
    is_admin: bool = False,
    skip: int = 0,
    limit: int = 20,
) -> list[FoodDistribution]:
    if is_admin:
        stmt = select(FoodDistribution)
    else:
        conditions = [FoodDistribution.recipient_id == user_id, NGO.primary_admin_id == user_id]
        if volunteer_id is not None:
            conditions.append(FoodDistribution.volunteer_id == volunteer_id)
        stmt = (
            select(FoodDistribution)
            .join(FoodDonation, FoodDistribution.donation_id == FoodDonation.id)
            .join(NGO, FoodDonation.ngo_id == NGO.id)
            .where(or_(*conditions))
        )
    return list(
        db.scalars(
            stmt.order_by(FoodDistribution.created_at.desc()).offset(skip).limit(limit)
        ).all()
    )


def save_distribution(
    db: Session,
    distribution: FoodDistribution,
) -> FoodDistribution:
    db.add(distribution)
    db.flush()
    return distribution

