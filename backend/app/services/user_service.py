from fastapi import HTTPException, status
from sqlalchemy.orm import Session

from app.core.capabilities import normalize_self_service_capabilities
from app.core.security import hash_password, verify_password
from app.models.user import AccountStatus, User
from app.repositories import user_repository
from app.schemas.user import (
    ChangePasswordRequest,
    UserCapabilitiesUpdate,
    UserProfileUpdate,
)


def update_profile(db:Session,current_user:User,payload:UserProfileUpdate):
    updates=payload.model_dump(exclude_unset=True)

    for field , value in  updates.items():
        setattr(current_user,field,value)

    return user_repository.update_user_profile(db,current_user)


def update_capabilities(
    db: Session,
    current_user: User,
    payload: UserCapabilitiesUpdate,
):
    current_user.capabilities = normalize_self_service_capabilities(
        requested=payload.capabilities,
        role=current_user.role,
    )
    return user_repository.update_user_profile(db, current_user)

def change_password(db:Session,current_user:User,payload:ChangePasswordRequest):
    if not verify_password(payload.current_password,current_user.hashed_password):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Current password is incorrect",
        )
    if payload.current_password== payload.new_password:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="New password must be different",
        )
    current_user.hashed_password=hash_password(payload.new_password)
    return user_repository.update_user_profile(db,current_user)

def deactivate_account(db:Session,current_user:User):
    current_user.is_active=False
    current_user.account_status = AccountStatus.DEACTIVATED

    return user_repository.deactivate_user(db,current_user)
    
