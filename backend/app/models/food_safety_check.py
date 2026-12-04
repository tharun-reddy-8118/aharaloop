
import enum

from sqlalchemy import (
    DateTime,
    Enum,
    ForeignKey,
    Index,
    String,
    Text,
    func,
)
from sqlalchemy.orm import Mapped, mapped_column

from app.db.base import Base


class FoodSafetyResult(str, enum.Enum):
    PENDING = "PENDING"
    APPROVED = "APPROVED"
    REJECTED = "REJECTED"


class FoodSafetyCheck(Base):
    __tablename__ = "food_safety_checks"

    __table_args__ = (
        Index(
            "ix_food_safety_listing_checked",
            "food_listing_id",
            "checked_at",
        ),
    )

    id: Mapped[int] = mapped_column(
        primary_key=True
    )

    food_listing_id: Mapped[int] = mapped_column(
        ForeignKey("food_listings.id", ondelete="CASCADE"),
        nullable=False
    )

    inspector_id: Mapped[int] = mapped_column(
        ForeignKey("users.id", ondelete="RESTRICT"),
        nullable=False,
        index=True,
    )

    result: Mapped[FoodSafetyResult] = mapped_column(
        Enum(FoodSafetyResult, name="food_safety_result"),
        default=FoodSafetyResult.PENDING,
        nullable=False,
    )

    inspection_notes: Mapped[str | None] = mapped_column(
        Text,
        nullable=True,
    )

    evidence_url: Mapped[str | None] = mapped_column(
        String(1000),
        nullable=True,
    )

    checked_at: Mapped[DateTime] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now(),
        nullable=False,
    )

    created_at: Mapped[DateTime] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now(),
        nullable=False,
    )
