from fastapi import APIRouter , Depends, status
from sqlalchemy.orm import Session
from app.db.session import get_db
from app.models.user import User

from app.schemas.user import (
    ChangePasswordRequest,
    UserCapabilitiesUpdate,
    UserProfileResponse,
    UserProfileUpdate,
)
from app.api.v1.dependencies import get_current_user
from app.services import user_service

router=APIRouter()

@router.get("/me",response_model=UserProfileResponse)
def get_my_profile(current_user:User=Depends(get_current_user)):
    return current_user

@router.patch("/me",response_model=UserProfileResponse)
def update_my_profile(payload: UserProfileUpdate,db: Session = Depends(get_db),current_user: User = Depends(get_current_user),
):
    return user_service.update_profile(
        db,
        current_user,
        payload,
    )
@router.patch("/me/capabilities", response_model=UserProfileResponse)
def update_my_capabilities(
    payload: UserCapabilitiesUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return user_service.update_capabilities(
        db,
        current_user,
        payload,
    )


@router.patch("/me/password",status_code=status.HTTP_200_OK)
def update_password(payload:ChangePasswordRequest,db:Session=Depends(get_db),current_user:User=Depends(get_current_user)):
    user_service.change_password(db,current_user,payload)

    return {
        "message": "Password changed successfully"
    }

@router.delete("/me",status_code=status.HTTP_200_OK)
def deactivate_my_account(db: Session = Depends(get_db),current_user: User = Depends(get_current_user)):
    user_service.deactivate_account(db,current_user)

    return {
        "message": "Account deactivated successfully"
    }
