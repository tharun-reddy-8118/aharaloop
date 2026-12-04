from fastapi import APIRouter, Depends , Query , status
from sqlalchemy.orm import Session
from app.db.session import get_db
from app.models.user import User
from app.schemas.food_listing import FoodListingCreate,FoodListingUpdate,FoodListingResponse
from app.api.v1.dependencies import get_current_user
from app.services import food_listing_service

router= APIRouter()

@router.post(
    "",
    response_model=FoodListingResponse,
    status_code=status.HTTP_201_CREATED,
)
def create_food_listing(payload: FoodListingCreate,db: Session = Depends(get_db),current_user: User = Depends(get_current_user)):
    return food_listing_service.create_food_listing(
        db=db,
        current_user=current_user,
        payload=payload,
    )

@router.get("",response_model=list[FoodListingResponse])
def browse_food_listings(skip: int = Query(default=0, ge=0),limit: int = Query(default=20, ge=1, le=100),db: Session = Depends(get_db)):
    return food_listing_service.browse_food_listings(
        db=db,
        skip=skip,
        limit=limit,
    )

@router.get(
    "/my",
    response_model=list[FoodListingResponse],
)
def get_my_food_listings(skip: int = Query(default=0, ge=0),limit: int = Query(default=20, ge=1, le=100),db: Session = Depends(get_db),current_user: User = Depends(get_current_user)):
    return food_listing_service.get_my_food_listings(
        db=db,
        current_user=current_user,
        skip=skip,
        limit=limit,
    )

@router.get(
    "/{listing_id}",
    response_model=FoodListingResponse,
)
def get_food_listing(
    listing_id: int,
    db: Session = Depends(get_db),
):
    return food_listing_service.get_food_listing(
        db=db,
        listing_id=listing_id,
    )


# --------------------------------------------------
# UPDATE FOOD LISTING
# --------------------------------------------------

@router.patch(
    "/{listing_id}",
    response_model=FoodListingResponse,
)
def update_food_listing(
    listing_id: int,
    payload: FoodListingUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return food_listing_service.update_food_listing(
        db=db,
        listing_id=listing_id,
        current_user=current_user,
        payload=payload,
    )


# --------------------------------------------------
# CANCEL FOOD LISTING
# --------------------------------------------------

@router.patch(
    "/{listing_id}/cancel",
    response_model=FoodListingResponse,
)
def cancel_food_listing(
    listing_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return food_listing_service.cancel_food_listing(
        db=db,
        listing_id=listing_id,
        current_user=current_user,
    )
