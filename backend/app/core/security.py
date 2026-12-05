from datetime import datetime, timedelta, timezone
import jwt
from pwdlib import PasswordHash
from app.core.config import settings

password_hash=PasswordHash.recommended()

def hash_password(password:str)->str:
    return password_hash.hash(password)

def verify_password(plain_password:str,hashed_password:str)->bool:
    return password_hash.verify(plain_password,hashed_password)



def create_access_token(user_id:int)->str:
    now=datetime.now(timezone.utc)

    payload: dict = {
        "sub": str(user_id),
        "iat": now,
    }
    if settings.ACCESS_TOKEN_EXPIRE_MINUTES > 0:
        payload["exp"] = now + timedelta(
            minutes=settings.ACCESS_TOKEN_EXPIRE_MINUTES
        )

    return jwt.encode(
        payload,
        settings.JWT_SECRET_KEY,
        algorithm=settings.JWT_ALGORITHM
    )

def decode_access_token(token:str)->dict:
    payload = jwt.decode(
        token,
        settings.JWT_SECRET_KEY,
        algorithms=[settings.JWT_ALGORITHM]
    )
    if payload.get("purpose") is not None:
        raise jwt.InvalidTokenError("Invalid access token purpose")
    return payload


def create_email_activation_token(user_id: int, email: str) -> str:
    now = datetime.now(timezone.utc)
    expire = now + timedelta(minutes=settings.EMAIL_ACTIVATION_EXPIRE_MINUTES)
    payload = {
        "sub": str(user_id),
        "email": email,
        "purpose": "email_activation",
        "iat": now,
        "exp": expire,
    }
    return jwt.encode(
        payload,
        settings.JWT_SECRET_KEY,
        algorithm=settings.JWT_ALGORITHM,
    )


def decode_email_activation_token(token: str) -> dict:
    payload = jwt.decode(
        token,
        settings.JWT_SECRET_KEY,
        algorithms=[settings.JWT_ALGORITHM],
    )
    if payload.get("purpose") != "email_activation":
        raise jwt.InvalidTokenError("Invalid email activation token")
    return payload
    