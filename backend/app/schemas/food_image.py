from datetime import datetime
from pydantic import BaseModel, ConfigDict, Field


class FoodImageUpdate(BaseModel):
    display_order: int | None = Field(default=None, ge=0)
    is_primary: bool | None = None


class FoodImageResponse(BaseModel):
    id: int
    food_listing_id: int
    image_url: str
    display_order: int
    is_primary: bool
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)

