from sqlalchemy.orm import Session

from app.models.food_listing import DistributionMode, FoodCategory
from app.repositories import food_discovery_repository as discovery_repo
from app.services import expiry_service


def find_nearby_food(
    db: Session,
    latitude: float,
    longitude: float,
    radius_km: float = 5.0,
    category: FoodCategory | None = None,
    distribution_mode: DistributionMode | None = None,
    is_vegetarian: bool | None = None,
    page: int = 1,
    page_size: int = 20,
) -> dict:
    expiry_service.sweep_if_stale(db)
    items, total = discovery_repo.search_nearby_listings(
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
    return {
        "items": items,
        "total": total,
        "page": page,
        "page_size": page_size,
    }

