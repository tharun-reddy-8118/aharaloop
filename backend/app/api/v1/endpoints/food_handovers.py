from fastapi import APIRouter, Body, Depends, Query, status
from sqlalchemy.orm import Session

from app.api.v1.dependencies import get_current_user
from app.db.session import get_db
from app.models.user import User
from app.schemas.food_handover import (
    FoodHandoverComplete,
    FoodHandoverCreate,
    FoodHandoverResponse,
    FoodHandoverVerify,
)
from app.services import food_handover_service

router = APIRouter(
    prefix="/food-handovers",
    tags=["Food Handovers"],
)


@router.post(
    "",
    response_model=FoodHandoverResponse,
    status_code=status.HTTP_201_CREATED,
)
def initiate_handover(
    payload: FoodHandoverCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return food_handover_service.initiate_handover(
        db=db,
        current_user=current_user,
        payload=payload,
    )


@router.get(
    "/my",
    response_model=list[FoodHandoverResponse],
)
def get_my_handovers(
    skip: int = Query(0, ge=0),
    limit: int = Query(20, ge=1, le=100),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return food_handover_service.get_my_handovers(
        db=db,
        current_user=current_user,
        skip=skip,
        limit=limit,
    )


@router.get(
    "/{handover_id}",
    response_model=FoodHandoverResponse,
)
def get_handover(
    handover_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return food_handover_service.get_handover(
        db=db,
        current_user=current_user,
        handover_id=handover_id,
    )


@router.patch(
    "/{handover_id}/verify",
    response_model=FoodHandoverResponse,
)
def verify_handover(
    handover_id: int,
    payload: FoodHandoverVerify,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return food_handover_service.verify_handover(
        db=db,
        current_user=current_user,
        handover_id=handover_id,
        payload=payload,
    )


@router.patch(
    "/{handover_id}/complete",
    response_model=FoodHandoverResponse,
)
def complete_handover(
    handover_id: int,
    payload: FoodHandoverComplete | None = Body(default=None),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return food_handover_service.complete_handover(
        db=db,
        current_user=current_user,
        handover_id=handover_id,
        payload=payload,
    )

