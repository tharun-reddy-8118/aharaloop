from datetime import datetime
from pydantic import BaseModel, ConfigDict, Field, model_validator

from app.models.volunteer import (
    MembershipRole,
    MembershipStatus,
    VolunteerAvailability,
    VolunteerVerificationStatus,
)


class VolunteerCreate(BaseModel):
    bio: str | None = Field(default=None, max_length=1000)
    emergency_contact_name: str | None = Field(default=None, max_length=120)
    emergency_contact_phone: str | None = Field(default=None, max_length=20)
    skills: list[str] = Field(default_factory=list, max_length=50)
    preferred_activities: list[str] = Field(default_factory=list, max_length=50)
    latitude: float | None = Field(default=None, ge=-90, le=90)
    longitude: float | None = Field(default=None, ge=-180, le=180)
    preferred_travel_distance_km: int = Field(default=10, ge=1, le=200)
    availability: VolunteerAvailability = VolunteerAvailability.AVAILABLE

    @model_validator(mode="after")
    def validate_coords(self):
        if (self.latitude is None) != (self.longitude is None):
            raise ValueError("Latitude and longitude must be provided together.")
        return self


class VolunteerUpdate(BaseModel):
    bio: str | None = Field(default=None, max_length=1000)
    emergency_contact_name: str | None = Field(default=None, max_length=120)
    emergency_contact_phone: str | None = Field(default=None, max_length=20)
    skills: list[str] | None = Field(default=None, max_length=50)
    preferred_activities: list[str] | None = Field(default=None, max_length=50)
    latitude: float | None = Field(default=None, ge=-90, le=90)
    longitude: float | None = Field(default=None, ge=-180, le=180)
    preferred_travel_distance_km: int | None = Field(default=None, ge=1, le=200)
    availability: VolunteerAvailability | None = None
    is_active: bool | None = None

    @model_validator(mode="after")
    def validate_coords(self):
        if (self.latitude is None) != (self.longitude is None):
            raise ValueError("Latitude and longitude must be provided together.")
        return self


class VolunteerVerify(BaseModel):
    verification_status: VolunteerVerificationStatus


class VolunteerResponse(BaseModel):
    id: int
    user_id: int
    bio: str | None
    emergency_contact_name: str | None
    emergency_contact_phone: str | None
    skills: list[str]
    preferred_activities: list[str]
    latitude: float | None
    longitude: float | None
    preferred_travel_distance_km: int
    verification_status: VolunteerVerificationStatus
    availability: VolunteerAvailability
    is_active: bool
    verified_at: datetime | None
    created_at: datetime
    updated_at: datetime

    model_config = ConfigDict(from_attributes=True)


class MembershipInvite(BaseModel):
    volunteer_id: int = Field(gt=0)
    role: MembershipRole = MembershipRole.VOLUNTEER


class MembershipRespond(BaseModel):
    status: MembershipStatus


class MembershipResponse(BaseModel):
    id: int
    ngo_id: int
    volunteer_id: int
    role: MembershipRole
    status: MembershipStatus
    joined_at: datetime | None
    created_at: datetime
    updated_at: datetime

    model_config = ConfigDict(from_attributes=True)

