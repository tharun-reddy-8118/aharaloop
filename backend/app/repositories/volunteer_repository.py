from contextlib import contextmanager

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.models.volunteer import (
    NGOVolunteerMembership,
    Volunteer,
    VolunteerAvailability,
    VolunteerVerificationStatus,
)


@contextmanager
def volunteer_transaction(db: Session):
    try:
        yield
        db.commit()
    except Exception:
        db.rollback()
        raise


def create_volunteer(db: Session, volunteer: Volunteer) -> Volunteer:
    db.add(volunteer)
    db.flush()
    return volunteer


def get_volunteer_by_id(db: Session, volunteer_id: int) -> Volunteer | None:
    return db.scalar(select(Volunteer).where(Volunteer.id == volunteer_id))


def get_volunteer_by_user_id(db: Session, user_id: int) -> Volunteer | None:
    return db.scalar(select(Volunteer).where(Volunteer.user_id == user_id))


def list_volunteers(
    db: Session,
    availability: VolunteerAvailability | None = None,
    verification_status: VolunteerVerificationStatus | None = None,
    skip: int = 0,
    limit: int = 20,
) -> list[Volunteer]:
    statement = select(Volunteer).where(Volunteer.is_active.is_(True))
    if availability is not None:
        statement = statement.where(Volunteer.availability == availability)
    if verification_status is not None:
        statement = statement.where(
            Volunteer.verification_status == verification_status
        )
    return list(
        db.scalars(
            statement.order_by(Volunteer.created_at.desc()).offset(skip).limit(limit)
        ).all()
    )


def save_volunteer(db: Session, volunteer: Volunteer) -> Volunteer:
    db.add(volunteer)
    db.flush()
    return volunteer


def get_volunteer_response(db: Session, volunteer: Volunteer) -> dict:
    coords = db.execute(
        select(
            func.ST_Y(Volunteer.location).label("latitude"),
            func.ST_X(Volunteer.location).label("longitude"),
        ).where(Volunteer.id == volunteer.id)
    ).mappings().one()
    data = {
        col.key: getattr(volunteer, col.key)
        for col in Volunteer.__table__.columns
        if col.key not in {"location", "service_area"}
    }
    data["latitude"] = coords["latitude"]
    data["longitude"] = coords["longitude"]
    return data


def get_volunteer_responses(db: Session, volunteers: list[Volunteer]) -> list[dict]:
    if not volunteers:
        return []
    ids = [v.id for v in volunteers]
    rows = db.execute(
        select(
            Volunteer.id,
            func.ST_Y(Volunteer.location).label("latitude"),
            func.ST_X(Volunteer.location).label("longitude"),
        ).where(Volunteer.id.in_(ids))
    ).mappings().all()
    coord_map = {
        r["id"]: {"latitude": r["latitude"], "longitude": r["longitude"]}
        for r in rows
    }
    results = []
    for vol in volunteers:
        data = {
            col.key: getattr(vol, col.key)
            for col in Volunteer.__table__.columns
            if col.key not in {"location", "service_area"}
        }
        data.update(coord_map[vol.id])
        results.append(data)
    return results


# --- Memberships ---

def get_membership_by_id(
    db: Session,
    membership_id: int,
) -> NGOVolunteerMembership | None:
    return db.scalar(
        select(NGOVolunteerMembership).where(
            NGOVolunteerMembership.id == membership_id
        )
    )


def get_membership_by_ngo_and_volunteer(
    db: Session,
    ngo_id: int,
    volunteer_id: int,
) -> NGOVolunteerMembership | None:
    return db.scalar(
        select(NGOVolunteerMembership).where(
            NGOVolunteerMembership.ngo_id == ngo_id,
            NGOVolunteerMembership.volunteer_id == volunteer_id,
        )
    )


def get_ngo_memberships(
    db: Session,
    ngo_id: int,
    skip: int = 0,
    limit: int = 20,
) -> list[NGOVolunteerMembership]:
    return list(
        db.scalars(
            select(NGOVolunteerMembership)
            .where(NGOVolunteerMembership.ngo_id == ngo_id)
            .order_by(NGOVolunteerMembership.created_at.desc())
            .offset(skip)
            .limit(limit)
        ).all()
    )


def get_volunteer_memberships(
    db: Session,
    volunteer_id: int,
) -> list[NGOVolunteerMembership]:
    return list(
        db.scalars(
            select(NGOVolunteerMembership)
            .where(NGOVolunteerMembership.volunteer_id == volunteer_id)
            .order_by(NGOVolunteerMembership.created_at.desc())
        ).all()
    )


def save_membership(
    db: Session,
    membership: NGOVolunteerMembership,
) -> NGOVolunteerMembership:
    db.add(membership)
    db.flush()
    return membership


def delete_membership(db: Session, membership: NGOVolunteerMembership) -> None:
    db.delete(membership)
    db.flush()

