from fastapi import APIRouter, Depends, Query, status
from sqlalchemy.orm import Session

from app.api.v1.dependencies import get_current_user
from app.db.session import get_db
from app.models.user import User
from app.schemas.food_distribution import FoodDonationCreate, FoodDonationResponse
from app.services import food_distribution_service

router = APIRouter(
    prefix="/food-donations",
    tags=["Food Donations"],
)


@router.post(
    "",
    response_model=FoodDonationResponse,
    status_code=status.HTTP_201_CREATED,
)
def create_donation(
    payload: FoodDonationCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return food_distribution_service.create_donation(
        db=db,
        current_user=current_user,
        payload=payload,
    )


@router.get(
    "",
    response_model=list[FoodDonationResponse],
)
def list_donations(
    skip: int = Query(0, ge=0),
    limit: int = Query(20, ge=1, le=100),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return food_distribution_service.list_donations(
        db=db,
        current_user=current_user,
        skip=skip,
        limit=limit,
    )


@router.get(
    "/{donation_id}",
    response_model=FoodDonationResponse,
)
def get_donation(
    donation_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return food_distribution_service.get_donation(
        db=db,
        current_user=current_user,
        donation_id=donation_id,
    )


@router.patch(
    "/{donation_id}/accept",
    response_model=FoodDonationResponse,
)
def accept_donation(
    donation_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return food_distribution_service.accept_donation(
        db=db,
        current_user=current_user,
        donation_id=donation_id,
    )

