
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
from sqlalchemy import CheckConstraint

from app.db.base import Base


class HandoverType(str, enum.Enum):
    DIRECT = "DIRECT"
    NGO_COLLECTION = "NGO_COLLECTION"
    VOLUNTEER_DELIVERY = "VOLUNTEER_DELIVERY"


class HandoverStatus(str, enum.Enum):
    PENDING = "PENDING"
    IN_PROGRESS = "IN_PROGRESS"
    COMPLETED = "COMPLETED"
    FAILED = "FAILED"
    CANCELLED = "CANCELLED"


class FoodHandover(Base):
    __tablename__ = "food_handovers"

    __table_args__ = (
        CheckConstraint(
            """
            (
                reservation_id IS NOT NULL
                AND donation_id IS NULL
            )
            OR
            (
                reservation_id IS NULL
                AND donation_id IS NOT NULL
            )
            """,
            name="ck_food_handovers_single_source",
        ),
        Index(
            "ix_food_handovers_listing_status",
            "food_listing_id",
            "status",
        ),
        Index(
            "ix_food_handovers_collector",
            "collector_id",
            ),
    )

    id: Mapped[int] = mapped_column(primary_key=True)

    food_listing_id: Mapped[int] = mapped_column(
        ForeignKey("food_listings.id", ondelete="RESTRICT"),
        nullable=False,
        index=True,
    )

    reservation_id: Mapped[int | None] = mapped_column(
        ForeignKey("food_reservations.id", ondelete="RESTRICT"),
        nullable=True,
        unique=True,
    )

    donation_id: Mapped[int | None] = mapped_column(
        ForeignKey("food_donations.id", ondelete="RESTRICT"),
        nullable=True,
        unique=True,
    )

    handover_type: Mapped[HandoverType] = mapped_column(
        Enum(HandoverType, name="handover_type"),
        nullable=False,
    )

    status: Mapped[HandoverStatus] = mapped_column(
        Enum(HandoverStatus, name="handover_status"),
        default=HandoverStatus.PENDING,
        nullable=False,
        index=True,
    )

    collector_id: Mapped[int | None] = mapped_column(
        ForeignKey("users.id", ondelete="RESTRICT"),
        nullable=True,
    )

    handed_over_by_id: Mapped[int] = mapped_column(
        ForeignKey("users.id", ondelete="RESTRICT"),
        nullable=False,
    )

    received_by_name: Mapped[str | None] = mapped_column(
        String(150),
        nullable=True,
    )

    received_by_phone: Mapped[str | None] = mapped_column(
        String(20),
        nullable=True,
    )

    handover_notes: Mapped[str | None] = mapped_column(
        Text,
        nullable=True,
    )

    proof_image_url: Mapped[str | None] = mapped_column(
        String(1000),
        nullable=True,
    )

    started_at: Mapped[DateTime | None] = mapped_column(
        DateTime(timezone=True),
        nullable=True,
    )

    completed_at: Mapped[DateTime | None] = mapped_column(
        DateTime(timezone=True),
        nullable=True,
    )

    failure_reason: Mapped[str | None] = mapped_column(
        Text,
        nullable=True,
    )

    created_at: Mapped[DateTime] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now(),
        nullable=False,
    )

    updated_at: Mapped[DateTime] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now(),
        onupdate=func.now(),
        nullable=False,
    )
