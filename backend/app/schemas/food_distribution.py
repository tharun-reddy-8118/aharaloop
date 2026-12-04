from datetime import datetime
from pydantic import BaseModel, ConfigDict, Field

from app.models.food_distribution import DistributionStatus
from app.models.food_donation import DonationStatus


class FoodDonationCreate(BaseModel):
    food_listing_id: int = Field(gt=0)
    ngo_id: int = Field(gt=0)
    quantity: int = Field(gt=0)
    ngo_message: str | None = Field(default=None, max_length=2000)


class FoodDonationResponse(BaseModel):
    id: int
    food_listing_id: int
    ngo_id: int
    requested_by_id: int
    quantity: int
    status: DonationStatus
    ngo_message: str | None
    rejection_reason: str | None
    accepted_at: datetime | None
    collected_at: datetime | None
    distributed_at: datetime | None
    created_at: datetime
    updated_at: datetime

    model_config = ConfigDict(from_attributes=True)


class FoodDistributionCreate(BaseModel):
    donation_id: int = Field(gt=0)
    recipient_id: int = Field(gt=0)
    quantity: int = Field(gt=0)
    recipient_notes: str | None = Field(default=None, max_length=2000)
    delivery_address: str | None = Field(default=None, max_length=500)


class FoodDistributionAssign(BaseModel):
    volunteer_id: int = Field(gt=0)


class FoodDistributionComplete(BaseModel):
    proof_image_url: str | None = Field(default=None, max_length=1000)
    recipient_notes: str | None = Field(default=None, max_length=2000)


class FoodDistributionResponse(BaseModel):
    id: int
    donation_id: int
    recipient_id: int
    volunteer_id: int | None
    quantity: int
    status: DistributionStatus
    recipient_notes: str | None
    delivery_address: str | None
    proof_image_url: str | None
    delivered_at: datetime | None
    failure_reason: str | None
    created_at: datetime
    updated_at: datetime

    model_config = ConfigDict(from_attributes=True)

