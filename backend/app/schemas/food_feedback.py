from datetime import datetime
from pydantic import BaseModel, ConfigDict, Field


class FoodFeedbackCreate(BaseModel):
    handover_id: int = Field(gt=0)
    rating: int = Field(ge=1, le=5)
    comments: str | None = Field(default=None, max_length=2000)


class FoodFeedbackUpdate(BaseModel):
    rating: int | None = Field(default=None, ge=1, le=5)
    comments: str | None = Field(default=None, max_length=2000)


class FoodFeedbackResponse(BaseModel):
    id: int
    handover_id: int
    food_listing_id: int
    recipient_id: int
    rating: int
    comments: str | None
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)

