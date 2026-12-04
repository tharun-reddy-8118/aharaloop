from datetime import datetime
from pydantic import BaseModel, ConfigDict, EmailStr, Field

from app.models.ngo import NGOOperationalStatus, NGOVerificationStatus


class NGOCreate(BaseModel):
    name: str = Field(min_length=2, max_length=200)
    description: str | None = Field(default=None, max_length=5000)
    registration_number: str = Field(min_length=2, max_length=100)
    registration_type: str | None = Field(default=None, max_length=100)
    website_url: str | None = Field(default=None, max_length=500)
    contact_person: str = Field(min_length=2, max_length=120)
    contact_email: EmailStr
    contact_phone: str = Field(min_length=5, max_length=20)
    address_line: str = Field(min_length=3, max_length=300)
    city: str = Field(min_length=2, max_length=100)
    state: str = Field(min_length=2, max_length=100)
    postal_code: str = Field(min_length=3, max_length=15)
    country: str = Field(default="India", min_length=2, max_length=100)
    latitude: float = Field(ge=-90, le=90)
    longitude: float = Field(ge=-180, le=180)
    verification_document_url: str | None = Field(default=None, max_length=500)


class NGOUpdate(BaseModel):
    name: str | None = Field(default=None, min_length=2, max_length=200)
    description: str | None = Field(default=None, max_length=5000)
    registration_type: str | None = Field(default=None, max_length=100)
    website_url: str | None = Field(default=None, max_length=500)
    contact_person: str | None = Field(default=None, min_length=2, max_length=120)
    contact_email: EmailStr | None = None
    contact_phone: str | None = Field(default=None, min_length=5, max_length=20)
    address_line: str | None = Field(default=None, min_length=3, max_length=300)
    city: str | None = Field(default=None, min_length=2, max_length=100)
    state: str | None = Field(default=None, min_length=2, max_length=100)
    postal_code: str | None = Field(default=None, min_length=3, max_length=15)
    country: str | None = Field(default=None, min_length=2, max_length=100)
    latitude: float | None = Field(default=None, ge=-90, le=90)
    longitude: float | None = Field(default=None, ge=-180, le=180)
    verification_document_url: str | None = Field(default=None, max_length=500)
    operational_status: NGOOperationalStatus | None = None
    is_accepting_donations: bool | None = None


class NGOVerify(BaseModel):
    verification_status: NGOVerificationStatus
    verification_remarks: str | None = Field(default=None, max_length=2000)


class NGOPublicResponse(BaseModel):
    id: int
    name: str
    description: str | None
    registration_number: str
    registration_type: str | None
    website_url: str | None
    primary_admin_id: int
    contact_person: str
    contact_email: str
    contact_phone: str
    address_line: str
    city: str
    state: str
    postal_code: str
    country: str
    latitude: float
    longitude: float
    verification_status: NGOVerificationStatus
    verified_at: datetime | None
    operational_status: NGOOperationalStatus
    is_accepting_donations: bool
    created_at: datetime
    updated_at: datetime

    model_config = ConfigDict(from_attributes=True)


class NGOResponse(NGOPublicResponse):
    verification_document_url: str | None
    verification_remarks: str | None

