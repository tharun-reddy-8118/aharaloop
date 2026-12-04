from datetime import datetime
from pydantic import BaseModel, ConfigDict

from app.models.notification import (
    NotificationChannel,
    NotificationDeliveryStatus,
    NotificationType,
)


class NotificationResponse(BaseModel):
    id: int
    user_id: int
    notification_type: NotificationType
    channel: NotificationChannel
    title: str
    message: str
    data: dict | None
    delivery_status: NotificationDeliveryStatus
    is_read: bool
    read_at: datetime | None
    sent_at: datetime | None
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)


class UnreadCountResponse(BaseModel):
    unread_count: int

