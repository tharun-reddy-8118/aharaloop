from fastapi import APIRouter, Depends, Query, status
from sqlalchemy.orm import Session

from app.api.v1.dependencies import get_current_user
from app.db.session import get_db
from app.models.user import User
from app.schemas.food_feedback import (
    FoodFeedbackCreate,
    FoodFeedbackResponse,
    FoodFeedbackUpdate,
)
from app.services import food_feedback_service

router = APIRouter(
    prefix="/food-feedback",
    tags=["Food Feedback"],
)


@router.post(
    "",
    response_model=FoodFeedbackResponse,
    status_code=status.HTTP_201_CREATED,
)
def create_feedback(
    payload: FoodFeedbackCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return food_feedback_service.create_feedback(
        db=db,
        current_user=current_user,
        payload=payload,
    )


@router.get(
    "/my",
    response_model=list[FoodFeedbackResponse],
)
def get_my_feedback(
    skip: int = Query(0, ge=0),
    limit: int = Query(20, ge=1, le=100),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return food_feedback_service.get_my_feedback(
        db=db,
        current_user=current_user,
        skip=skip,
        limit=limit,
    )


@router.get(
    "/listing/{listing_id}",
    response_model=list[FoodFeedbackResponse],
)
def get_listing_feedback(
    listing_id: int,
    skip: int = Query(0, ge=0),
    limit: int = Query(20, ge=1, le=100),
    db: Session = Depends(get_db),
):
    return food_feedback_service.get_listing_feedback(
        db=db,
        listing_id=listing_id,
        skip=skip,
        limit=limit,
    )


@router.patch(
    "/{feedback_id}",
    response_model=FoodFeedbackResponse,
)
def update_feedback(
    feedback_id: int,
    payload: FoodFeedbackUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return food_feedback_service.update_feedback(
        db=db,
        current_user=current_user,
        feedback_id=feedback_id,
        payload=payload,
    )


@router.delete(
    "/{feedback_id}",
)
def delete_feedback(
    feedback_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return food_feedback_service.delete_feedback(
        db=db,
        current_user=current_user,
        feedback_id=feedback_id,
    )

