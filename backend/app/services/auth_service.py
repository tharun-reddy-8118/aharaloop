from datetime import datetime, timezone
from fastapi import HTTPException, status
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.core.capabilities import (
    Capability,
    ROLE_CAPABILITIES,
    normalize_self_service_capabilities,
)
from app.core.security import create_access_token, hash_password, verify_password
from app.models.user import AccountStatus, User, UserRole
from app.repositories import user_repository
from app.schemas.auth import UserLogin, UserRegister

PUBLIC_ROLES = {
    "DONOR": UserRole.DONOR,
    "RECIPIENT": UserRole.RECIPIENT,
    "VOLUNTEER": UserRole.VOLUNTEER,
}


def register_user(db: Session, payload: UserRegister):
    email = str(payload.email).strip().lower()
    phone = payload.phone.strip()

    if payload.capabilities is not None:
        normalized_caps = normalize_self_service_capabilities(payload.capabilities)
        if payload.role is not None:
            role_name = payload.role.strip().upper()
            if role_name not in PUBLIC_ROLES:
                raise HTTPException(
                    status_code=status.HTTP_403_FORBIDDEN,
                    detail="This role cannot be assigned through public registration",
                )
            assigned_role = PUBLIC_ROLES[role_name]
        elif Capability.CAN_DONATE.value in normalized_caps:
            assigned_role = UserRole.DONOR
        elif Capability.CAN_VOLUNTEER.value in normalized_caps:
            assigned_role = UserRole.VOLUNTEER
        else:
            assigned_role = UserRole.RECIPIENT
    else:
        role_name = (payload.role or "RECIPIENT").strip().upper()
        if role_name not in PUBLIC_ROLES:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="This role cannot be assigned through public registration",
            )
        assigned_role = PUBLIC_ROLES[role_name]
        normalized_caps = sorted(c.value for c in ROLE_CAPABILITIES[assigned_role])

    if user_repository.get_user_by_email(db, email):
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Email is already registered",
        )

    if user_repository.get_user_by_phone(db, phone):
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Phone number is already registered",
        )

    user = User(
        full_name=payload.full_name.strip(),
        email=email,
        phone=phone,
        hashed_password=hash_password(payload.password),
        role=assigned_role,
        capabilities=normalized_caps,
        account_status=AccountStatus.PENDING,
        is_active=True,
    )

    try:
        return user_repository.create_user(db, user)
    except IntegrityError:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Email or phone number is already registered",
        )


def login_user(db: Session, payload: UserLogin):
    identifier = payload.email_or_phone.strip()
    if "@" in identifier:
        identifier = identifier.lower()

    user = user_repository.get_user_by_email_or_phone(db, identifier)

    if not user or not verify_password(payload.password, user.hashed_password):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email/phone or password",
            headers={"WWW-Authenticate": "Bearer"},
        )

    if (
        not user.is_active
        or user.account_status in {AccountStatus.SUSPENDED, AccountStatus.DEACTIVATED}
    ):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Your account is not currently active",
        )

    user.last_login_at = datetime.now(timezone.utc)
    user_repository.update_user(db, user)
    access_token = create_access_token(user.id)

    return {
        "access_token": access_token,
        "token_type": "bearer",
        "user": user,
    }
