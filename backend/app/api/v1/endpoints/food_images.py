from fastapi import APIRouter, Depends, File, Query, UploadFile, status
from sqlalchemy.orm import Session

from app.api.v1.dependencies import get_current_user
from app.db.session import get_db
from app.models.user import User
from app.schemas.food_image import FoodImageResponse, FoodImageUpdate
from app.services import food_image_service

router = APIRouter(tags=["Food Images"])


@router.post(
    "/food-listings/{listing_id}/images",
    response_model=list[FoodImageResponse],
    status_code=status.HTTP_201_CREATED,
)
async def upload_listing_images(
    listing_id: int,
    files: list[UploadFile] = File(...),
    set_first_primary: bool = Query(default=False),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return await food_image_service.upload_listing_images(
        db=db,
        current_user=current_user,
        listing_id=listing_id,
        files=files,
        set_first_primary=set_first_primary,
    )


@router.get(
    "/food-listings/{listing_id}/images",
    response_model=list[FoodImageResponse],
)
def list_listing_images(
    listing_id: int,
    db: Session = Depends(get_db),
):
    return food_image_service.list_listing_images(db=db, listing_id=listing_id)


@router.patch(
    "/food-images/{image_id}",
    response_model=FoodImageResponse,
)
def update_listing_image(
    image_id: int,
    payload: FoodImageUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return food_image_service.update_listing_image(
        db=db,
        current_user=current_user,
        image_id=image_id,
        payload=payload,
    )


@router.delete(
    "/food-images/{image_id}",
)
def delete_listing_image(
    image_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return food_image_service.delete_listing_image(
        db=db,
        current_user=current_user,
        image_id=image_id,
    )

