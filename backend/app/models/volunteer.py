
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
    func,
)
from sqlalchemy.orm import Mapped, mapped_column
from geoalchemy2 import Geometry

from app.db.base import Base


class VolunteerVerificationStatus(str, enum.Enum):
    PENDING = "PENDING"
    VERIFIED = "VERIFIED"
    REJECTED = "REJECTED"
    SUSPENDED = "SUSPENDED"


class VolunteerAvailability(str, enum.Enum):
    AVAILABLE = "AVAILABLE"
    BUSY = "BUSY"
    UNAVAILABLE = "UNAVAILABLE"


class MembershipRole(str, enum.Enum):
    VOLUNTEER = "VOLUNTEER"
    COORDINATOR = "COORDINATOR"


class MembershipStatus(str, enum.Enum):
    PENDING = "PENDING"
    ACTIVE = "ACTIVE"
    REJECTED = "REJECTED"
    INACTIVE = "INACTIVE"


class Volunteer(Base):
    __tablename__ = "volunteers"

    __table_args__ = (

    )

    id: Mapped[int] = mapped_column(
        primary_key=True
    )

    user_id: Mapped[int] = mapped_column(
        ForeignKey("users.id", ondelete="RESTRICT"),
        unique=True,
        nullable=False,
    )

    # Volunteer profile
    bio: Mapped[str | None] = mapped_column(
        String(1000),
        nullable=True,
    )

    emergency_contact_name: Mapped[str | None] = mapped_column(
        String(120),
        nullable=True,
    )

    emergency_contact_phone: Mapped[str | None] = mapped_column(
        String(20),
        nullable=True,
    )

    # Skills and activities
    skills: Mapped[list[str]] = mapped_column(
        JSON,
        default=list,
        nullable=False,
    )

    preferred_activities: Mapped[list[str]] = mapped_column(
        JSON,
        default=list,
        nullable=False,
    )

    # Geographic information
    location = mapped_column(
        Geometry(
            geometry_type="POINT",
            srid=4326,
        ),
        nullable=True,
    )

    service_area = mapped_column(
        Geometry(
            geometry_type="MULTIPOLYGON",
            srid=4326,
        ),
        nullable=True,
    )

    preferred_travel_distance_km: Mapped[int] = mapped_column(
        Integer,
        default=10,
        nullable=False,
    )

    # Verification and availability
    verification_status: Mapped[VolunteerVerificationStatus] = mapped_column(
        Enum(
            VolunteerVerificationStatus,
            name="volunteer_verification_status",
        ),
        default=VolunteerVerificationStatus.PENDING,
        nullable=False,
        index=True,
    )

    availability: Mapped[VolunteerAvailability] = mapped_column(
        Enum(
            VolunteerAvailability,
            name="volunteer_availability",
        ),
        default=VolunteerAvailability.UNAVAILABLE,
        nullable=False,
        index=True,
    )

    is_active: Mapped[bool] = mapped_column(
        Boolean,
        default=True,
        nullable=False,
    )

    verified_at: Mapped[DateTime | None] = mapped_column(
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


class NGOVolunteerMembership(Base):
    __tablename__ = "ngo_volunteer_memberships"

    __table_args__ = (
        Index(
            "uq_ngo_volunteer_membership",
            "ngo_id",
            "volunteer_id",
            unique=True,
        ),
    )

    id: Mapped[int] = mapped_column(
        primary_key=True
    )

    ngo_id: Mapped[int] = mapped_column(
        ForeignKey("ngos.id", ondelete="RESTRICT"),
        nullable=False,
        index=True,
    )

    volunteer_id: Mapped[int] = mapped_column(
        ForeignKey("volunteers.id", ondelete="RESTRICT"),
        nullable=False,
        index=True,
    )

    role: Mapped[MembershipRole] = mapped_column(
        Enum(MembershipRole, name="membership_role"),
        default=MembershipRole.VOLUNTEER,
        nullable=False,
    )

    status: Mapped[MembershipStatus] = mapped_column(
        Enum(MembershipStatus, name="membership_status"),
        default=MembershipStatus.PENDING,
        nullable=False,
        index=True,
    )

    joined_at: Mapped[DateTime | None] = mapped_column(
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
