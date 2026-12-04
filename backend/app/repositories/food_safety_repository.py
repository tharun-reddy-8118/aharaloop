from contextlib import contextmanager

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models.food_listing import FoodListing
from app.models.food_quality_report import FoodQualityReport, FoodReportStatus
from app.models.food_safety_check import FoodSafetyCheck


@contextmanager
def safety_transaction(db: Session):
    try:
        yield
        db.commit()
    except Exception:
        db.rollback()
        raise


def get_listing_for_update(db: Session, listing_id: int) -> FoodListing | None:
    return db.scalar(
        select(FoodListing)
        .where(FoodListing.id == listing_id)
        .with_for_update()
        .execution_options(populate_existing=True)
    )


def save_listing(db: Session, listing: FoodListing) -> FoodListing:
    db.add(listing)
    db.flush()
    return listing


def create_safety_check(
    db: Session,
    check: FoodSafetyCheck,
) -> FoodSafetyCheck:
    db.add(check)
    db.flush()
    return check


def get_safety_check_by_id(
    db: Session,
    check_id: int,
) -> FoodSafetyCheck | None:
    return db.scalar(
        select(FoodSafetyCheck).where(FoodSafetyCheck.id == check_id)
    )


def list_safety_checks(
    db: Session,
    food_listing_id: int | None = None,
    skip: int = 0,
    limit: int = 20,
) -> list[FoodSafetyCheck]:
    stmt = select(FoodSafetyCheck)
    if food_listing_id is not None:
        stmt = stmt.where(FoodSafetyCheck.food_listing_id == food_listing_id)
    return list(
        db.scalars(
            stmt.order_by(FoodSafetyCheck.checked_at.desc())
            .offset(skip)
            .limit(limit)
        ).all()
    )


def create_quality_report(
    db: Session,
    report: FoodQualityReport,
) -> FoodQualityReport:
    db.add(report)
    db.flush()
    return report


def get_quality_report_by_id(
    db: Session,
    report_id: int,
) -> FoodQualityReport | None:
    return db.scalar(
        select(FoodQualityReport).where(FoodQualityReport.id == report_id)
    )


def get_quality_report_for_update(
    db: Session,
    report_id: int,
) -> FoodQualityReport | None:
    return db.scalar(
        select(FoodQualityReport)
        .where(FoodQualityReport.id == report_id)
        .with_for_update()
        .execution_options(populate_existing=True)
    )


def list_quality_reports(
    db: Session,
    status_filter: FoodReportStatus | None = None,
    reported_by_id: int | None = None,
    skip: int = 0,
    limit: int = 20,
) -> list[FoodQualityReport]:
    stmt = select(FoodQualityReport)
    if status_filter is not None:
        stmt = stmt.where(FoodQualityReport.status == status_filter)
    if reported_by_id is not None:
        stmt = stmt.where(FoodQualityReport.reported_by_id == reported_by_id)
    return list(
        db.scalars(
            stmt.order_by(FoodQualityReport.created_at.desc())
            .offset(skip)
            .limit(limit)
        ).all()
    )


def save_quality_report(
    db: Session,
    report: FoodQualityReport,
) -> FoodQualityReport:
    db.add(report)
    db.flush()
    return report

