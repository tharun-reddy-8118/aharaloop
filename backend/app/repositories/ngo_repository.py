from contextlib import contextmanager

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.models.ngo import NGO, NGOVerificationStatus


@contextmanager
def ngo_transaction(db: Session):
    try:
        yield
        db.commit()
    except Exception:
        db.rollback()
        raise


def create_ngo(db: Session, ngo: NGO) -> NGO:
    db.add(ngo)
    db.flush()
    return ngo


def get_ngo_by_id(db: Session, ngo_id: int) -> NGO | None:
    return db.scalar(select(NGO).where(NGO.id == ngo_id))


def get_ngo_by_registration_number(db: Session, reg_number: str) -> NGO | None:
    return db.scalar(select(NGO).where(NGO.registration_number == reg_number))


def get_ngos_by_admin(db: Session, admin_id: int) -> list[NGO]:
    return list(
        db.scalars(
            select(NGO)
            .where(NGO.primary_admin_id == admin_id)
            .order_by(NGO.created_at.desc())
        ).all()
    )


def get_verified_ngos(
    db: Session,
    city: str | None = None,
    skip: int = 0,
    limit: int = 20,
) -> list[NGO]:
    statement = select(NGO).where(
        NGO.verification_status == NGOVerificationStatus.VERIFIED
    )
    if city:
        statement = statement.where(func.lower(NGO.city) == city.strip().lower())
    return list(
        db.scalars(
            statement.order_by(NGO.name.asc()).offset(skip).limit(limit)
        ).all()
    )


def get_pending_ngos(
    db: Session,
    skip: int = 0,
    limit: int = 20,
) -> list[NGO]:
    return list(
        db.scalars(
            select(NGO)
            .where(
                NGO.verification_status.in_(
                    [
                        NGOVerificationStatus.PENDING,
                        NGOVerificationStatus.UNDER_REVIEW,
                    ]
                )
            )
            .order_by(NGO.created_at.asc())
            .offset(skip)
            .limit(limit)
        ).all()
    )


def save_ngo(db: Session, ngo: NGO) -> NGO:
    db.add(ngo)
    db.flush()
    return ngo


def get_ngo_response(db: Session, ngo: NGO) -> dict:
    coords = db.execute(
        select(
            func.ST_Y(NGO.location).label("latitude"),
            func.ST_X(NGO.location).label("longitude"),
        ).where(NGO.id == ngo.id)
    ).mappings().one()
    data = {
        col.key: getattr(ngo, col.key)
        for col in NGO.__table__.columns
        if col.key not in {"location", "service_area"}
    }
    data["latitude"] = coords["latitude"]
    data["longitude"] = coords["longitude"]
    return data


def get_ngo_responses(db: Session, ngos: list[NGO]) -> list[dict]:
    if not ngos:
        return []
    ngo_ids = [n.id for n in ngos]
    rows = db.execute(
        select(
            NGO.id,
            func.ST_Y(NGO.location).label("latitude"),
            func.ST_X(NGO.location).label("longitude"),
        ).where(NGO.id.in_(ngo_ids))
    ).mappings().all()
    coord_map = {
        r["id"]: {"latitude": r["latitude"], "longitude": r["longitude"]}
        for r in rows
    }
    results = []
    for ngo in ngos:
        data = {
            col.key: getattr(ngo, col.key)
            for col in NGO.__table__.columns
            if col.key not in {"location", "service_area"}
        }
        data.update(coord_map[ngo.id])
        results.append(data)
    return results

