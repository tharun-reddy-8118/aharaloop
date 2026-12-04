from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.api.v1.dependencies import require_roles
from app.db.session import get_db
from app.models.food_quality_report import FoodReportStatus
from app.models.user import AccountStatus, User, UserRole
from app.schemas.admin import (
    AdminDashboardResponse,
    AdminUserResponse,
    AdminUserStatusUpdate,
    AuditLogResponse,
)
from app.schemas.food_distribution import FoodDistributionResponse
from app.schemas.food_reservation import FoodReservationResponse
from app.schemas.food_safety import (
    FoodQualityReportResponse,
    FoodSafetyCheckResponse,
)
from app.schemas.ngo import NGOResponse
from app.schemas.volunteer import VolunteerResponse
from app.services import admin_service, audit_log_service

router = APIRouter(
    prefix="/admin",
    tags=["Admin"],
)


@router.get(
    "/dashboard",
    response_model=AdminDashboardResponse,
)
def get_dashboard(
    db: Session = Depends(get_db),
    _: User = Depends(require_roles(UserRole.ADMIN)),
):
    return admin_service.get_dashboard(db)


@router.get(
    "/users",
    response_model=list[AdminUserResponse],
)
def list_users(
    role: UserRole | None = Query(default=None),
    account_status: AccountStatus | None = Query(default=None),
    search: str | None = Query(default=None),
    skip: int = Query(0, ge=0),
    limit: int = Query(20, ge=1, le=100),
    db: Session = Depends(get_db),
    _: User = Depends(require_roles(UserRole.ADMIN)),
):
    return admin_service.list_users(
        db=db,
        role=role,
        account_status=account_status,
        search=search,
        skip=skip,
        limit=limit,
    )


@router.patch(
    "/users/{user_id}/status",
    response_model=AdminUserResponse,
)
def update_user_status(
    user_id: int,
    payload: AdminUserStatusUpdate,
    db: Session = Depends(get_db),
    current_admin: User = Depends(require_roles(UserRole.ADMIN)),
):
    return admin_service.update_user_status(
        db=db,
        current_admin=current_admin,
        user_id=user_id,
        payload=payload,
    )


@router.get(
    "/ngos/pending",
    response_model=list[NGOResponse],
)
def list_pending_ngos(
    skip: int = Query(0, ge=0),
    limit: int = Query(20, ge=1, le=100),
    db: Session = Depends(get_db),
    _: User = Depends(require_roles(UserRole.ADMIN)),
):
    return admin_service.list_pending_ngos(db=db, skip=skip, limit=limit)


@router.get(
    "/volunteers/pending",
    response_model=list[VolunteerResponse],
)
def list_pending_volunteers(
    skip: int = Query(0, ge=0),
    limit: int = Query(20, ge=1, le=100),
    db: Session = Depends(get_db),
    _: User = Depends(require_roles(UserRole.ADMIN)),
):
    return admin_service.list_pending_volunteers(db=db, skip=skip, limit=limit)


@router.get(
    "/food-safety/reports",
    response_model=list[FoodSafetyCheckResponse],
)
def list_safety_checks(
    skip: int = Query(0, ge=0),
    limit: int = Query(20, ge=1, le=100),
    db: Session = Depends(get_db),
    _: User = Depends(require_roles(UserRole.ADMIN)),
):
    return admin_service.list_safety_checks(db=db, skip=skip, limit=limit)


@router.get(
    "/food-quality/reports",
    response_model=list[FoodQualityReportResponse],
)
def list_quality_reports(
    status_filter: FoodReportStatus | None = Query(default=None, alias="status"),
    skip: int = Query(0, ge=0),
    limit: int = Query(20, ge=1, le=100),
    db: Session = Depends(get_db),
    _: User = Depends(require_roles(UserRole.ADMIN)),
):
    return admin_service.list_quality_reports(
        db=db,
        status_filter=status_filter,
        skip=skip,
        limit=limit,
    )


@router.get(
    "/distributions",
    response_model=list[FoodDistributionResponse],
)
def list_distributions(
    skip: int = Query(0, ge=0),
    limit: int = Query(20, ge=1, le=100),
    db: Session = Depends(get_db),
    _: User = Depends(require_roles(UserRole.ADMIN)),
):
    return admin_service.list_distributions(db=db, skip=skip, limit=limit)


@router.get(
    "/reservations",
    response_model=list[FoodReservationResponse],
)
def list_reservations(
    skip: int = Query(0, ge=0),
    limit: int = Query(20, ge=1, le=100),
    db: Session = Depends(get_db),
    _: User = Depends(require_roles(UserRole.ADMIN)),
):
    return admin_service.list_reservations(db=db, skip=skip, limit=limit)


@router.get(
    "/audit-logs",
    response_model=list[AuditLogResponse],
)
def list_audit_logs(
    actor_id: int | None = Query(default=None),
    entity_type: str | None = Query(default=None),
    action: str | None = Query(default=None),
    skip: int = Query(0, ge=0),
    limit: int = Query(50, ge=1, le=100),
    db: Session = Depends(get_db),
    _: User = Depends(require_roles(UserRole.ADMIN)),
):
    return audit_log_service.list_audit_logs(
        db=db,
        actor_id=actor_id,
        entity_type=entity_type,
        action=action,
        skip=skip,
        limit=limit,
    )

