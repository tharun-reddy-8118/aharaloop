from fastapi import HTTPException, status
from sqlalchemy.orm import Session

from app.models.food_feedback import FoodFeedback
from app.models.food_handover import HandoverStatus
from app.models.user import User, UserRole
from app.repositories import food_feedback_repository as fb_repo
from app.repositories import food_handover_repository as handover_repo
from app.repositories import food_reservation_repository as res_repo
from app.schemas.food_feedback import FoodFeedbackCreate, FoodFeedbackUpdate


def create_feedback(
    db: Session,
    current_user: User,
    payload: FoodFeedbackCreate,
) -> FoodFeedback:
    with fb_repo.feedback_transaction(db):
        handover = handover_repo.get_handover_by_id(db, payload.handover_id)
        if not handover:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Handover not found.",
            )
        if handover.status != HandoverStatus.COMPLETED:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="Feedback can only be submitted after handover completion.",
            )

        is_participant = handover.collector_id == current_user.id
        if not is_participant and handover.reservation_id is not None:
            reservation = res_repo.get_reservation_by_id(db, handover.reservation_id)
            if reservation and reservation.recipient_id == current_user.id:
                is_participant = True

        if not is_participant and current_user.role != UserRole.ADMIN:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Only the recipient of this handover can submit feedback.",
            )

        if fb_repo.get_feedback_by_handover_id(db, handover.id):
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="Feedback has already been submitted for this handover.",
            )

        feedback = FoodFeedback(
            handover_id=handover.id,
            food_listing_id=handover.food_listing_id,
            recipient_id=current_user.id,
            rating=payload.rating,
            comments=payload.comments,
        )
        return fb_repo.create_feedback(db, feedback)


def get_my_feedback(
    db: Session,
    current_user: User,
    skip: int = 0,
    limit: int = 20,
) -> list[FoodFeedback]:
    return fb_repo.get_recipient_feedback(
        db=db,
        recipient_id=current_user.id,
        skip=skip,
        limit=limit,
    )


def get_listing_feedback(
    db: Session,
    listing_id: int,
    skip: int = 0,
    limit: int = 20,
) -> list[FoodFeedback]:
    return fb_repo.get_listing_feedback(
        db=db,
        food_listing_id=listing_id,
        skip=skip,
        limit=limit,
    )


def update_feedback(
    db: Session,
    current_user: User,
    feedback_id: int,
    payload: FoodFeedbackUpdate,
) -> FoodFeedback:
    with fb_repo.feedback_transaction(db):
        feedback = fb_repo.get_feedback_by_id(db, feedback_id)
        if not feedback:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Feedback not found.",
            )
        if feedback.recipient_id != current_user.id and current_user.role != UserRole.ADMIN:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="You do not have permission to update this feedback.",
            )

        if payload.rating is not None:
            feedback.rating = payload.rating
        if payload.comments is not None:
            feedback.comments = payload.comments

        return fb_repo.save_feedback(db, feedback)


def delete_feedback(
    db: Session,
    current_user: User,
    feedback_id: int,
) -> dict:
    with fb_repo.feedback_transaction(db):
        feedback = fb_repo.get_feedback_by_id(db, feedback_id)
        if not feedback:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Feedback not found.",
            )
        if feedback.recipient_id != current_user.id and current_user.role != UserRole.ADMIN:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="You do not have permission to delete this feedback.",
            )
        fb_repo.delete_feedback(db, feedback)
    return {"detail": "Feedback deleted."}

