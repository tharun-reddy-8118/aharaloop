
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


class FoodIssueType(str, enum.Enum):
    SPOILED = "SPOILED"
    EXPIRED = "EXPIRED"
    CONTAMINATED = "CONTAMINATED"
    DAMAGED_PACKAGING = "DAMAGED_PACKAGING"
    INCORRECT_LABEL = "INCORRECT_LABEL"
    ALLERGEN_CONCERN = "ALLERGEN_CONCERN"
    OTHER = "OTHER"


class FoodReportStatus(str, enum.Enum):
    OPEN = "OPEN"
    UNDER_REVIEW = "UNDER_REVIEW"
    RESOLVED = "RESOLVED"
    DISMISSED = "DISMISSED"


class FoodQualityReport(Base):
    __tablename__ = "food_quality_reports"

    __table_args__ = (
        Index(
            "ix_food_quality_reports_listing_status",
            "food_listing_id",
            "status",
        ),
    )

    id: Mapped[int] = mapped_column(primary_key=True)

    food_listing_id: Mapped[int] = mapped_column(
        ForeignKey("food_listings.id", ondelete="RESTRICT"),
        nullable=False
    )

    handover_id: Mapped[int | None] = mapped_column(
        ForeignKey("food_handovers.id", ondelete="RESTRICT"),
        nullable=True,
        index=True,
    )

    reported_by_id: Mapped[int] = mapped_column(
        ForeignKey("users.id", ondelete="RESTRICT"),
        nullable=False,
        index=True,
    )

    issue_type: Mapped[FoodIssueType] = mapped_column(
        Enum(FoodIssueType, name="food_issue_type"),
        nullable=False,
    )

    description: Mapped[str] = mapped_column(
        Text,
        nullable=False,
    )

    evidence_url: Mapped[str | None] = mapped_column(
        String(1000),
        nullable=True,
    )

    status: Mapped[FoodReportStatus] = mapped_column(
        Enum(FoodReportStatus, name="food_report_status"),
        default=FoodReportStatus.OPEN,
        nullable=False,
        index=True,
    )

    reviewed_by_id: Mapped[int | None] = mapped_column(
        ForeignKey("users.id", ondelete="RESTRICT"),
        nullable=True,
    )

    resolution_notes: Mapped[str | None] = mapped_column(
        Text,
        nullable=True,
    )

    resolved_at: Mapped[DateTime | None] = mapped_column(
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
