from pydantic import BaseModel, ConfigDict, Field, model_validator

from app.core.capabilities import resolve_user_capabilities
from app.models.user import UserRole


class UserProfileUpdate(BaseModel):
    full_name: str | None = Field(
        default=None,
        min_length=2,
        max_length=120,
    )
    bio: str | None = Field(default=None, max_length=500)
    profile_image_url: str | None = Field(default=None, max_length=500)


class UserCapabilitiesUpdate(BaseModel):
    capabilities: list[str] = Field(min_length=1)


class ChangePasswordRequest(BaseModel):
    current_password: str
    new_password: str = Field(min_length=8, max_length=128)


class UserProfileResponse(BaseModel):
    id: int
    full_name: str
    email: str
    phone: str
    bio: str | None
    profile_image_url: str | None
    role: str
    capabilities: list[str] | None = None
    account_status: str
    is_email_verified: bool
    is_phone_verified: bool

    model_config = ConfigDict(from_attributes=True)

    @model_validator(mode="after")
    def ensure_resolved_capabilities(self) -> "UserProfileResponse":
        self.capabilities = resolve_user_capabilities(
            UserRole(self.role),
            self.capabilities,
        )
        return self
