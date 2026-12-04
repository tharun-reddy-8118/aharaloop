from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.db.session import get_db
from app.models.food_listing import DistributionMode, FoodCategory
from app.schemas.food_discovery import NearbyFoodDiscoveryResponse
from app.services import food_discovery_service

router = APIRouter(
    prefix="/food-discovery",
    tags=["Food Discovery"],
)


@router.get(
    "/nearby",
    response_model=NearbyFoodDiscoveryResponse,
)
def find_nearby_food(
    latitude: float = Query(..., ge=-90, le=90),
    longitude: float = Query(..., ge=-180, le=180),
    radius_km: float = Query(default=5.0, gt=0, le=100),
    category: FoodCategory | None = Query(default=None),
    distribution_mode: DistributionMode | None = Query(default=None),
    is_vegetarian: bool | None = Query(default=None),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    db: Session = Depends(get_db),
):
    return food_discovery_service.find_nearby_food(
        db=db,
        latitude=latitude,
        longitude=longitude,
        radius_km=radius_km,
        category=category,
        distribution_mode=distribution_mode,
        is_vegetarian=is_vegetarian,
        page=page,
        page_size=page_size,
    )

