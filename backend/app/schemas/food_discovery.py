from datetime import datetime
from pydantic import BaseModel, ConfigDict

from app.models.food_listing import (
    DistributionMode,
    FoodCategory,
    FoodListingStatus,
    StorageType,
)


class NearbyFoodListingResponse(BaseModel):
    id: int
    donor_id: int
    title: str
    description: str | None
    category: FoodCategory
    quantity: int
    remaining_quantity: int
    quantity_unit: str
    distribution_mode: DistributionMode
    status: FoodListingStatus
    pickup_address: str
    latitude: float
    longitude: float
    distance_km: float
    prepared_at: datetime
    available_from: datetime
    available_until: datetime
    expires_at: datetime
    storage_type: StorageType
    allergen_info: list[str]
    is_vegetarian: bool
    food_safety_verified: bool
    created_at: datetime
    updated_at: datetime

    model_config = ConfigDict(from_attributes=True)


class NearbyFoodDiscoveryResponse(BaseModel):
    items: list[NearbyFoodListingResponse]
    total: int
    page: int
    page_size: int

