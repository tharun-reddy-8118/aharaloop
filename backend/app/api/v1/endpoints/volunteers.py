from fastapi import APIRouter, Depends, Query, status
from sqlalchemy.orm import Session

from app.api.v1.dependencies import get_current_user, require_roles
from app.db.session import get_db
from app.models.user import User, UserRole
from app.models.volunteer import VolunteerAvailability, VolunteerVerificationStatus
from app.schemas.volunteer import (
    MembershipResponse,
    VolunteerCreate,
    VolunteerResponse,
    VolunteerUpdate,
    VolunteerVerify,
)
from app.services import volunteer_service

router = APIRouter(
    prefix="/volunteers",
    tags=["Volunteers"],
)


@router.post(
    "",
    response_model=VolunteerResponse,
    status_code=status.HTTP_201_CREATED,
)
def register_volunteer(
    payload: VolunteerCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return volunteer_service.register_volunteer(
        db=db,
        current_user=current_user,
        payload=payload,
    )


@router.get(
    "/me",
    response_model=VolunteerResponse,
)
def get_my_volunteer_profile(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return volunteer_service.get_my_volunteer_profile(
        db=db,
        current_user=current_user,
    )


@router.patch(
    "/me",
    response_model=VolunteerResponse,
)
def update_my_volunteer_profile(
    payload: VolunteerUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return volunteer_service.update_my_volunteer_profile(
        db=db,
        current_user=current_user,
        payload=payload,
    )


@router.get(
    "/me/memberships",
    response_model=list[MembershipResponse],
)
def get_my_memberships(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return volunteer_service.get_my_memberships(db=db, current_user=current_user)


@router.get(
    "",
    response_model=list[VolunteerResponse],
)
def list_volunteers(
    availability: VolunteerAvailability | None = Query(default=None),
    verification_status: VolunteerVerificationStatus | None = Query(default=None),
    skip: int = Query(0, ge=0),
    limit: int = Query(20, ge=1, le=100),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return volunteer_service.list_volunteers(
        db=db,
        current_user=current_user,
        availability=availability,
        verification_status=verification_status,
        skip=skip,
        limit=limit,
    )


@router.patch(
    "/{volunteer_id}/verify",
    response_model=VolunteerResponse,
)
def verify_volunteer(
    volunteer_id: int,
    payload: VolunteerVerify,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles(UserRole.ADMIN)),
):
    return volunteer_service.verify_volunteer(
        db=db,
        current_user=current_user,
        volunteer_id=volunteer_id,
        payload=payload,
    )

