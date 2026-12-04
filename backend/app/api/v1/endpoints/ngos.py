from fastapi import APIRouter, Depends, Query, status
from sqlalchemy.orm import Session

from app.api.v1.dependencies import get_current_user, require_roles
from app.db.session import get_db
from app.models.user import User, UserRole
from app.schemas.ngo import (
    NGOCreate,
    NGOPublicResponse,
    NGOResponse,
    NGOUpdate,
    NGOVerify,
)
from app.schemas.volunteer import (
    MembershipInvite,
    MembershipRespond,
    MembershipResponse,
)
from app.services import ngo_service, volunteer_service

router = APIRouter(
    prefix="/ngos",
    tags=["NGOs"],
)


@router.post(
    "",
    response_model=NGOResponse,
    status_code=status.HTTP_201_CREATED,
)
def register_ngo(
    payload: NGOCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return ngo_service.register_ngo(db=db, current_user=current_user, payload=payload)


@router.get(
    "",
    response_model=list[NGOPublicResponse],
)
def list_verified_ngos(
    city: str | None = Query(default=None),
    skip: int = Query(0, ge=0),
    limit: int = Query(20, ge=1, le=100),
    db: Session = Depends(get_db),
):
    return ngo_service.list_verified_ngos(db=db, city=city, skip=skip, limit=limit)


@router.get(
    "/me",
    response_model=list[NGOResponse],
)
def get_my_ngos(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return ngo_service.get_my_ngos(db=db, current_user=current_user)


@router.get(
    "/{ngo_id}",
    response_model=NGOPublicResponse,
)
def get_ngo_details(
    ngo_id: int,
    db: Session = Depends(get_db),
):
    return ngo_service.get_ngo_details(db=db, ngo_id=ngo_id)


@router.patch(
    "/{ngo_id}",
    response_model=NGOResponse,
)
def update_ngo(
    ngo_id: int,
    payload: NGOUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return ngo_service.update_ngo(
        db=db,
        current_user=current_user,
        ngo_id=ngo_id,
        payload=payload,
    )


@router.patch(
    "/{ngo_id}/verify",
    response_model=NGOResponse,
)
def verify_ngo(
    ngo_id: int,
    payload: NGOVerify,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles(UserRole.ADMIN)),
):
    return ngo_service.verify_ngo(
        db=db,
        current_user=current_user,
        ngo_id=ngo_id,
        payload=payload,
    )


@router.post(
    "/{ngo_id}/members",
    response_model=MembershipResponse,
    status_code=status.HTTP_201_CREATED,
)
def invite_volunteer_to_ngo(
    ngo_id: int,
    payload: MembershipInvite,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return volunteer_service.invite_volunteer_to_ngo(
        db=db,
        current_user=current_user,
        ngo_id=ngo_id,
        payload=payload,
    )


@router.get(
    "/{ngo_id}/members",
    response_model=list[MembershipResponse],
)
def list_ngo_members(
    ngo_id: int,
    skip: int = Query(0, ge=0),
    limit: int = Query(20, ge=1, le=100),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return volunteer_service.list_ngo_members(
        db=db,
        current_user=current_user,
        ngo_id=ngo_id,
        skip=skip,
        limit=limit,
    )


@router.patch(
    "/{ngo_id}/members/{membership_id}",
    response_model=MembershipResponse,
)
def respond_to_membership(
    ngo_id: int,
    membership_id: int,
    payload: MembershipRespond,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return volunteer_service.respond_to_membership(
        db=db,
        current_user=current_user,
        ngo_id=ngo_id,
        membership_id=membership_id,
        payload=payload,
    )


@router.delete(
    "/{ngo_id}/members/{membership_id}",
)
def remove_ngo_member(
    ngo_id: int,
    membership_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return volunteer_service.remove_ngo_member(
        db=db,
        current_user=current_user,
        ngo_id=ngo_id,
        membership_id=membership_id,
    )
