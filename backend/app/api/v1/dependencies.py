from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from sqlalchemy.orm import Session
import jwt

from app.core.capabilities import (
    Capability,
    ROLE_CAPABILITIES,
    resolve_user_capabilities,
)
from app.db.session import get_db
from app.models.user import User, AccountStatus, UserRole
from app.repositories import user_repository
from app.core.security import decode_access_token

bearer_scheme = HTTPBearer()

def get_current_user(credentials: HTTPAuthorizationCredentials = Depends(bearer_scheme),db:Session=Depends(get_db))->User:
    credentials_exception = HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Invalid or expired authentication token",
        headers={"WWW-Authenticate": "Bearer"},
    )
    try:
        payload = decode_access_token(credentials.credentials)
        subject = payload.get("sub")
        if not subject:
            raise credentials_exception
        user_id=int(subject)
    except (jwt.InvalidTokenError, ValueError, TypeError):
        raise credentials_exception

    user=user_repository.get_user_by_id(db,user_id)

    if not user:
        raise credentials_exception

    if (
        not user.is_active
        or user.account_status in {
            AccountStatus.PENDING,
            AccountStatus.SUSPENDED,
            AccountStatus.DEACTIVATED,
        }
    ):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Account is not active. Please complete email activation if pending.",
        )

    return user

def require_roles(*allowed_roles: UserRole):
    def role_checker(
        current_user: User = Depends(get_current_user),
    ):
        if current_user.role not in allowed_roles:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="You do not have permission to access this resource",
            )

        return current_user

    return role_checker


def get_user_capabilities(user: User) -> set[Capability]:
    resolved = resolve_user_capabilities(user.role, getattr(user, "capabilities", None))
    return {Capability(raw) for raw in resolved}


def require_capabilities(*required: Capability):
    def capability_checker(current_user: User = Depends(get_current_user)):
        user_caps = get_user_capabilities(current_user)
        if not set(required).issubset(user_caps):
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="You do not have the required capability for this action.",
            )
        return current_user

    return capability_checker
