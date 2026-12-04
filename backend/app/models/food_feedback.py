
from sqlalchemy import (
    CheckConstraint,
    DateTime,
    ForeignKey,
    Integer,
    Text,
    func,
)
from sqlalchemy.orm import Mapped, mapped_column

from app.db.base import Base


class FoodFeedback(Base):
    __tablename__ = "food_feedback"

    __table_args__ = (
        CheckConstraint(
            "rating >= 1 AND rating <= 5",
            name="ck_food_feedback_rating_range",
        ),
    )

    id: Mapped[int] = mapped_column(primary_key=True)

    handover_id: Mapped[int] = mapped_column(
        ForeignKey("food_handovers.id", ondelete="RESTRICT"),
        nullable=False,
        unique=True,
    )

    food_listing_id: Mapped[int] = mapped_column(
        ForeignKey("food_listings.id", ondelete="RESTRICT"),
        nullable=False,
        index=True,
    )

    recipient_id: Mapped[int] = mapped_column(
        ForeignKey("users.id", ondelete="RESTRICT"),
        nullable=False,
        index=True,
    )

    rating: Mapped[int] = mapped_column(
        Integer,
        nullable=False,
    )

    comments: Mapped[str | None] = mapped_column(
        Text,
        nullable=True,
    )

    created_at: Mapped[DateTime] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now(),
        nullable=False,
    )
