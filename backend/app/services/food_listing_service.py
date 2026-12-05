from datetime import datetime,timezone
from fastapi import HTTPException, status
from sqlalchemy.orm import Session
from geoalchemy2.elements import WKTElement

from app.api.v1.dependencies import get_user_capabilities
from app.core.capabilities import Capability
from app.models.notification import NotificationType
from app.models.user import User, UserRole
from app.models.food_listing import FoodListing,FoodListingStatus
from app.schemas.food_listing import FoodListingUpdate, FoodListingCreate
from app.repositories import food_listing_repository
from app.services import expiry_service, notification_service


# --------------------------------------------------
# AUTHORIZATION
# --------------------------------------------------
def validate_donor(user:User)->None:
    if Capability.CAN_DONATE not in get_user_capabilities(user):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Your account does not have donating capability enabled.",
        )

def get_owned_listing(db:Session,listing_id:int, donor_id:int)->FoodListing:
    listing=food_listing_repository.get_food_listing_by_id(db,listing_id)
    if not listing or listing.donor_id != donor_id:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Food listing not found",
        )
    return listing

# --------------------------------------------------
# POSTGIS LOCATION
# --------------------------------------------------
def create_pickup_location(latitude:float,longitude:float)->WKTElement:
    return WKTElement(
        f"POINT({longitude} {latitude})",
        srid=4326,
    )

def validate_listing_availability(
    prepared_at:datetime,
    available_from: datetime,
    available_until: datetime,
    expires_at: datetime
)->None:
    if prepared_at > available_from :
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Preparation time cannot be after availability starts",
        )
    if available_until <= available_from:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Availability end must be after availability start",
        )
    if available_until  > expires_at:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Availability cannot extend beyond food expiry",
        )

def create_food_listing(db:Session,current_user:User,payload:FoodListingCreate)->dict:
    validate_donor(current_user)

    validate_listing_availability(
        prepared_at=payload.prepared_at,
        available_from=payload.available_from,
        available_until=payload.available_until,
        expires_at=payload.expires_at,
    )
    listing = FoodListing(
        donor_id=current_user.id,

        title=payload.title,
        description=payload.description,

        category=payload.category,

        quantity=payload.quantity,
        quantity_unit=payload.quantity_unit,

        distribution_mode=payload.distribution_mode,

        pickup_address=payload.pickup_address,

        pickup_location=create_pickup_location(
            payload.latitude,
            payload.longitude,
        ),

        prepared_at=payload.prepared_at,
        available_from=payload.available_from,
        available_until=payload.available_until,
        expires_at=payload.expires_at,

        storage_type=payload.storage_type,
        allergen_info=payload.allergen_info,
        is_vegetarian=payload.is_vegetarian,

        status=FoodListingStatus.AVAILABLE,
        food_safety_verified=False,
    )
    created_listing = food_listing_repository.create_food_listing(
        db,
        listing,
    )
    notification_service.send_internal_notification(
        db,
        user_id=current_user.id,
        notification_type=NotificationType.FOOD_LISTING,
        title="Food Listing Published",
        message=f"'{created_listing.title}' ({created_listing.quantity} {created_listing.quantity_unit}) is now live for nearby rescue.",
        data={"food_listing_id": created_listing.id},
    )
    db.commit()
    return food_listing_repository.get_food_listing_response(
        db,
        created_listing,
    )

def get_food_listing(db:Session,listing_id:int)->dict:
    listing = food_listing_repository.get_food_listing_by_id(
        db,
        listing_id,
    )
    if not listing:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Food listing not found",
        )
    return food_listing_repository.get_food_listing_response(
        db,
        listing,
    )

def get_my_food_listings(db: Session,current_user: User,skip: int = 0,limit: int = 20) -> list[dict]:

    validate_donor(current_user)
    expiry_service.sweep_if_stale(db)

    listings = food_listing_repository.get_donor_listings(
        db=db,
        donor_id=current_user.id,
        skip=skip,
        limit=limit,
    )
    return food_listing_repository.get_food_listing_responses(
        db,
        listings,
    )

def browse_food_listings(db: Session,skip: int = 0,limit: int = 20 ) -> list[dict]:
    expiry_service.sweep_if_stale(db)

    listings = food_listing_repository.get_available_listings(
        db=db,
        skip=skip,
        limit=limit,
    )
    return food_listing_repository.get_food_listing_responses(
        db,
        listings,
    )

def update_food_listing(db: Session,listing_id: int,current_user: User,payload: FoodListingUpdate) -> dict:

    validate_donor(current_user)

    listing = get_owned_listing(
        db,
        listing_id,
        current_user.id,
    )

    if listing.status != FoodListingStatus.AVAILABLE:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Only available listings can be updated",
        )

    updates = payload.model_dump(exclude_unset=True)

    # Extract coordinates separately.
    latitude = updates.pop("latitude", None)
    longitude = updates.pop("longitude", None)

    if latitude is not None and longitude is not None:
        listing.pickup_location = create_pickup_location(
            latitude,
            longitude,
        )

    # Apply remaining permitted fields.
    for field, value in updates.items():

        if value is None and field != "description":
            continue

        setattr(listing, field, value)

    # Validate the complete availability window.
    validate_listing_availability(
        prepared_at=listing.prepared_at,
        available_from=listing.available_from,
        available_until=listing.available_until,
        expires_at=listing.expires_at,
    )

    updated_listing = food_listing_repository.update_food_listing(
        db,
        listing,
    )
    return food_listing_repository.get_food_listing_response(
        db,
        updated_listing,
    )


# --------------------------------------------------
# CANCEL FOOD LISTING
# --------------------------------------------------

def cancel_food_listing(db: Session,listing_id: int,current_user: User) -> dict:

    validate_donor(current_user)

    listing = get_owned_listing(
        db,
        listing_id,
        current_user.id,
    )

    if listing.status != FoodListingStatus.AVAILABLE:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Only available listings can be cancelled",
        )

    cancelled_listing = food_listing_repository.cancel_food_listing(
        db,
        listing,
    )
    return food_listing_repository.get_food_listing_response(
        db,
        cancelled_listing,
    )

