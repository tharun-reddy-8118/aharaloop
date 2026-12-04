
import enum

from sqlalchemy import (
    CheckConstraint,
    DateTime,
    Enum,
    ForeignKey,
    Index,
    Integer,
    Text,
    func,
)
from sqlalchemy.orm import Mapped, mapped_column

from app.db.base import Base


class DonationStatus(str, enum.Enum):
    PENDING = "PENDING"
    ACCEPTED = "ACCEPTED"
    REJECTED = "REJECTED"
    READY_FOR_COLLECTION = "READY_FOR_COLLECTION"
    COLLECTED = "COLLECTED"
    DISTRIBUTED = "DISTRIBUTED"
    CANCELLED = "CANCELLED"


class FoodDonation(Base):
    __tablename__ = "food_donations"

    __table_args__ = (
        CheckConstraint(
            "quantity > 0",
            name="ck_food_donations_quantity_positive",
        ),
        Index(
            "ix_food_donations_listing_status",
            "food_listing_id",
            "status",
        ),
        Index(
            "ix_food_donations_ngo_created",
            "ngo_id",
            "created_at",
        ),
    )

    id: Mapped[int] = mapped_column(primary_key=True)

    food_listing_id: Mapped[int] = mapped_column(
        ForeignKey("food_listings.id", ondelete="RESTRICT"),
        nullable=False
    )

    ngo_id: Mapped[int] = mapped_column(
        ForeignKey("ngos.id", ondelete="RESTRICT"),
        nullable=False,
        index=True,
    )

    requested_by_id: Mapped[int] = mapped_column(
        ForeignKey("users.id", ondelete="RESTRICT"),
        nullable=False,
    )

    quantity: Mapped[int] = mapped_column(
        Integer,
        nullable=False,
    )

    status: Mapped[DonationStatus] = mapped_column(
        Enum(DonationStatus, name="donation_status"),
        default=DonationStatus.PENDING,
        nullable=False,
        index=True,
    )

    ngo_message: Mapped[str | None] = mapped_column(
        Text,
        nullable=True,
    )

    rejection_reason: Mapped[str | None] = mapped_column(
        Text,
        nullable=True,
    )

    accepted_at: Mapped[DateTime | None] = mapped_column(
        DateTime(timezone=True),
        nullable=True,
    )

    collected_at: Mapped[DateTime | None] = mapped_column(
        DateTime(timezone=True),
        nullable=True,
    )

    distributed_at: Mapped[DateTime | None] = mapped_column(
        DateTime(timezone=True),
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
