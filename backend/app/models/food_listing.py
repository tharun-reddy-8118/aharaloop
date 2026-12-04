
import enum

from sqlalchemy import (
    Boolean,
    DateTime,
    Enum,
    ForeignKey,
    Index,
    Integer,
    JSON,
    String,
    Text,
    CheckConstraint,
    func,
)
from sqlalchemy.orm import Mapped, mapped_column
from geoalchemy2 import Geometry

from app.db.base import Base


# --------------------------------------------------
# ENUMS
# --------------------------------------------------

class FoodCategory(str, enum.Enum):
    COOKED_MEALS = "COOKED_MEALS"
    PACKAGED_FOOD = "PACKAGED_FOOD"
    FRUITS = "FRUITS"
    VEGETABLES = "VEGETABLES"
    BAKERY = "BAKERY"
    GROCERIES = "GROCERIES"
    OTHER = "OTHER"


class FoodListingStatus(str, enum.Enum):
    AVAILABLE = "AVAILABLE"
    RESERVED = "RESERVED"
    COLLECTED = "COLLECTED"
    EXPIRED = "EXPIRED"
    CANCELLED = "CANCELLED"


class DistributionMode(str, enum.Enum):
    DIRECT = "DIRECT"
    ASSISTED = "ASSISTED"
    BOTH = "BOTH"


class StorageType(str, enum.Enum):
    AMBIENT = "AMBIENT"
    REFRIGERATED = "REFRIGERATED"
    FROZEN = "FROZEN"


# --------------------------------------------------
# FOOD LISTING MODEL
# --------------------------------------------------

class FoodListing(Base):
    __tablename__ = "food_listings"

    __table_args__ = (
        CheckConstraint(
            "quantity > 0",
            name="ck_food_listings_quantity_positive",
        ),
        CheckConstraint(
            "available_until > available_from",
            name="ck_food_listings_valid_availability",
        ),
        CheckConstraint(
            "available_until <= expires_at",
            name="ck_food_listings_availability_before_expiry",
        ),
        Index(
            "ix_food_listings_category_status",
            "category",
            "status",
        ),
        Index(
            "ix_food_listings_available_until",
            "available_until",
        ),
    )

    # Primary key
    id: Mapped[int] = mapped_column(
        Integer,
        primary_key=True,
    )

    # Donor relationship
    donor_id: Mapped[int] = mapped_column(
        ForeignKey("users.id", ondelete="RESTRICT"),
        nullable=False,
        index=True,
    )

    # Basic food information
    title: Mapped[str] = mapped_column(
        String(150),
        nullable=False,
    )

    description: Mapped[str | None] = mapped_column(
        Text,
        nullable=True,
    )

    category: Mapped[FoodCategory] = mapped_column(
        Enum(FoodCategory, name="food_category"),
        nullable=False,
    )

    quantity: Mapped[int] = mapped_column(
        Integer,
        nullable=False,
    )

    quantity_unit: Mapped[str] = mapped_column(
        String(30),
        default="servings",
        nullable=False,
    )

    # Distribution preference
    distribution_mode: Mapped[DistributionMode] = mapped_column(
        Enum(DistributionMode, name="distribution_mode"),
        default=DistributionMode.BOTH,
        nullable=False,
    )

    # Listing lifecycle
    status: Mapped[FoodListingStatus] = mapped_column(
        Enum(FoodListingStatus, name="food_listing_status"),
        default=FoodListingStatus.AVAILABLE,
        nullable=False,
        index=True,
    )

    # Pickup location
    pickup_address: Mapped[str] = mapped_column(
        String(500),
        nullable=False,
    )

    pickup_location = mapped_column(
        Geometry(
            geometry_type="POINT",
            srid=4326,
        ),
        nullable=False,
    )

    # Preparation and collection windows
    prepared_at: Mapped[DateTime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
    )

    available_from: Mapped[DateTime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
    )

    available_until: Mapped[DateTime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
    )

    expires_at: Mapped[DateTime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
    )

    # Storage information
    storage_type: Mapped[StorageType] = mapped_column(
        Enum(StorageType, name="storage_type"),
        default=StorageType.AMBIENT,
        nullable=False,
    )

    # Food and dietary information
    allergen_info: Mapped[list[str]] = mapped_column(
        JSON,
        default=list,
        nullable=False,
    )

    is_vegetarian: Mapped[bool] = mapped_column(
        Boolean,
        nullable=False,
    )

    # Food safety verification
    food_safety_verified: Mapped[bool] = mapped_column(
        Boolean,
        default=False,
        nullable=False,
    )

    food_safety_verified_at: Mapped[DateTime | None] = mapped_column(
        DateTime(timezone=True),
        nullable=True,
    )

    # Audit timestamps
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
