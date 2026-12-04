from datetime import datetime, timezone

from fastapi import HTTPException, status
from sqlalchemy.orm import Session

from app.models.food_listing import FoodListingStatus
from app.models.food_quality_report import FoodQualityReport, FoodReportStatus
from app.models.food_safety_check import FoodSafetyCheck, FoodSafetyResult
from app.models.user import User, UserRole
from app.repositories import food_listing_repository as listing_repo
from app.repositories import food_safety_repository as safety_repo
from app.schemas.food_safety import (
    FoodQualityReportCreate,
    FoodQualityReportResolve,
    FoodSafetyCheckCreate,
)


def create_safety_check(
    db: Session,
    current_user: User,
    payload: FoodSafetyCheckCreate,
) -> FoodSafetyCheck:
    if current_user.role not in {UserRole.ADMIN, UserRole.NGO_ADMIN}:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only administrators or NGO admins can record food safety checks.",
        )

    now = datetime.now(timezone.utc)
    with safety_repo.safety_transaction(db):
        listing = safety_repo.get_listing_for_update(db, payload.food_listing_id)
        if not listing:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Food listing not found.",
            )

        check = FoodSafetyCheck(
            food_listing_id=listing.id,
            inspector_id=current_user.id,
            result=payload.result,
            inspection_notes=payload.inspection_notes,
            evidence_url=payload.evidence_url,
            checked_at=now,
        )
        created = safety_repo.create_safety_check(db, check)

        if payload.result == FoodSafetyResult.APPROVED:
            listing.food_safety_verified = True
            listing.food_safety_verified_at = now
            safety_repo.save_listing(db, listing)
        elif payload.result == FoodSafetyResult.REJECTED:
            listing.food_safety_verified = False
            if listing.status == FoodListingStatus.AVAILABLE:
                listing.status = FoodListingStatus.CANCELLED
            safety_repo.save_listing(db, listing)

        return created


def list_safety_checks(
    db: Session,
    current_user: User,
    food_listing_id: int | None = None,
    skip: int = 0,
    limit: int = 20,
) -> list[FoodSafetyCheck]:
    if current_user.role not in {UserRole.ADMIN, UserRole.NGO_ADMIN}:
        if food_listing_id is None:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Insufficient permissions to list all safety checks.",
            )
        listing = listing_repo.get_food_listing_by_id(db, food_listing_id)
        if not listing or listing.donor_id != current_user.id:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Insufficient permissions to view safety checks for this listing.",
            )
    return safety_repo.list_safety_checks(
        db=db,
        food_listing_id=food_listing_id,
        skip=skip,
        limit=limit,
    )


def get_safety_check(
    db: Session,
    current_user: User,
    check_id: int,
) -> FoodSafetyCheck:
    check = safety_repo.get_safety_check_by_id(db, check_id)
    if not check:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Food safety check not found.",
        )
    if current_user.role not in {UserRole.ADMIN, UserRole.NGO_ADMIN}:
        listing = listing_repo.get_food_listing_by_id(db, check.food_listing_id)
        if not listing or listing.donor_id != current_user.id:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="You do not have permission to view this safety check.",
            )
    return check


# --- Quality Reports ---

def create_quality_report(
    db: Session,
    current_user: User,
    payload: FoodQualityReportCreate,
) -> FoodQualityReport:
    with safety_repo.safety_transaction(db):
        listing = listing_repo.get_food_listing_by_id(db, payload.food_listing_id)
        if not listing:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Food listing not found.",
            )

        report = FoodQualityReport(
            food_listing_id=listing.id,
            handover_id=payload.handover_id,
            reported_by_id=current_user.id,
            issue_type=payload.issue_type,
            description=payload.description.strip(),
            evidence_url=payload.evidence_url,
            status=FoodReportStatus.OPEN,
        )
        return safety_repo.create_quality_report(db, report)


def list_quality_reports(
    db: Session,
    current_user: User,
    status_filter: FoodReportStatus | None = None,
    skip: int = 0,
    limit: int = 20,
) -> list[FoodQualityReport]:
    is_reviewer = current_user.role in {UserRole.ADMIN, UserRole.NGO_ADMIN}
    return safety_repo.list_quality_reports(
        db=db,
        status_filter=status_filter,
        reported_by_id=None if is_reviewer else current_user.id,
        skip=skip,
        limit=limit,
    )


def get_quality_report(
    db: Session,
    current_user: User,
    report_id: int,
) -> FoodQualityReport:
    report = safety_repo.get_quality_report_by_id(db, report_id)
    if not report:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Food quality report not found.",
        )
    if (
        current_user.role not in {UserRole.ADMIN, UserRole.NGO_ADMIN}
        and report.reported_by_id != current_user.id
    ):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You do not have permission to view this quality report.",
        )
    return report


def resolve_quality_report(
    db: Session,
    current_user: User,
    report_id: int,
    payload: FoodQualityReportResolve,
) -> FoodQualityReport:
    if current_user.role not in {UserRole.ADMIN, UserRole.NGO_ADMIN}:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only administrators or NGO admins can resolve quality reports.",
        )
    if payload.status not in {
        FoodReportStatus.UNDER_REVIEW,
        FoodReportStatus.RESOLVED,
        FoodReportStatus.DISMISSED,
    }:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Invalid resolution status.",
        )

    now = datetime.now(timezone.utc)
    with safety_repo.safety_transaction(db):
        report = safety_repo.get_quality_report_for_update(db, report_id)
        if not report:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Food quality report not found.",
            )
        if report.status in {FoodReportStatus.RESOLVED, FoodReportStatus.DISMISSED}:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="This quality report has already been closed.",
            )

        report.status = payload.status
        report.reviewed_by_id = current_user.id
        report.resolution_notes = payload.resolution_notes
        if payload.status in {FoodReportStatus.RESOLVED, FoodReportStatus.DISMISSED}:
            report.resolved_at = now

        return safety_repo.save_quality_report(db, report)

