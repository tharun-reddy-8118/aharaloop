
from fastapi import APIRouter

from app.api.v1.endpoints import (
    admin,
    auth,
    food_discovery,
    food_distributions,
    food_donations,
    food_feedback,
    food_handovers,
    food_images,
    food_listings,
    food_reservations,
    food_safety,
    ngos,
    notifications,
    user,
    volunteers,
)


api_router = APIRouter()

api_router.include_router(
    auth.router,
    prefix="/auth",
    tags=["Authentication"],
)

api_router.include_router(
    user.router,
    prefix="/users",
    tags=["Users"],
)

api_router.include_router(
    food_listings.router,
    prefix="/food-listings",
    tags=["Food Listings"],
)

api_router.include_router(food_reservations.router)

api_router.include_router(food_handovers.router)

api_router.include_router(ngos.router)

api_router.include_router(volunteers.router)

api_router.include_router(food_donations.router)

api_router.include_router(food_distributions.router)

api_router.include_router(food_safety.safety_router)

api_router.include_router(food_safety.quality_router)

api_router.include_router(food_images.router)

api_router.include_router(food_discovery.router)

api_router.include_router(notifications.router)

api_router.include_router(food_feedback.router)

api_router.include_router(admin.router)