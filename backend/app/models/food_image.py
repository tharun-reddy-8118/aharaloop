
from sqlalchemy import (
    Boolean,
    ForeignKey,
    Integer,
    String,
    DateTime,
    func,
    Index,
)
from sqlalchemy.orm import Mapped, mapped_column

from app.db.base import Base


class FoodImage(Base):
    __tablename__ = "food_images"

    __table_args__ = (
        Index(
            "ix_food_images_listing_display",
            "food_listing_id",
            "display_order",
        ),
    )

    id: Mapped[int] = mapped_column(
        primary_key=True
    )

    food_listing_id: Mapped[int] = mapped_column(
        ForeignKey("food_listings.id", ondelete="CASCADE"),
        nullable=False
    )

    image_url: Mapped[str] = mapped_column(
        String(1000),
        nullable=False,
    )

    storage_key: Mapped[str | None] = mapped_column(
        String(500),
        nullable=True,
    )

    display_order: Mapped[int] = mapped_column(
        Integer,
        default=0,
        nullable=False,
    )

    is_primary: Mapped[bool] = mapped_column(
        Boolean,
        default=False,
        nullable=False,
    )

    created_at: Mapped[DateTime] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now(),
        nullable=False,
    )
