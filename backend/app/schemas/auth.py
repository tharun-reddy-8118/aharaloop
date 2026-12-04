from pydantic import BaseModel, ConfigDict, EmailStr, Field, model_validator

from app.core.capabilities import resolve_user_capabilities
from app.models.user import UserRole


class UserRegister(BaseModel):
    full_name: str = Field(min_length=3, max_length=50)
    email: EmailStr
    phone: str = Field(min_length=10, max_length=20)
    password: str = Field(min_length=8, max_length=128)
    role: str | None = None
    capabilities: list[str] | None = None


class UserLogin(BaseModel):
    email_or_phone: str = Field(min_length=3, max_length=255)
    password: str = Field(min_length=1, max_length=128)


class VerifyEmailCodeRequest(BaseModel):
    email: EmailStr
    code: str = Field(min_length=6, max_length=6, pattern=r"^\d{6}$")


class ResendVerificationRequest(BaseModel):
    email: EmailStr


class MessageResponse(BaseModel):
    detail: str


class UserResponse(BaseModel):
    id: int
    full_name: str
    email: str
    phone: str
    role: str
    capabilities: list[str] | None = None
    account_status: str
    is_email_verified: bool
    is_phone_verified: bool

    model_config = ConfigDict(from_attributes=True)

    @model_validator(mode="after")
    def ensure_resolved_capabilities(self) -> "UserResponse":
        self.capabilities = resolve_user_capabilities(
            UserRole(self.role),
            self.capabilities,
        )
        return self


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserResponse
