
from fastapi import APIRouter, Depends, Query, status
from sqlalchemy.orm import Session

from app.db.session import get_db
from app.api.v1.dependencies import get_current_user

from app.models.user import User
from app.models.food_reservation import ReservationStatus

from app.schemas.food_reservation import (
    DonorFoodReservationListResponse,
    DonorFoodReservationResponse,
    FoodReservationCreate,
    FoodReservationReject,
    FoodReservationResponse,
)

from app.services import food_reservation_service


router = APIRouter(
    prefix="/food-reservations",
    tags=["Food Reservations"],
)


@router.post(
    "",
    response_model=FoodReservationResponse,
    status_code=status.HTTP_201_CREATED,
)
def create_reservation(
    payload: FoodReservationCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return food_reservation_service.create_reservation(
        db=db,
        current_user=current_user,
        payload=payload,
    )


@router.get(
    "/my",
    response_model=list[FoodReservationResponse],
)
def get_my_reservations(
    skip: int = Query(0, ge=0),
    limit: int = Query(20, ge=1, le=100),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return food_reservation_service.get_my_reservations(
        db=db,
        current_user=current_user,
        skip=skip,
        limit=limit,
    )


@router.get(
    "/donor",
    response_model=DonorFoodReservationListResponse,
)
def get_donor_reservations(
    status_filter: ReservationStatus | None = Query(default=None, alias="status"),
    skip: int = Query(0, ge=0),
    limit: int = Query(20, ge=1, le=100),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return food_reservation_service.get_donor_reservations(
        db=db,
        current_user=current_user,
        status_filter=status_filter,
        skip=skip,
        limit=limit,
    )


@router.get(
    "/donor/{reservation_id}",
    response_model=DonorFoodReservationResponse,
)
def get_donor_reservation(
    reservation_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return food_reservation_service.get_donor_reservation(
        db=db,
        current_user=current_user,
        reservation_id=reservation_id,
    )


@router.get(
    "/{reservation_id}",
    response_model=FoodReservationResponse,
)
def get_reservation(
    reservation_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return food_reservation_service.get_reservation(
        db=db,
        current_user=current_user,
        reservation_id=reservation_id,
    )


@router.patch(
    "/{reservation_id}/cancel",
    response_model=FoodReservationResponse,
)
def cancel_reservation(
    reservation_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return food_reservation_service.cancel_reservation(
        db=db,
        current_user=current_user,
        reservation_id=reservation_id,
    )


@router.patch(
    "/{reservation_id}/confirm",
    response_model=FoodReservationResponse,
)
def confirm_reservation(
    reservation_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return food_reservation_service.confirm_reservation(
        db=db,
        current_user=current_user,
        reservation_id=reservation_id,
    )


@router.patch(
    "/{reservation_id}/reject",
    response_model=FoodReservationResponse,
)
def reject_reservation(
    reservation_id: int,
    payload: FoodReservationReject,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return food_reservation_service.reject_reservation(
        db=db,
        current_user=current_user,
        reservation_id=reservation_id,
        payload=payload,
    )
