from datetime import datetime, timezone

from fastapi import HTTPException, status
from sqlalchemy.orm import Session

from app.models.food_distribution import DistributionStatus, FoodDistribution
from app.models.food_donation import DonationStatus, FoodDonation
from app.models.food_listing import DistributionMode, FoodListingStatus
from app.models.ngo import NGOVerificationStatus
from app.models.notification import NotificationType
from app.models.user import User, UserRole
from app.models.volunteer import MembershipStatus
from app.repositories import food_distribution_repository as dist_repo
from app.repositories import food_reservation_repository as res_repo
from app.repositories import ngo_repository as ngo_repo
from app.repositories import volunteer_repository as vol_repo
from app.schemas.food_distribution import (
    FoodDistributionAssign,
    FoodDistributionComplete,
    FoodDistributionCreate,
    FoodDonationCreate,
)
from app.services import notification_service


def create_donation(
    db: Session,
    current_user: User,
    payload: FoodDonationCreate,
) -> FoodDonation:
    with dist_repo.distribution_transaction(db):
        ngo = ngo_repo.get_ngo_by_id(db, payload.ngo_id)
        if not ngo:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="NGO not found.",
            )
        if ngo.primary_admin_id != current_user.id and current_user.role != UserRole.ADMIN:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Only the NGO administrator can request donations for this NGO.",
            )
        if ngo.verification_status != NGOVerificationStatus.VERIFIED:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="Only verified NGOs can request food donations.",
            )

        listing = dist_repo.get_listing_for_update(db, payload.food_listing_id)
        if not listing:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Food listing not found.",
            )

        now = datetime.now(timezone.utc)
        if listing.status != FoodListingStatus.AVAILABLE:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="Food listing is not available.",
            )
        if listing.distribution_mode == DistributionMode.DIRECT:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="This listing only supports direct distribution.",
            )
        if listing.available_until <= now or listing.expires_at <= now:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="Food listing has expired.",
            )

        reserved = res_repo.get_reserved_quantity(db, listing.id)
        donated = dist_repo.get_donated_quantity(db, listing.id)
        remaining = listing.quantity - reserved - donated
        if payload.quantity > remaining:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail=f"Only {remaining} units are available.",
            )

        donation = FoodDonation(
            food_listing_id=listing.id,
            ngo_id=ngo.id,
            requested_by_id=current_user.id,
            quantity=payload.quantity,
            ngo_message=payload.ngo_message,
            status=DonationStatus.PENDING,
        )
        created = dist_repo.create_donation(db, donation)
        notification_service.send_internal_notification(
            db,
            user_id=listing.donor_id,
            notification_type=NotificationType.DONATION,
            title="New NGO Donation Request",
            message=(
                f"{ngo.name} requested {payload.quantity} units of "
                f"'{listing.title}' for bulk distribution."
            ),
            data={"donation_id": created.id, "food_listing_id": listing.id, "ngo_id": ngo.id},
        )
        return created


def list_donations(
    db: Session,
    current_user: User,
    skip: int = 0,
    limit: int = 20,
) -> list[FoodDonation]:
    return dist_repo.list_donations_for_user(
        db=db,
        user_id=current_user.id,
        is_admin=current_user.role == UserRole.ADMIN,
        skip=skip,
        limit=limit,
    )


def get_donation(
    db: Session,
    current_user: User,
    donation_id: int,
) -> FoodDonation:
    donation = dist_repo.get_donation_by_id(db, donation_id)
    if not donation:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Food donation not found.",
        )

    ngo = ngo_repo.get_ngo_by_id(db, donation.ngo_id)
    listing = dist_repo.get_listing_for_update(db, donation.food_listing_id)
    is_owner = (
        current_user.role == UserRole.ADMIN
        or donation.requested_by_id == current_user.id
        or (ngo and ngo.primary_admin_id == current_user.id)
        or (listing and listing.donor_id == current_user.id)
    )
    if not is_owner:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You do not have permission to view this donation.",
        )
    return donation


def accept_donation(
    db: Session,
    current_user: User,
    donation_id: int,
) -> FoodDonation:
    now = datetime.now(timezone.utc)
    with dist_repo.distribution_transaction(db):
        initial = dist_repo.get_donation_by_id(db, donation_id)
        if not initial:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Food donation not found.",
            )

        listing = dist_repo.get_listing_for_update(db, initial.food_listing_id)
        if not listing:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Food listing not found.",
            )

        if listing.donor_id != current_user.id and current_user.role != UserRole.ADMIN:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Only the listing donor can accept this donation.",
            )

        donation = dist_repo.get_donation_for_update(db, donation_id)
        if not donation or donation.status != DonationStatus.PENDING:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="Only pending donations can be accepted.",
            )

        donation.status = DonationStatus.ACCEPTED
        donation.accepted_at = now
        dist_repo.save_donation(db, donation)

        reserved = res_repo.get_reserved_quantity(db, listing.id)
        donated = dist_repo.get_donated_quantity(db, listing.id)
        if listing.quantity - reserved - donated <= 0:
            listing.status = FoodListingStatus.RESERVED
            dist_repo.save_listing(db, listing)

        notification_service.send_internal_notification(
            db,
            user_id=donation.requested_by_id,
            notification_type=NotificationType.DONATION,
            title="NGO Donation Accepted",
            message=(
                f"Donor accepted your NGO request for {donation.quantity} units of "
                f"'{listing.title}'."
            ),
            data={"donation_id": donation.id, "food_listing_id": listing.id, "ngo_id": donation.ngo_id},
        )

        return donation


# --- Distributions ---

def create_distribution(
    db: Session,
    current_user: User,
    payload: FoodDistributionCreate,
) -> FoodDistribution:
    with dist_repo.distribution_transaction(db):
        donation = dist_repo.get_donation_for_update(db, payload.donation_id)
        if not donation:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Food donation not found.",
            )

        ngo = ngo_repo.get_ngo_by_id(db, donation.ngo_id)
        if not ngo or (
            ngo.primary_admin_id != current_user.id
            and current_user.role != UserRole.ADMIN
        ):
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Only the NGO administrator can create distributions for this donation.",
            )

        if donation.status not in {
            DonationStatus.ACCEPTED,
            DonationStatus.READY_FOR_COLLECTION,
            DonationStatus.COLLECTED,
        }:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="Donation must be accepted or collected before creating distributions.",
            )

        already_distributed = dist_repo.get_distributed_quantity(db, donation.id)
        remaining = donation.quantity - already_distributed
        if payload.quantity > remaining:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail=f"Only {remaining} units remain in this donation.",
            )

        distribution = FoodDistribution(
            donation_id=donation.id,
            recipient_id=payload.recipient_id,
            quantity=payload.quantity,
            recipient_notes=payload.recipient_notes,
            delivery_address=payload.delivery_address,
            status=DistributionStatus.PENDING,
        )
        created = dist_repo.create_distribution(db, distribution)
        if created.recipient_id:
            notification_service.send_internal_notification(
                db,
                user_id=created.recipient_id,
                notification_type=NotificationType.DONATION,
                title="Food Relief Scheduled",
                message=f"{ngo.name} scheduled {payload.quantity} units of relief delivery to your location.",
                data={"distribution_id": created.id, "donation_id": donation.id, "ngo_id": ngo.id},
            )
        return created


def list_distributions(
    db: Session,
    current_user: User,
    skip: int = 0,
    limit: int = 20,
) -> list[FoodDistribution]:
    volunteer = vol_repo.get_volunteer_by_user_id(db, current_user.id)
    return dist_repo.list_distributions_for_user(
        db=db,
        user_id=current_user.id,
        volunteer_id=volunteer.id if volunteer else None,
        is_admin=current_user.role == UserRole.ADMIN,
        skip=skip,
        limit=limit,
    )


def get_distribution(
    db: Session,
    current_user: User,
    distribution_id: int,
) -> FoodDistribution:
    distribution = dist_repo.get_distribution_by_id(db, distribution_id)
    if not distribution:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Food distribution not found.",
        )

    donation = dist_repo.get_donation_by_id(db, distribution.donation_id)
    ngo = ngo_repo.get_ngo_by_id(db, donation.ngo_id) if donation else None
    volunteer = vol_repo.get_volunteer_by_user_id(db, current_user.id)
    is_allowed = (
        current_user.role == UserRole.ADMIN
        or distribution.recipient_id == current_user.id
        or (ngo and ngo.primary_admin_id == current_user.id)
        or (volunteer and distribution.volunteer_id == volunteer.id)
    )
    if not is_allowed:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You do not have permission to view this distribution.",
        )
    return distribution


def assign_volunteer(
    db: Session,
    current_user: User,
    distribution_id: int,
    payload: FoodDistributionAssign,
) -> FoodDistribution:
    with dist_repo.distribution_transaction(db):
        distribution = dist_repo.get_distribution_for_update(db, distribution_id)
        if not distribution:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Food distribution not found.",
            )

        donation = dist_repo.get_donation_by_id(db, distribution.donation_id)
        ngo = ngo_repo.get_ngo_by_id(db, donation.ngo_id) if donation else None
        if not ngo or (
            ngo.primary_admin_id != current_user.id
            and current_user.role != UserRole.ADMIN
        ):
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Only the NGO administrator can assign volunteers.",
            )

        if distribution.status != DistributionStatus.PENDING:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="Only pending distributions can be assigned.",
            )

        membership = vol_repo.get_membership_by_ngo_and_volunteer(
            db, ngo.id, payload.volunteer_id
        )
        if not membership or membership.status != MembershipStatus.ACTIVE:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="Volunteer must have an active membership with this NGO.",
            )

        distribution.volunteer_id = payload.volunteer_id
        distribution.status = DistributionStatus.ASSIGNED
        saved = dist_repo.save_distribution(db, distribution)
        volunteer = vol_repo.get_volunteer_by_id(db, payload.volunteer_id)
        if volunteer:
            notification_service.send_internal_notification(
                db,
                user_id=volunteer.user_id,
                notification_type=NotificationType.VOLUNTEER,
                title="New Delivery Task Assigned",
                message=f"{ngo.name} assigned you to deliver {distribution.quantity} units.",
                data={"distribution_id": saved.id, "ngo_id": ngo.id},
            )
        return saved


def complete_distribution(
    db: Session,
    current_user: User,
    distribution_id: int,
    payload: FoodDistributionComplete | None = None,
) -> FoodDistribution:
    now = datetime.now(timezone.utc)
    with dist_repo.distribution_transaction(db):
        distribution = dist_repo.get_distribution_for_update(db, distribution_id)
        if not distribution:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Food distribution not found.",
            )

        donation = dist_repo.get_donation_for_update(db, distribution.donation_id)
        ngo = ngo_repo.get_ngo_by_id(db, donation.ngo_id) if donation else None
        volunteer = vol_repo.get_volunteer_by_user_id(db, current_user.id)

        is_allowed = (
            current_user.role == UserRole.ADMIN
            or (ngo and ngo.primary_admin_id == current_user.id)
            or (volunteer and distribution.volunteer_id == volunteer.id)
        )
        if not is_allowed:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="You do not have permission to complete this distribution.",
            )

        if distribution.status not in {
            DistributionStatus.PENDING,
            DistributionStatus.ASSIGNED,
        }:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="Distribution cannot be completed in its current state.",
            )

        distribution.status = DistributionStatus.DELIVERED
        distribution.delivered_at = now
        if payload:
            if payload.proof_image_url is not None:
                distribution.proof_image_url = payload.proof_image_url
            if payload.recipient_notes is not None:
                distribution.recipient_notes = payload.recipient_notes

        dist_repo.save_distribution(db, distribution)

        if donation and dist_repo.get_delivered_quantity(db, donation.id) >= donation.quantity:
            donation.status = DonationStatus.DISTRIBUTED
            donation.distributed_at = now
            dist_repo.save_donation(db, donation)

        if distribution.recipient_id:
            notification_service.send_internal_notification(
                db,
                user_id=distribution.recipient_id,
                notification_type=NotificationType.DONATION,
                title="Relief Delivery Completed",
                message=f"Delivery of {distribution.quantity} units has been completed.",
                data={"distribution_id": distribution.id},
            )
        if ngo and ngo.primary_admin_id != current_user.id:
            notification_service.send_internal_notification(
                db,
                user_id=ngo.primary_admin_id,
                notification_type=NotificationType.VOLUNTEER,
                title="Distribution Completed",
                message=f"Distribution #{distribution.id} ({distribution.quantity} units) is delivered.",
                data={"distribution_id": distribution.id, "ngo_id": ngo.id},
            )

        return distribution

