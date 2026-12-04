from fastapi import APIRouter, Depends, Query, status
from sqlalchemy.orm import Session

from app.api.v1.dependencies import get_current_user
from app.db.session import get_db
from app.models.food_quality_report import FoodReportStatus
from app.models.user import User
from app.schemas.food_safety import (
    FoodQualityReportCreate,
    FoodQualityReportResolve,
    FoodQualityReportResponse,
    FoodSafetyCheckCreate,
    FoodSafetyCheckResponse,
)
from app.services import food_safety_service

safety_router = APIRouter(
    prefix="/food-safety",
    tags=["Food Safety"],
)

quality_router = APIRouter(
    prefix="/food-quality",
    tags=["Food Quality"],
)


@safety_router.post(
    "/checks",
    response_model=FoodSafetyCheckResponse,
    status_code=status.HTTP_201_CREATED,
)
def create_safety_check(
    payload: FoodSafetyCheckCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return food_safety_service.create_safety_check(
        db=db,
        current_user=current_user,
        payload=payload,
    )


@safety_router.get(
    "/checks",
    response_model=list[FoodSafetyCheckResponse],
)
def list_safety_checks(
    food_listing_id: int | None = Query(default=None, gt=0),
    skip: int = Query(0, ge=0),
    limit: int = Query(20, ge=1, le=100),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return food_safety_service.list_safety_checks(
        db=db,
        current_user=current_user,
        food_listing_id=food_listing_id,
        skip=skip,
        limit=limit,
    )


@safety_router.get(
    "/checks/{check_id}",
    response_model=FoodSafetyCheckResponse,
)
def get_safety_check(
    check_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return food_safety_service.get_safety_check(
        db=db,
        current_user=current_user,
        check_id=check_id,
    )


@quality_router.post(
    "/reports",
    response_model=FoodQualityReportResponse,
    status_code=status.HTTP_201_CREATED,
)
def create_quality_report(
    payload: FoodQualityReportCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return food_safety_service.create_quality_report(
        db=db,
        current_user=current_user,
        payload=payload,
    )


@quality_router.get(
    "/reports",
    response_model=list[FoodQualityReportResponse],
)
def list_quality_reports(
    status_filter: FoodReportStatus | None = Query(default=None, alias="status"),
    skip: int = Query(0, ge=0),
    limit: int = Query(20, ge=1, le=100),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return food_safety_service.list_quality_reports(
        db=db,
        current_user=current_user,
        status_filter=status_filter,
        skip=skip,
        limit=limit,
    )


@quality_router.get(
    "/reports/{report_id}",
    response_model=FoodQualityReportResponse,
)
def get_quality_report(
    report_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return food_safety_service.get_quality_report(
        db=db,
        current_user=current_user,
        report_id=report_id,
    )


@quality_router.patch(
    "/reports/{report_id}/resolve",
    response_model=FoodQualityReportResponse,
)
def resolve_quality_report(
    report_id: int,
    payload: FoodQualityReportResolve,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return food_safety_service.resolve_quality_report(
        db=db,
        current_user=current_user,
        report_id=report_id,
        payload=payload,
    )

