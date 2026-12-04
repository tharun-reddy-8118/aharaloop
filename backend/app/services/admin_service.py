from fastapi import HTTPException, status
from sqlalchemy.orm import Session

from app.models.food_quality_report import FoodReportStatus
from app.models.user import AccountStatus, User, UserRole
from app.repositories import admin_repository as admin_repo
from app.repositories import food_safety_repository as safety_repo
from app.repositories import ngo_repository as ngo_repo
from app.repositories import volunteer_repository as vol_repo
from app.schemas.admin import AdminUserStatusUpdate
from app.services import audit_log_service


def get_dashboard(db: Session) -> dict:
    return admin_repo.get_dashboard_counts(db)


def list_users(
    db: Session,
    role: UserRole | None = None,
    account_status: AccountStatus | None = None,
    search: str | None = None,
    skip: int = 0,
    limit: int = 20,
) -> list[User]:
    return admin_repo.list_users(
        db=db,
        role=role,
        account_status=account_status,
        search=search,
        skip=skip,
        limit=limit,
    )


def update_user_status(
    db: Session,
    current_admin: User,
    user_id: int,
    payload: AdminUserStatusUpdate,
) -> User:
    with admin_repo.admin_transaction(db):
        user = admin_repo.get_user_for_update(db, user_id)
        if not user:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="User not found.",
            )

        old_values = {
            "account_status": user.account_status.value,
            "is_active": user.is_active,
        }

        user.account_status = payload.account_status
        if payload.is_active is not None:
            user.is_active = payload.is_active
        elif payload.account_status in {
            AccountStatus.SUSPENDED,
            AccountStatus.DEACTIVATED,
        }:
            user.is_active = False
        elif payload.account_status == AccountStatus.ACTIVE:
            user.is_active = True

        admin_repo.save_user(db, user)

        audit_log_service.record_audit_event(
            db,
            actor_id=current_admin.id,
            action="ADMIN_UPDATE_USER_STATUS",
            entity_type="user",
            entity_id=user.id,
            description=f"Updated user status to {user.account_status.value}",
            old_values=old_values,
            new_values={
                "account_status": user.account_status.value,
                "is_active": user.is_active,
            },
        )
        return user


def list_pending_ngos(db: Session, skip: int = 0, limit: int = 20) -> list[dict]:
    ngos = ngo_repo.get_pending_ngos(db=db, skip=skip, limit=limit)
    return ngo_repo.get_ngo_responses(db, ngos)


def list_pending_volunteers(
    db: Session,
    skip: int = 0,
    limit: int = 20,
) -> list[dict]:
    vols = admin_repo.list_pending_volunteers(db=db, skip=skip, limit=limit)
    return vol_repo.get_volunteer_responses(db, vols)


def list_safety_checks(db: Session, skip: int = 0, limit: int = 20):
    return safety_repo.list_safety_checks(db=db, skip=skip, limit=limit)


def list_quality_reports(
    db: Session,
    status_filter: FoodReportStatus | None = None,
    skip: int = 0,
    limit: int = 20,
):
    return safety_repo.list_quality_reports(
        db=db,
        status_filter=status_filter,
        skip=skip,
        limit=limit,
    )


def list_distributions(db: Session, skip: int = 0, limit: int = 20):
    return admin_repo.list_all_distributions(db=db, skip=skip, limit=limit)


def list_reservations(db: Session, skip: int = 0, limit: int = 20):
    return admin_repo.list_all_reservations(db=db, skip=skip, limit=limit)

