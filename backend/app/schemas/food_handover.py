from datetime import datetime
from pydantic import BaseModel, ConfigDict, Field, model_validator

from app.models.food_handover import HandoverStatus, HandoverType


class FoodHandoverCreate(BaseModel):
    reservation_id: int | None = Field(default=None, gt=0)
    donation_id: int | None = Field(default=None, gt=0)
    handover_type: HandoverType = HandoverType.DIRECT
    collector_id: int | None = Field(default=None, gt=0)
    handover_notes: str | None = Field(default=None, max_length=2000)

    @model_validator(mode="after")
    def validate_single_source(self):
        if (self.reservation_id is None) == (self.donation_id is None):
            raise ValueError("Provide exactly one of reservation_id or donation_id.")
        return self


class FoodHandoverVerify(BaseModel):
    received_by_name: str | None = Field(default=None, min_length=1, max_length=150)
    received_by_phone: str | None = Field(default=None, min_length=5, max_length=20)
    handover_notes: str | None = Field(default=None, max_length=2000)
    proof_image_url: str | None = Field(default=None, max_length=1000)


class FoodHandoverComplete(BaseModel):
    handover_notes: str | None = Field(default=None, max_length=2000)
    proof_image_url: str | None = Field(default=None, max_length=1000)


class FoodHandoverResponse(BaseModel):
    id: int
    food_listing_id: int
    reservation_id: int | None
    donation_id: int | None
    handover_type: HandoverType
    status: HandoverStatus
    collector_id: int | None
    handed_over_by_id: int
    received_by_name: str | None
    received_by_phone: str | None
    handover_notes: str | None
    proof_image_url: str | None
    started_at: datetime | None
    completed_at: datetime | None
    failure_reason: str | None
    created_at: datetime
    updated_at: datetime

    model_config = ConfigDict(from_attributes=True)

