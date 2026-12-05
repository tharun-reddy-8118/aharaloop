
from datetime import datetime, timezone

from fastapi import HTTPException, status
from sqlalchemy.orm import Session

from app.api.v1.dependencies import get_user_capabilities
from app.core.capabilities import Capability
from app.models.notification import NotificationType
from app.models.user import User, UserRole
from app.models.food_listing import FoodListing, FoodListingStatus
from app.models.food_reservation import (
    FoodReservation,
    ReservationStatus,
)
from app.schemas.food_reservation import (
    FoodReservationCreate,
    FoodReservationReject,
)
from app.repositories import food_reservation_repository as reservation_repo
from app.services import notification_service


def validate_reservation_access(user: User):
    if Capability.CAN_RESERVE not in get_user_capabilities(user):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Your account does not have reserving capability enabled.",
        )


def get_owned_reservation(
    db: Session,
    reservation_id: int,
    recipient_id: int,
) -> FoodReservation:
    reservation = reservation_repo.get_recipient_reservation(
        db,
        reservation_id,
        recipient_id,
    )

    if not reservation:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Reservation not found.",
        )

    return reservation


def create_reservation(
    db: Session,
    current_user: User,
    payload: FoodReservationCreate,
):
    validate_reservation_access(current_user)

    with reservation_repo.reservation_transaction(db):

        listing = reservation_repo.get_listing_for_update(
            db,
            payload.food_listing_id,
        )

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

        if listing.available_from > now:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="Food listing is not available yet.",
            )

        if listing.available_until <= now or listing.expires_at <= now:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="Food listing has expired.",
            )

        reserved_quantity = reservation_repo.get_reserved_quantity(
            db,
            listing.id,
        )

        remaining_quantity = listing.quantity - reserved_quantity

        if payload.quantity > remaining_quantity:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail=f"Only {remaining_quantity} units are available.",
            )

        reservation = FoodReservation(
            food_listing_id=listing.id,
            recipient_id=current_user.id,
            quantity=payload.quantity,
            recipient_message=payload.recipient_message,
            status=ReservationStatus.PENDING,
        )

        created_reservation = reservation_repo.create_reservation(
            db,
            reservation,
        )

        if payload.quantity == remaining_quantity:
            listing.status = FoodListingStatus.RESERVED
            reservation_repo.save_listing_changes(db, listing)

        notification_service.send_internal_notification(
            db,
            user_id=listing.donor_id,
            notification_type=NotificationType.RESERVATION,
            title="New Surplus Claim Request",
            message=f"{current_user.full_name} requested {payload.quantity} {listing.quantity_unit} of '{listing.title}'.",
            data={"food_listing_id": listing.id, "reservation_id": created_reservation.id},
        )
        notification_service.send_internal_notification(
            db,
            user_id=current_user.id,
            notification_type=NotificationType.RESERVATION,
            title="Reservation Submitted",
            message=f"Claim #{created_reservation.id} for '{listing.title}' is waiting for donor confirmation.",
            data={"food_listing_id": listing.id, "reservation_id": created_reservation.id},
        )

    return created_reservation


def get_my_reservations(
    db: Session,
    current_user: User,
    skip: int = 0,
    limit: int = 20,
):
    validate_reservation_access(current_user)

    return reservation_repo.get_recipient_reservations(
        db,
        current_user.id,
        skip,
        limit,
    )


def get_reservation(
    db: Session,
    current_user: User,
    reservation_id: int,
):
    validate_reservation_access(current_user)

    return get_owned_reservation(
        db,
        reservation_id,
        current_user.id,
    )


def cancel_reservation(
    db: Session,
    current_user: User,
    reservation_id: int,
):
    validate_reservation_access(current_user)

    with reservation_repo.reservation_transaction(db):

        initial_reservation = get_owned_reservation(
            db,
            reservation_id,
            current_user.id,
        )

        listing = reservation_repo.get_listing_for_update(
            db,
            initial_reservation.food_listing_id,
        )

        if not listing:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Food listing not found.",
            )

        reservation = reservation_repo.get_reservation_for_update(
            db,
            reservation_id,
            listing.id,
        )

        if not reservation:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Reservation not found.",
            )

        if reservation.status not in (
            ReservationStatus.PENDING,
            ReservationStatus.CONFIRMED,
        ):
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="This reservation cannot be cancelled.",
            )

        reservation.status = ReservationStatus.CANCELLED

        reservation_repo.save_reservation_changes(
            db,
            reservation,
        )

        reserved_quantity = reservation_repo.get_reserved_quantity(
            db,
            listing.id,
        )

        remaining_quantity = listing.quantity - reserved_quantity

        if (
            listing.status == FoodListingStatus.RESERVED
            and remaining_quantity > 0
        ):
            listing.status = FoodListingStatus.AVAILABLE
            reservation_repo.save_listing_changes(db, listing)

        notification_service.send_internal_notification(
            db,
            user_id=listing.donor_id,
            notification_type=NotificationType.RESERVATION,
            title="Reservation Cancelled",
            message=f"A claim for {reservation.quantity} {listing.quantity_unit} of '{listing.title}' was cancelled.",
            data={"food_listing_id": listing.id, "reservation_id": reservation.id},
        )

    return reservation


def _get_locked_listing_and_reservation_for_donor(
    db: Session,
    reservation_id: int,
    donor_id: int,
) -> tuple[FoodListing, FoodReservation]:
    """Acquire listing lock first (matching recipient flow order), verify ownership, then lock reservation."""
    initial_reservation = reservation_repo.get_reservation_by_id(db, reservation_id)
    if not initial_reservation:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Reservation not found.",
        )

    listing = reservation_repo.get_listing_for_update(
        db,
        initial_reservation.food_listing_id,
    )
    if not listing:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Food listing not found.",
        )

    if listing.donor_id != donor_id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You do not have permission to manage reservations for this listing.",
        )

    reservation = reservation_repo.get_reservation_for_update(
        db,
        reservation_id,
        listing.id,
    )
    if not reservation:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Reservation not found.",
        )

    return listing, reservation


def get_donor_reservations(
    db: Session,
    current_user: User,
    status_filter: ReservationStatus | None = None,
    skip: int = 0,
    limit: int = 20,
) -> dict:
    items = reservation_repo.get_donor_reservations(
        db=db,
        donor_id=current_user.id,
        status=status_filter,
        skip=skip,
        limit=limit,
    )
    total = reservation_repo.count_donor_reservations(
        db=db,
        donor_id=current_user.id,
        status=status_filter,
    )
    return {
        "items": items,
        "total": total,
        "skip": skip,
        "limit": limit,
    }


def get_donor_reservation(
    db: Session,
    current_user: User,
    reservation_id: int,
) -> dict:
    reservation = reservation_repo.get_donor_reservation_by_id(
        db=db,
        reservation_id=reservation_id,
        donor_id=current_user.id,
    )
    if not reservation:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Reservation not found.",
        )
    return reservation


def confirm_reservation(
    db: Session,
    current_user: User,
    reservation_id: int,
) -> FoodReservation:
    with reservation_repo.reservation_transaction(db):
        listing, reservation = _get_locked_listing_and_reservation_for_donor(
            db,
            reservation_id,
            current_user.id,
        )

        if reservation.status != ReservationStatus.PENDING:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="Only pending reservations can be confirmed.",
            )

        reservation.status = ReservationStatus.CONFIRMED
        reservation_repo.save_reservation_changes(db, reservation)

        notification_service.send_internal_notification(
            db,
            user_id=reservation.recipient_id,
            notification_type=NotificationType.RESERVATION,
            title="Reservation Confirmed!",
            message=f"Your pickup claim for '{listing.title}' has been confirmed by the donor.",
            data={"food_listing_id": listing.id, "reservation_id": reservation.id},
        )

    return reservation


def reject_reservation(
    db: Session,
    current_user: User,
    reservation_id: int,
    payload: FoodReservationReject,
) -> FoodReservation:
    with reservation_repo.reservation_transaction(db):
        listing, reservation = _get_locked_listing_and_reservation_for_donor(
            db,
            reservation_id,
            current_user.id,
        )

        if reservation.status != ReservationStatus.PENDING:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="Only pending reservations can be rejected.",
            )

        reservation.status = ReservationStatus.REJECTED
        reservation.rejection_reason = payload.rejection_reason
        reservation_repo.save_reservation_changes(db, reservation)

        reserved_quantity = reservation_repo.get_reserved_quantity(
            db,
            listing.id,
        )
        remaining_quantity = listing.quantity - reserved_quantity

        if (
            listing.status == FoodListingStatus.RESERVED
            and remaining_quantity > 0
        ):
            listing.status = FoodListingStatus.AVAILABLE
            reservation_repo.save_listing_changes(db, listing)

        notification_service.send_internal_notification(
            db,
            user_id=reservation.recipient_id,
            notification_type=NotificationType.RESERVATION,
            title="Reservation Declined",
            message=f"Claim for '{listing.title}' was declined: {payload.rejection_reason}",
            data={"food_listing_id": listing.id, "reservation_id": reservation.id},
        )

    return reservation
