from datetime import datetime, timezone

from fastapi import HTTPException, status
from geoalchemy2.elements import WKTElement
from sqlalchemy.orm import Session

from app.models.notification import NotificationType
from app.models.user import User, UserRole
from app.models.volunteer import (
    MembershipStatus,
    NGOVolunteerMembership,
    Volunteer,
    VolunteerAvailability,
    VolunteerVerificationStatus,
)
from app.repositories import ngo_repository as ngo_repo
from app.repositories import volunteer_repository as vol_repo
from app.schemas.volunteer import (
    MembershipInvite,
    MembershipRespond,
    VolunteerCreate,
    VolunteerUpdate,
    VolunteerVerify,
)
from app.services import notification_service


def _make_point(latitude: float, longitude: float) -> WKTElement:
    return WKTElement(f"POINT({longitude} {latitude})", srid=4326)


def register_volunteer(
    db: Session,
    current_user: User,
    payload: VolunteerCreate,
) -> dict:
    if vol_repo.get_volunteer_by_user_id(db, current_user.id):
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Volunteer profile already exists for this account.",
        )

    with vol_repo.volunteer_transaction(db):
        loc = (
            _make_point(payload.latitude, payload.longitude)
            if payload.latitude is not None and payload.longitude is not None
            else None
        )
        volunteer = Volunteer(
            user_id=current_user.id,
            bio=payload.bio,
            emergency_contact_name=payload.emergency_contact_name,
            emergency_contact_phone=payload.emergency_contact_phone,
            skills=payload.skills,
            preferred_activities=payload.preferred_activities,
            location=loc,
            preferred_travel_distance_km=payload.preferred_travel_distance_km,
            availability=payload.availability,
            verification_status=VolunteerVerificationStatus.PENDING,
            is_active=True,
        )
        created = vol_repo.create_volunteer(db, volunteer)

    return vol_repo.get_volunteer_response(db, created)


def get_my_volunteer_profile(db: Session, current_user: User) -> dict:
    volunteer = vol_repo.get_volunteer_by_user_id(db, current_user.id)
    if not volunteer:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Volunteer profile not found.",
        )
    return vol_repo.get_volunteer_response(db, volunteer)


def update_my_volunteer_profile(
    db: Session,
    current_user: User,
    payload: VolunteerUpdate,
) -> dict:
    with vol_repo.volunteer_transaction(db):
        volunteer = vol_repo.get_volunteer_by_user_id(db, current_user.id)
        if not volunteer:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Volunteer profile not found.",
            )

        updates = payload.model_dump(exclude_unset=True)
        lat = updates.pop("latitude", None)
        lon = updates.pop("longitude", None)
        if lat is not None and lon is not None:
            volunteer.location = _make_point(lat, lon)

        for field, value in updates.items():
            setattr(volunteer, field, value)

        vol_repo.save_volunteer(db, volunteer)

    return vol_repo.get_volunteer_response(db, volunteer)


def list_volunteers(
    db: Session,
    current_user: User,
    availability: VolunteerAvailability | None = None,
    verification_status: VolunteerVerificationStatus | None = None,
    skip: int = 0,
    limit: int = 20,
) -> list[dict]:
    is_ngo_admin = bool(ngo_repo.get_ngos_by_admin(db, current_user.id))
    if current_user.role not in {UserRole.ADMIN, UserRole.NGO_ADMIN} and not is_ngo_admin:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only NGO administrators or platform administrators can list volunteers.",
        )

    volunteers = vol_repo.list_volunteers(
        db=db,
        availability=availability,
        verification_status=verification_status,
        skip=skip,
        limit=limit,
    )
    return vol_repo.get_volunteer_responses(db, volunteers)


def verify_volunteer(
    db: Session,
    current_user: User,
    volunteer_id: int,
    payload: VolunteerVerify,
) -> dict:
    if current_user.role != UserRole.ADMIN:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only platform administrators can verify volunteers.",
        )

    with vol_repo.volunteer_transaction(db):
        volunteer = vol_repo.get_volunteer_by_id(db, volunteer_id)
        if not volunteer:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Volunteer not found.",
            )

        volunteer.verification_status = payload.verification_status
        if payload.verification_status == VolunteerVerificationStatus.VERIFIED:
            volunteer.verified_at = datetime.now(timezone.utc)

        vol_repo.save_volunteer(db, volunteer)

    return vol_repo.get_volunteer_response(db, volunteer)


# --- NGO & Volunteer Memberships ---

def _ensure_ngo_admin_or_platform_admin(
    db: Session,
    ngo_id: int,
    current_user: User,
):
    ngo = ngo_repo.get_ngo_by_id(db, ngo_id)
    if not ngo:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="NGO not found.",
        )
    if ngo.primary_admin_id != current_user.id and current_user.role != UserRole.ADMIN:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only the NGO administrator can manage members.",
        )
    return ngo


def invite_volunteer_to_ngo(
    db: Session,
    current_user: User,
    ngo_id: int,
    payload: MembershipInvite,
) -> NGOVolunteerMembership:
    with vol_repo.volunteer_transaction(db):
        ngo = _ensure_ngo_admin_or_platform_admin(db, ngo_id, current_user)

        volunteer = vol_repo.get_volunteer_by_id(db, payload.volunteer_id)
        if not volunteer:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Volunteer not found.",
            )

        existing = vol_repo.get_membership_by_ngo_and_volunteer(
            db, ngo_id, payload.volunteer_id
        )
        if existing:
            if existing.status in {MembershipStatus.PENDING, MembershipStatus.ACTIVE}:
                raise HTTPException(
                    status_code=status.HTTP_409_CONFLICT,
                    detail="Volunteer already has an active or pending membership with this NGO.",
                )
            existing.status = MembershipStatus.PENDING
            existing.role = payload.role
            vol_repo.save_membership(db, existing)
            membership = existing
        else:
            membership = NGOVolunteerMembership(
                ngo_id=ngo_id,
                volunteer_id=payload.volunteer_id,
                role=payload.role,
                status=MembershipStatus.PENDING,
            )
            vol_repo.save_membership(db, membership)

        notification_service.send_internal_notification(
            db,
            user_id=volunteer.user_id,
            notification_type=NotificationType.VOLUNTEER,
            title="New NGO Team Invitation",
            message=f"{ngo.name} invited you to join their team as {payload.role or 'Volunteer'}.",
            data={"ngo_id": ngo_id, "membership_id": membership.id},
        )
        return membership


def list_ngo_members(
    db: Session,
    current_user: User,
    ngo_id: int,
    skip: int = 0,
    limit: int = 20,
) -> list[NGOVolunteerMembership]:
    _ensure_ngo_admin_or_platform_admin(db, ngo_id, current_user)
    return vol_repo.get_ngo_memberships(db, ngo_id=ngo_id, skip=skip, limit=limit)


def respond_to_membership(
    db: Session,
    current_user: User,
    ngo_id: int,
    membership_id: int,
    payload: MembershipRespond,
) -> NGOVolunteerMembership:
    if payload.status not in {MembershipStatus.ACTIVE, MembershipStatus.REJECTED}:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Response status must be ACTIVE or REJECTED.",
        )

    with vol_repo.volunteer_transaction(db):
        membership = vol_repo.get_membership_by_id(db, membership_id)
        if not membership or membership.ngo_id != ngo_id:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Membership not found.",
            )

        volunteer = vol_repo.get_volunteer_by_id(db, membership.volunteer_id)
        if not volunteer or (
            volunteer.user_id != current_user.id and current_user.role != UserRole.ADMIN
        ):
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Only the invited volunteer can respond to this membership.",
            )

        if membership.status != MembershipStatus.PENDING:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="Only pending memberships can be accepted or rejected.",
            )

        membership.status = payload.status
        if payload.status == MembershipStatus.ACTIVE:
            membership.joined_at = datetime.now(timezone.utc)

        vol_repo.save_membership(db, membership)
        ngo = ngo_repo.get_ngo_by_id(db, ngo_id)
        if ngo:
            action_word = "accepted" if payload.status == MembershipStatus.ACTIVE else "declined"
            notification_service.send_internal_notification(
                db,
                user_id=ngo.primary_admin_id,
                notification_type=NotificationType.NGO,
                title=f"Volunteer Invitation {action_word.title()}",
                message=f"Volunteer #{volunteer.id} {action_word} your invitation to '{ngo.name}'.",
                data={"ngo_id": ngo_id, "membership_id": membership.id, "volunteer_id": volunteer.id},
            )
        return membership


def remove_ngo_member(
    db: Session,
    current_user: User,
    ngo_id: int,
    membership_id: int,
) -> dict:
    with vol_repo.volunteer_transaction(db):
        _ensure_ngo_admin_or_platform_admin(db, ngo_id, current_user)
        membership = vol_repo.get_membership_by_id(db, membership_id)
        if not membership or membership.ngo_id != ngo_id:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Membership not found.",
            )
        vol_repo.delete_membership(db, membership)
    return {"detail": "Membership removed."}


def get_my_memberships(
    db: Session,
    current_user: User,
) -> list[NGOVolunteerMembership]:
    volunteer = vol_repo.get_volunteer_by_user_id(db, current_user.id)
    if not volunteer:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Volunteer profile not found.",
        )
    return vol_repo.get_volunteer_memberships(db, volunteer.id)

