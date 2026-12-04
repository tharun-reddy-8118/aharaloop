from contextlib import contextmanager

from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session

from app.models.food_distribution import FoodDistribution
from app.models.food_listing import FoodListing, FoodListingStatus
from app.models.food_quality_report import FoodQualityReport, FoodReportStatus
from app.models.food_reservation import FoodReservation
from app.models.ngo import NGO, NGOVerificationStatus
from app.models.user import AccountStatus, User, UserRole
from app.models.volunteer import Volunteer, VolunteerVerificationStatus


@contextmanager
def admin_transaction(db: Session):
    try:
        yield
        db.commit()
    except Exception:
        db.rollback()
        raise


def get_dashboard_counts(db: Session) -> dict:
    return {
        "total_users": int(db.scalar(select(func.count(User.id))) or 0),
        "total_listings": int(db.scalar(select(func.count(FoodListing.id))) or 0),
        "available_listings": int(
            db.scalar(
                select(func.count(FoodListing.id)).where(
                    FoodListing.status == FoodListingStatus.AVAILABLE
                )
            )
            or 0
        ),
        "total_reservations": int(
            db.scalar(select(func.count(FoodReservation.id))) or 0
        ),
        "pending_ngos": int(
            db.scalar(
                select(func.count(NGO.id)).where(
                    NGO.verification_status.in_(
                        [
                            NGOVerificationStatus.PENDING,
                            NGOVerificationStatus.UNDER_REVIEW,
                        ]
                    )
                )
            )
            or 0
        ),
        "pending_volunteers": int(
            db.scalar(
                select(func.count(Volunteer.id)).where(
                    Volunteer.verification_status
                    == VolunteerVerificationStatus.PENDING
                )
            )
            or 0
        ),
        "open_quality_reports": int(
            db.scalar(
                select(func.count(FoodQualityReport.id)).where(
                    FoodQualityReport.status.in_(
                        [FoodReportStatus.OPEN, FoodReportStatus.UNDER_REVIEW]
                    )
                )
            )
            or 0
        ),
        "total_distributions": int(
            db.scalar(select(func.count(FoodDistribution.id))) or 0
        ),
    }


def list_users(
    db: Session,
    role: UserRole | None = None,
    account_status: AccountStatus | None = None,
    search: str | None = None,
    skip: int = 0,
    limit: int = 20,
) -> list[User]:
    stmt = select(User)
    if role is not None:
        stmt = stmt.where(User.role == role)
    if account_status is not None:
        stmt = stmt.where(User.account_status == account_status)
    if search:
        pattern = f"%{search.strip()}%"
        stmt = stmt.where(
            or_(
                User.full_name.ilike(pattern),
                User.email.ilike(pattern),
                User.phone.ilike(pattern),
            )
        )
    return list(
        db.scalars(
            stmt.order_by(User.created_at.desc()).offset(skip).limit(limit)
        ).all()
    )


def get_user_for_update(db: Session, user_id: int) -> User | None:
    return db.scalar(
        select(User)
        .where(User.id == user_id)
        .with_for_update()
        .execution_options(populate_existing=True)
    )


def save_user(db: Session, user: User) -> User:
    db.add(user)
    db.flush()
    return user


def list_pending_volunteers(
    db: Session,
    skip: int = 0,
    limit: int = 20,
) -> list[Volunteer]:
    return list(
        db.scalars(
            select(Volunteer)
            .where(
                Volunteer.verification_status == VolunteerVerificationStatus.PENDING
            )
            .order_by(Volunteer.created_at.asc())
            .offset(skip)
            .limit(limit)
        ).all()
    )


def list_all_reservations(
    db: Session,
    skip: int = 0,
    limit: int = 20,
) -> list[FoodReservation]:
    return list(
        db.scalars(
            select(FoodReservation)
            .order_by(FoodReservation.created_at.desc())
            .offset(skip)
            .limit(limit)
        ).all()
    )


def list_all_distributions(
    db: Session,
    skip: int = 0,
    limit: int = 20,
) -> list[FoodDistribution]:
    return list(
        db.scalars(
            select(FoodDistribution)
            .order_by(FoodDistribution.created_at.desc())
            .offset(skip)
            .limit(limit)
        ).all()
    )

