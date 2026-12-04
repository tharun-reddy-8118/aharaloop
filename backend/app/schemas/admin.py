from datetime import datetime
from pydantic import BaseModel, ConfigDict

from app.models.user import AccountStatus, UserRole


class AdminUserStatusUpdate(BaseModel):
    account_status: AccountStatus
    is_active: bool | None = None


class AdminUserResponse(BaseModel):
    id: int
    full_name: str
    email: str
    phone: str
    role: UserRole
    account_status: AccountStatus
    is_active: bool
    is_email_verified: bool
    is_phone_verified: bool
    created_at: datetime
    updated_at: datetime

    model_config = ConfigDict(from_attributes=True)


class AdminDashboardResponse(BaseModel):
    total_users: int
    total_listings: int
    available_listings: int
    total_reservations: int
    pending_ngos: int
    pending_volunteers: int
    open_quality_reports: int
    total_distributions: int


class AuditLogResponse(BaseModel):
    id: int
    actor_id: int | None
    action: str
    entity_type: str
    entity_id: str | None
    description: str | None
    old_values: dict | None
    new_values: dict | None
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)

