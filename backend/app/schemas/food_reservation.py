from datetime import datetime
from pydantic import BaseModel , ConfigDict, Field, field_validator
from app.models.food_reservation import ReservationStatus

class FoodReservationCreate(BaseModel):
    food_listing_id:int = Field(gt=0)
    quantity:int= Field(gt=0)
    recipient_message: str | None = None

    @field_validator("recipient_message")
    @classmethod
    def clean_recipient_message(cls,value:str|None)->str|None:
        if value is None:
            return None
        value=value.strip()
        return value or None

class FoodReservationReject(BaseModel):
    rejection_reason: str = Field(min_length=1, max_length=1000)

    @field_validator("rejection_reason")
    @classmethod
    def clean_rejection_reason(cls, value: str) -> str:
        cleaned = value.strip()
        if not cleaned:
            raise ValueError("Rejection reason cannot be empty.")
        return cleaned


class FoodReservationResponse(BaseModel):
    id:int
    food_listing_id:int
    quantity:int
    status: ReservationStatus
    recipient_message: str| None
    rejection_reason: str | None
    reserved_at: datetime
    expires_at: datetime | None
    collected_at: datetime | None
    created_at: datetime
    updated_at: datetime

    model_config = ConfigDict(from_attributes=True)


class DonorFoodReservationResponse(BaseModel):
    id: int
    food_listing_id: int
    listing_title: str
    recipient_id: int
    quantity: int
    status: ReservationStatus
    recipient_message: str | None
    rejection_reason: str | None
    reserved_at: datetime
    expires_at: datetime | None
    collected_at: datetime | None
    created_at: datetime
    updated_at: datetime

    model_config = ConfigDict(from_attributes=True)


class DonorFoodReservationListResponse(BaseModel):
    items: list[DonorFoodReservationResponse]
    total: int
    skip: int
    limit: int

    