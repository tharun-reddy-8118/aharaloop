from fastapi import APIRouter, Body, Depends, Query, status
from sqlalchemy.orm import Session

from app.api.v1.dependencies import get_current_user
from app.db.session import get_db
from app.models.user import User
from app.schemas.food_distribution import (
    FoodDistributionAssign,
    FoodDistributionComplete,
    FoodDistributionCreate,
    FoodDistributionResponse,
)
from app.services import food_distribution_service

router = APIRouter(
    prefix="/food-distributions",
    tags=["Food Distributions"],
)


@router.post(
    "",
    response_model=FoodDistributionResponse,
    status_code=status.HTTP_201_CREATED,
)
def create_distribution(
    payload: FoodDistributionCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return food_distribution_service.create_distribution(
        db=db,
        current_user=current_user,
        payload=payload,
    )


@router.get(
    "",
    response_model=list[FoodDistributionResponse],
)
def list_distributions(
    skip: int = Query(0, ge=0),
    limit: int = Query(20, ge=1, le=100),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return food_distribution_service.list_distributions(
        db=db,
        current_user=current_user,
        skip=skip,
        limit=limit,
    )


@router.get(
    "/{distribution_id}",
    response_model=FoodDistributionResponse,
)
def get_distribution(
    distribution_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return food_distribution_service.get_distribution(
        db=db,
        current_user=current_user,
        distribution_id=distribution_id,
    )


@router.patch(
    "/{distribution_id}/assign",
    response_model=FoodDistributionResponse,
)
def assign_volunteer(
    distribution_id: int,
    payload: FoodDistributionAssign,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return food_distribution_service.assign_volunteer(
        db=db,
        current_user=current_user,
        distribution_id=distribution_id,
        payload=payload,
    )


@router.patch(
    "/{distribution_id}/complete",
    response_model=FoodDistributionResponse,
)
def complete_distribution(
    distribution_id: int,
    payload: FoodDistributionComplete | None = Body(default=None),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return food_distribution_service.complete_distribution(
        db=db,
        current_user=current_user,
        distribution_id=distribution_id,
        payload=payload,
    )

