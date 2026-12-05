from datetime import datetime, timedelta, timezone
import secrets

from fastapi import HTTPException, status
import jwt
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.core.capabilities import (
    Capability,
    ROLE_CAPABILITIES,
    normalize_self_service_capabilities,
)
from app.core.config import settings
from app.core.email import send_activation_email
from app.core.security import (
    create_access_token,
    create_email_activation_token,
    decode_email_activation_token,
    hash_password,
    verify_password,
)
from app.models.notification import NotificationType
from app.models.user import AccountStatus, User, UserRole
from app.repositories import user_repository
from app.schemas.auth import UserLogin, UserRegister
from app.services import notification_service

PUBLIC_ROLES = {
    "DONOR": UserRole.DONOR,
    "RECIPIENT": UserRole.RECIPIENT,
    "VOLUNTEER": UserRole.VOLUNTEER,
}


def _resolve_public_base_url(request_base_url: str | None) -> str:
    raw = settings.APP_PUBLIC_URL or request_base_url or "http://localhost:8000"
    return raw.rstrip("/")


def _prepare_and_send_activation(user: User, request_base_url: str | None) -> None:
    code = f"{secrets.randbelow(1_000_000):06d}"
    user.email_verification_code_hash = hash_password(code)
    user.email_verification_expires_at = datetime.now(timezone.utc) + timedelta(
        minutes=settings.EMAIL_ACTIVATION_EXPIRE_MINUTES
    )
    token = create_email_activation_token(user.id, user.email)
    base_url = _resolve_public_base_url(request_base_url)
    activation_link = f"{base_url}/api/v1/auth/verify-email?token={token}"
    send_activation_email(
        to_email=user.email,
        full_name=user.full_name,
        verification_code=code,
        activation_link=activation_link,
    )


def _mark_user_email_activated(db: Session, user: User) -> User:
    was_pending = user.account_status == AccountStatus.PENDING or not user.is_email_verified
    if was_pending:
        user.is_email_verified = True
        user.email_verified_at = datetime.now(timezone.utc)
        if user.account_status == AccountStatus.PENDING:
            user.account_status = AccountStatus.ACTIVE
    user.email_verification_code_hash = None
    user.email_verification_expires_at = None
    db.add(user)
    if was_pending:
        notification_service.send_internal_notification(
            db,
            user_id=user.id,
            notification_type=NotificationType.SYSTEM,
            title="Welcome to AharaLoop!",
            message="Your account is verified and ready to share or rescue surplus food.",
            data={"user_id": user.id},
        )
    db.commit()
    db.refresh(user)
    return user


def register_user(
    db: Session,
    payload: UserRegister,
    request_base_url: str | None = None,
):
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
        is_email_verified=False,
    )

    try:
        db.add(user)
        db.flush()
        _prepare_and_send_activation(user, request_base_url)
        db.commit()
        db.refresh(user)
        return user
    except IntegrityError:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Email or phone number is already registered",
        )
    except Exception:
        db.rollback()
        raise


def verify_email_token(db: Session, token: str) -> User:
    try:
        payload = decode_email_activation_token(token)
        user_id = int(payload.get("sub", ""))
        token_email = str(payload.get("email", "")).strip().lower()
    except (jwt.InvalidTokenError, ValueError, TypeError):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid or expired activation link.",
        )

    user = user_repository.get_user_by_id(db, user_id)
    if not user or user.email.lower() != token_email:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Account not found for this activation link.",
        )

    if user.account_status in {AccountStatus.SUSPENDED, AccountStatus.DEACTIVATED}:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="This account cannot be activated.",
        )

    return _mark_user_email_activated(db, user)


def verify_email_code(db: Session, email: str, code: str) -> dict:
    normalized_email = str(email).strip().lower()
    user = user_repository.get_user_by_email(db, normalized_email)
    if not user:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid activation email or code.",
        )

    if user.account_status in {AccountStatus.SUSPENDED, AccountStatus.DEACTIVATED}:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="This account is not active.",
        )

    if user.account_status == AccountStatus.ACTIVE and user.is_email_verified:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Account is already activated. Please sign in.",
        )

    if not user.email_verification_code_hash or not user.email_verification_expires_at:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="No active verification code found. Please resend the email.",
        )

    expires_at = user.email_verification_expires_at
    if expires_at.tzinfo is None:
        expires_at = expires_at.replace(tzinfo=timezone.utc)
    if expires_at < datetime.now(timezone.utc):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Verification code has expired. Please request a new code.",
        )

    if not verify_password(code.strip(), user.email_verification_code_hash):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Incorrect 6-digit activation code.",
        )

    user = _mark_user_email_activated(db, user)
    user.last_login_at = datetime.now(timezone.utc)
    db.commit()
    db.refresh(user)

    access_token = create_access_token(user.id)
    return {
        "access_token": access_token,
        "token_type": "bearer",
        "user": user,
    }


def resend_verification_email(
    db: Session,
    email: str,
    request_base_url: str | None = None,
) -> dict:
    normalized_email = str(email).strip().lower()
    user = user_repository.get_user_by_email(db, normalized_email)
    if (
        user
        and user.is_active
        and user.account_status == AccountStatus.PENDING
    ):
        try:
            _prepare_and_send_activation(user, request_base_url)
            db.add(user)
            db.commit()
            db.refresh(user)
        except Exception:
            db.rollback()
            raise

    return {
        "detail": "If an unactivated account exists for this email, a fresh activation link and 6-digit code have been sent."
    }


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

    if user.account_status == AccountStatus.PENDING:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Account not activated yet. Please verify your email via the activation link or 6-digit code.",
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
