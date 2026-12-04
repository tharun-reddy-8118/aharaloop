
import enum

from sqlalchemy import (
    CheckConstraint,
    DateTime,
    Enum,
    ForeignKey,
    Index,
    Integer,
    String,
    Text,
    func,
)
from sqlalchemy.orm import Mapped, mapped_column

from app.db.base import Base


class DistributionStatus(str, enum.Enum):
    PENDING = "PENDING"
    ASSIGNED = "ASSIGNED"
    DELIVERED = "DELIVERED"
    FAILED = "FAILED"
    CANCELLED = "CANCELLED"


class FoodDistribution(Base):
    __tablename__ = "food_distributions"

    __table_args__ = (
        CheckConstraint(
            "quantity > 0",
            name="ck_food_distributions_quantity_positive",
        ),
        Index(
            "ix_food_distributions_donation_status",
            "donation_id",
            "status",
        ),
        Index(
            "ix_food_distributions_recipient_created",
            "recipient_id",
            "created_at",
        ),
    )

    id: Mapped[int] = mapped_column(
        primary_key=True
    )

    donation_id: Mapped[int] = mapped_column(
        ForeignKey("food_donations.id", ondelete="RESTRICT"),
        nullable=False
    )

    recipient_id: Mapped[int] = mapped_column(
        ForeignKey("users.id", ondelete="RESTRICT"),
        nullable=False,
        index=True,
    )

    volunteer_id: Mapped[int | None] = mapped_column(
        ForeignKey("volunteers.id", ondelete="RESTRICT"),
        nullable=True,
        index=True,
    )

    # Keep the same quantity type as FoodDonation.
    quantity: Mapped[int] = mapped_column(
        Integer,
        nullable=False,
    )

    status: Mapped[DistributionStatus] = mapped_column(
        Enum(DistributionStatus, name="distribution_status"),
        default=DistributionStatus.PENDING,
        nullable=False,
        index=True,
    )

    recipient_notes: Mapped[str | None] = mapped_column(
        Text,
        nullable=True,
    )

    delivery_address: Mapped[str | None] = mapped_column(
        String(500),
        nullable=True,
    )

    proof_image_url: Mapped[str | None] = mapped_column(
        String(1000),
        nullable=True,
    )

    delivered_at: Mapped[DateTime | None] = mapped_column(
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
