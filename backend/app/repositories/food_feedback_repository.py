from contextlib import contextmanager

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models.food_feedback import FoodFeedback


@contextmanager
def feedback_transaction(db: Session):
    try:
        yield
        db.commit()
    except Exception:
        db.rollback()
        raise


def create_feedback(db: Session, feedback: FoodFeedback) -> FoodFeedback:
    db.add(feedback)
    db.flush()
    return feedback


def get_feedback_by_id(db: Session, feedback_id: int) -> FoodFeedback | None:
    return db.scalar(select(FoodFeedback).where(FoodFeedback.id == feedback_id))


def get_feedback_by_handover_id(
    db: Session,
    handover_id: int,
) -> FoodFeedback | None:
    return db.scalar(
        select(FoodFeedback).where(FoodFeedback.handover_id == handover_id)
    )


def get_recipient_feedback(
    db: Session,
    recipient_id: int,
    skip: int = 0,
    limit: int = 20,
) -> list[FoodFeedback]:
    return list(
        db.scalars(
            select(FoodFeedback)
            .where(FoodFeedback.recipient_id == recipient_id)
            .order_by(FoodFeedback.created_at.desc())
            .offset(skip)
            .limit(limit)
        ).all()
    )


def get_listing_feedback(
    db: Session,
    food_listing_id: int,
    skip: int = 0,
    limit: int = 20,
) -> list[FoodFeedback]:
    return list(
        db.scalars(
            select(FoodFeedback)
            .where(FoodFeedback.food_listing_id == food_listing_id)
            .order_by(FoodFeedback.created_at.desc())
            .offset(skip)
            .limit(limit)
        ).all()
    )


def save_feedback(db: Session, feedback: FoodFeedback) -> FoodFeedback:
    db.add(feedback)
    db.flush()
    return feedback


def delete_feedback(db: Session, feedback: FoodFeedback) -> None:
    db.delete(feedback)
    db.flush()

