
import enum

from sqlalchemy import (
    DateTime,
    Enum,
    ForeignKey,
    Index,
    JSON,
    String,
    Text,
    func,
    Boolean
)
from sqlalchemy.orm import Mapped, mapped_column

from app.db.base import Base


class NotificationType(str, enum.Enum):
    FOOD_LISTING = "FOOD_LISTING"
    RESERVATION = "RESERVATION"
    DONATION = "DONATION"
    HANDOVER = "HANDOVER"
    VOLUNTEER = "VOLUNTEER"
    NGO = "NGO"
    FOOD_SAFETY = "FOOD_SAFETY"
    SYSTEM = "SYSTEM"


class NotificationChannel(str, enum.Enum):
    IN_APP = "IN_APP"
    PUSH = "PUSH"
    EMAIL = "EMAIL"
    SMS = "SMS"


class NotificationDeliveryStatus(str, enum.Enum):
    PENDING = "PENDING"
    SENT = "SENT"
    FAILED = "FAILED"


class Notification(Base):
    __tablename__ = "notifications"

    __table_args__ = (
        Index(
            "ix_notifications_user_read_created",
            "user_id",
            "is_read",
            "created_at",
        ),
    )

    id: Mapped[int] = mapped_column(primary_key=True)

    user_id: Mapped[int] = mapped_column(
        ForeignKey("users.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )

    notification_type: Mapped[NotificationType] = mapped_column(
        Enum(NotificationType, name="notification_type"),
        nullable=False,
    )

    channel: Mapped[NotificationChannel] = mapped_column(
        Enum(NotificationChannel, name="notification_channel"),
        default=NotificationChannel.IN_APP,
        nullable=False,
    )

    title: Mapped[str] = mapped_column(
        String(200),
        nullable=False,
    )

    message: Mapped[str] = mapped_column(
        Text,
        nullable=False,
    )

    # Optional navigation/context data, such as listing_id or reservation_id.
    data: Mapped[dict | None] = mapped_column(
        JSON,
        nullable=True,
    )

    delivery_status: Mapped[NotificationDeliveryStatus] = mapped_column(
            Enum(
                NotificationDeliveryStatus,
                name="notification_delivery_status",
            ),
            default=NotificationDeliveryStatus.PENDING,
            nullable=False,
            index=True,
        )

    is_read: Mapped[bool] = mapped_column(
            Boolean,
            default=False,
            nullable=False,
            index=True,
        )

    read_at: Mapped[DateTime | None] = mapped_column(
            DateTime(timezone=True),
            nullable=True,
        )

    sent_at: Mapped[DateTime | None] = mapped_column(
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
