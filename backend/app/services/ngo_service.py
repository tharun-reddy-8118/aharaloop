from datetime import datetime, timezone

from fastapi import HTTPException, status
from geoalchemy2.elements import WKTElement
from sqlalchemy.orm import Session

from app.models.ngo import NGO, NGOVerificationStatus
from app.models.notification import NotificationType
from app.models.user import User, UserRole
from app.repositories import ngo_repository as ngo_repo
from app.schemas.ngo import NGOCreate, NGOUpdate, NGOVerify
from app.services import notification_service


def _make_point(latitude: float, longitude: float) -> WKTElement:
    return WKTElement(f"POINT({longitude} {latitude})", srid=4326)


def register_ngo(
    db: Session,
    current_user: User,
    payload: NGOCreate,
) -> dict:
    if ngo_repo.get_ngo_by_registration_number(db, payload.registration_number.strip()):
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="An NGO with this registration number already exists.",
        )

    with ngo_repo.ngo_transaction(db):
        ngo = NGO(
            name=payload.name.strip(),
            description=payload.description,
            registration_number=payload.registration_number.strip(),
            registration_type=payload.registration_type,
            website_url=payload.website_url,
            primary_admin_id=current_user.id,
            contact_person=payload.contact_person.strip(),
            contact_email=str(payload.contact_email),
            contact_phone=payload.contact_phone.strip(),
            address_line=payload.address_line.strip(),
            city=payload.city.strip(),
            state=payload.state.strip(),
            postal_code=payload.postal_code.strip(),
            country=payload.country.strip(),
            location=_make_point(payload.latitude, payload.longitude),
            verification_document_url=payload.verification_document_url,
            verification_status=NGOVerificationStatus.PENDING,
        )
        created = ngo_repo.create_ngo(db, ngo)
        notification_service.send_internal_notification(
            db,
            user_id=current_user.id,
            notification_type=NotificationType.NGO,
            title="NGO Registration Submitted",
            message=f"'{created.name}' has been registered and is pending verification.",
            data={"ngo_id": created.id},
        )

    return ngo_repo.get_ngo_response(db, created)


def list_verified_ngos(
    db: Session,
    city: str | None = None,
    skip: int = 0,
    limit: int = 20,
) -> list[dict]:
    ngos = ngo_repo.get_verified_ngos(db=db, city=city, skip=skip, limit=limit)
    return ngo_repo.get_ngo_responses(db, ngos)


def get_my_ngos(db: Session, current_user: User) -> list[dict]:
    ngos = ngo_repo.get_ngos_by_admin(db, current_user.id)
    return ngo_repo.get_ngo_responses(db, ngos)


def get_ngo_details(db: Session, ngo_id: int) -> dict:
    ngo = ngo_repo.get_ngo_by_id(db, ngo_id)
    if not ngo:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="NGO not found.",
        )
    return ngo_repo.get_ngo_response(db, ngo)


def update_ngo(
    db: Session,
    current_user: User,
    ngo_id: int,
    payload: NGOUpdate,
) -> dict:
    with ngo_repo.ngo_transaction(db):
        ngo = ngo_repo.get_ngo_by_id(db, ngo_id)
        if not ngo:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="NGO not found.",
            )

        if ngo.primary_admin_id != current_user.id and current_user.role != UserRole.ADMIN:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="You do not have permission to update this NGO.",
            )

        updates = payload.model_dump(exclude_unset=True)
        lat = updates.pop("latitude", None)
        lon = updates.pop("longitude", None)
        if (lat is None) != (lon is None):
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                detail="Latitude and longitude must be provided together.",
            )
        if lat is not None and lon is not None:
            ngo.location = _make_point(lat, lon)

        for field, value in updates.items():
            if field == "contact_email" and value is not None:
                value = str(value)
            setattr(ngo, field, value)

        ngo_repo.save_ngo(db, ngo)

    return ngo_repo.get_ngo_response(db, ngo)


def verify_ngo(
    db: Session,
    current_user: User,
    ngo_id: int,
    payload: NGOVerify,
) -> dict:
    if current_user.role != UserRole.ADMIN:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only platform administrators can verify NGOs.",
        )

    with ngo_repo.ngo_transaction(db):
        ngo = ngo_repo.get_ngo_by_id(db, ngo_id)
        if not ngo:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="NGO not found.",
            )

        ngo.verification_status = payload.verification_status
        ngo.verification_remarks = payload.verification_remarks
        if payload.verification_status == NGOVerificationStatus.VERIFIED:
            ngo.verified_at = datetime.now(timezone.utc)

        ngo_repo.save_ngo(db, ngo)
        notification_service.send_internal_notification(
            db,
            user_id=ngo.primary_admin_id,
            notification_type=NotificationType.NGO,
            title=f"NGO Status: {payload.verification_status.value}",
            message=f"Verification status for '{ngo.name}' is now {payload.verification_status.value}.",
            data={"ngo_id": ngo.id},
        )

    return ngo_repo.get_ngo_response(db, ngo)

