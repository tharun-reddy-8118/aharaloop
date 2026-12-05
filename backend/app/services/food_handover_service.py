from datetime import datetime, timezone

from fastapi import HTTPException, status
from sqlalchemy.orm import Session

from app.models.food_donation import DonationStatus
from app.models.food_handover import FoodHandover, HandoverStatus, HandoverType
from app.models.food_listing import FoodListingStatus
from app.models.food_reservation import ReservationStatus
from app.models.notification import NotificationType
from app.models.user import User, UserRole
from app.repositories import food_handover_repository as handover_repo
from app.repositories import food_reservation_repository as reservation_repo
from app.schemas.food_handover import (
    FoodHandoverComplete,
    FoodHandoverCreate,
    FoodHandoverVerify,
)
from app.services import notification_service


def _ensure_participant_or_admin(handover: FoodHandover, current_user: User) -> None:
    if (
        current_user.role != UserRole.ADMIN
        and current_user.id not in {handover.handed_over_by_id, handover.collector_id}
    ):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You do not have permission to access or update this handover.",
        )


def initiate_handover(
    db: Session,
    current_user: User,
    payload: FoodHandoverCreate,
) -> FoodHandover:
    now = datetime.now(timezone.utc)

    with handover_repo.handover_transaction(db):
        if payload.reservation_id is not None:
            if handover_repo.get_handover_by_reservation_id(db, payload.reservation_id):
                raise HTTPException(
                    status_code=status.HTTP_409_CONFLICT,
                    detail="Handover already exists for this reservation.",
                )

            reservation = handover_repo.get_reservation_for_update(
                db,
                payload.reservation_id,
            )
            if not reservation:
                raise HTTPException(
                    status_code=status.HTTP_404_NOT_FOUND,
                    detail="Reservation not found.",
                )

            listing = handover_repo.get_listing_for_update(
                db,
                reservation.food_listing_id,
            )
            if not listing:
                raise HTTPException(
                    status_code=status.HTTP_404_NOT_FOUND,
                    detail="Food listing not found.",
                )

            if listing.donor_id != current_user.id and current_user.role != UserRole.ADMIN:
                raise HTTPException(
                    status_code=status.HTTP_403_FORBIDDEN,
                    detail="Only the listing donor or an admin can initiate handover.",
                )

            if reservation.status != ReservationStatus.CONFIRMED:
                raise HTTPException(
                    status_code=status.HTTP_409_CONFLICT,
                    detail="Only confirmed reservations can initiate handover.",
                )

            collector_id = payload.collector_id or reservation.recipient_id
            handover = FoodHandover(
                food_listing_id=listing.id,
                reservation_id=reservation.id,
                donation_id=None,
                handover_type=payload.handover_type,
                status=HandoverStatus.PENDING,
                collector_id=collector_id,
                handed_over_by_id=current_user.id,
                handover_notes=payload.handover_notes,
                started_at=now,
            )
        else:
            if handover_repo.get_handover_by_donation_id(db, payload.donation_id):
                raise HTTPException(
                    status_code=status.HTTP_409_CONFLICT,
                    detail="Handover already exists for this donation.",
                )

            donation = handover_repo.get_donation_for_update(db, payload.donation_id)
            if not donation:
                raise HTTPException(
                    status_code=status.HTTP_404_NOT_FOUND,
                    detail="Food donation not found.",
                )

            listing = handover_repo.get_listing_for_update(
                db,
                donation.food_listing_id,
            )
            if not listing:
                raise HTTPException(
                    status_code=status.HTTP_404_NOT_FOUND,
                    detail="Food listing not found.",
                )

            if listing.donor_id != current_user.id and current_user.role != UserRole.ADMIN:
                raise HTTPException(
                    status_code=status.HTTP_403_FORBIDDEN,
                    detail="Only the listing donor or an admin can initiate handover.",
                )

            if donation.status not in {
                DonationStatus.ACCEPTED,
                DonationStatus.READY_FOR_COLLECTION,
            }:
                raise HTTPException(
                    status_code=status.HTTP_409_CONFLICT,
                    detail="Donation must be accepted or ready for collection.",
                )

            handover = FoodHandover(
                food_listing_id=listing.id,
                reservation_id=None,
                donation_id=donation.id,
                handover_type=payload.handover_type,
                status=HandoverStatus.PENDING,
                collector_id=payload.collector_id or donation.requested_by_id,
                handed_over_by_id=current_user.id,
                handover_notes=payload.handover_notes,
                started_at=now,
            )

        created = handover_repo.create_handover(db, handover)
        if created.collector_id:
            notification_service.send_internal_notification(
                db,
                user_id=created.collector_id,
                notification_type=NotificationType.HANDOVER,
                title="Pickup Handover Initiated",
                message=f"Handover #{created.id} for '{listing.title}' is ready. Open Activity to verify pickup.",
                data={"food_listing_id": listing.id, "handover_id": created.id},
            )

    return created


def get_my_handovers(
    db: Session,
    current_user: User,
    skip: int = 0,
    limit: int = 20,
) -> list[FoodHandover]:
    return handover_repo.get_user_handovers(
        db=db,
        user_id=current_user.id,
        skip=skip,
        limit=limit,
    )


def get_handover(
    db: Session,
    current_user: User,
    handover_id: int,
) -> FoodHandover:
    handover = handover_repo.get_handover_by_id(db, handover_id)
    if not handover:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Handover not found.",
        )
    _ensure_participant_or_admin(handover, current_user)
    return handover


def verify_handover(
    db: Session,
    current_user: User,
    handover_id: int,
    payload: FoodHandoverVerify,
) -> FoodHandover:
    with handover_repo.handover_transaction(db):
        handover = handover_repo.get_handover_for_update(db, handover_id)
        if not handover:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Handover not found.",
            )

        _ensure_participant_or_admin(handover, current_user)

        if handover.status != HandoverStatus.PENDING:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="Only pending handovers can be verified.",
            )

        handover.status = HandoverStatus.IN_PROGRESS
        if payload.received_by_name is not None:
            handover.received_by_name = payload.received_by_name
        if payload.received_by_phone is not None:
            handover.received_by_phone = payload.received_by_phone
        if payload.handover_notes is not None:
            handover.handover_notes = payload.handover_notes
        if payload.proof_image_url is not None:
            handover.proof_image_url = payload.proof_image_url

        handover_repo.save_handover(db, handover)
        notification_service.send_internal_notification(
            db,
            user_id=handover.handed_over_by_id,
            notification_type=NotificationType.HANDOVER,
            title="Handover Verified",
            message=f"Handover #{handover.id} was verified and is ready to mark completed.",
            data={"food_listing_id": handover.food_listing_id, "handover_id": handover.id},
        )

    return handover


def complete_handover(
    db: Session,
    current_user: User,
    handover_id: int,
    payload: FoodHandoverComplete | None = None,
) -> FoodHandover:
    now = datetime.now(timezone.utc)

    with handover_repo.handover_transaction(db):
        handover = handover_repo.get_handover_for_update(db, handover_id)
        if not handover:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Handover not found.",
            )

        _ensure_participant_or_admin(handover, current_user)

        if handover.status == HandoverStatus.COMPLETED:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="Handover is already completed.",
            )

        if handover.status != HandoverStatus.IN_PROGRESS:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="Handover must be verified before completion.",
            )

        listing = handover_repo.get_listing_for_update(db, handover.food_listing_id)
        if not listing:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Food listing not found.",
            )

        handover.status = HandoverStatus.COMPLETED
        handover.completed_at = now
        if payload:
            if payload.handover_notes is not None:
                handover.handover_notes = payload.handover_notes
            if payload.proof_image_url is not None:
                handover.proof_image_url = payload.proof_image_url

        handover_repo.save_handover(db, handover)

        if handover.reservation_id is not None:
            reservation = handover_repo.get_reservation_for_update(
                db,
                handover.reservation_id,
            )
            if reservation:
                reservation.status = ReservationStatus.COLLECTED
                reservation.collected_at = now
                handover_repo.save_reservation(db, reservation)

                remaining_active = reservation_repo.get_reserved_quantity(
                    db,
                    listing.id,
                )
                if (
                    listing.status == FoodListingStatus.RESERVED
                    and remaining_active == 0
                ):
                    listing.status = FoodListingStatus.COLLECTED
                    handover_repo.save_listing(db, listing)

        elif handover.donation_id is not None:
            donation = handover_repo.get_donation_for_update(db, handover.donation_id)
            if donation:
                donation.status = DonationStatus.COLLECTED
                donation.collected_at = now
                handover_repo.save_donation(db, donation)

        notify_ids = {handover.handed_over_by_id}
        if handover.collector_id:
            notify_ids.add(handover.collector_id)
        for uid in notify_ids:
            notification_service.send_internal_notification(
                db,
                user_id=uid,
                notification_type=NotificationType.HANDOVER,
                title="Food Rescue Completed!",
                message=f"Handover #{handover.id} for '{listing.title}' has been completed.",
                data={"food_listing_id": listing.id, "handover_id": handover.id},
            )

    return handover

