from datetime import datetime, timezone

from fastapi import HTTPException, status
from sqlalchemy.orm import Session

from app.models.notification import (
    Notification,
    NotificationChannel,
    NotificationDeliveryStatus,
    NotificationType,
)
from app.models.user import User
from app.repositories import notification_repository as notif_repo


def send_internal_notification(
    db: Session,
    user_id: int,
    notification_type: NotificationType,
    title: str,
    message: str,
    data: dict | None = None,
) -> Notification:
    """Create an in-app notification within the caller's transaction or standalone."""
    now = datetime.now(timezone.utc)
    notif = Notification(
        user_id=user_id,
        notification_type=notification_type,
        channel=NotificationChannel.IN_APP,
        title=title[:200],
        message=message,
        data=data,
        delivery_status=NotificationDeliveryStatus.SENT,
        sent_at=now,
        is_read=False,
    )
    return notif_repo.create_notification(db, notif)


def list_my_notifications(
    db: Session,
    current_user: User,
    unread_only: bool = False,
    skip: int = 0,
    limit: int = 20,
) -> list[Notification]:
    return notif_repo.get_user_notifications(
        db=db,
        user_id=current_user.id,
        unread_only=unread_only,
        skip=skip,
        limit=limit,
    )


def get_unread_count(db: Session, current_user: User) -> dict:
    count = notif_repo.count_unread_notifications(db, current_user.id)
    return {"unread_count": count}


def mark_as_read(
    db: Session,
    current_user: User,
    notification_id: int,
) -> Notification:
    with notif_repo.notification_transaction(db):
        notif = notif_repo.get_notification_by_id(db, notification_id)
        if not notif:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Notification not found.",
            )
        if notif.user_id != current_user.id:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="You do not have permission to modify this notification.",
            )
        if not notif.is_read:
            notif.is_read = True
            notif.read_at = datetime.now(timezone.utc)
            notif_repo.save_notification(db, notif)
        return notif


def mark_all_as_read(db: Session, current_user: User) -> dict:
    with notif_repo.notification_transaction(db):
        updated = notif_repo.mark_all_as_read(db, current_user.id)
    return {"updated_count": updated}


def delete_notification(
    db: Session,
    current_user: User,
    notification_id: int,
) -> dict:
    with notif_repo.notification_transaction(db):
        notif = notif_repo.get_notification_by_id(db, notification_id)
        if not notif:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Notification not found.",
            )
        if notif.user_id != current_user.id:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="You do not have permission to delete this notification.",
            )
        notif_repo.delete_notification(db, notif)
    return {"detail": "Notification deleted."}

