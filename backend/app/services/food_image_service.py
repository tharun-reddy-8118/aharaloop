from fastapi import HTTPException, UploadFile, status
from sqlalchemy.orm import Session

from app.core.storage import delete_stored_file, save_food_image
from app.models.food_image import FoodImage
from app.models.user import User, UserRole
from app.repositories import food_image_repository as img_repo
from app.repositories import food_listing_repository as listing_repo
from app.schemas.food_image import FoodImageUpdate


async def upload_listing_images(
    db: Session,
    current_user: User,
    listing_id: int,
    files: list[UploadFile],
    set_first_primary: bool = False,
) -> list[FoodImage]:
    listing = listing_repo.get_food_listing_by_id(db, listing_id)
    if not listing:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Food listing not found.",
        )
    if listing.donor_id != current_user.id and current_user.role != UserRole.ADMIN:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only the listing donor can upload images.",
        )
    if not files:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="At least one image file is required.",
        )

    saved_files: list[tuple[str, str]] = []
    try:
        for f in files:
            saved_files.append(await save_food_image(f))

        with img_repo.image_transaction(db):
            existing = img_repo.get_images_for_listing(db, listing_id)
            next_order = len(existing)
            if set_first_primary:
                img_repo.clear_primary_for_listing(db, listing_id)

            created_images: list[FoodImage] = []
            for idx, (image_url, storage_key) in enumerate(saved_files):
                is_primary = (set_first_primary and idx == 0) or (
                    not existing and idx == 0
                )
                img = FoodImage(
                    food_listing_id=listing_id,
                    image_url=image_url,
                    storage_key=storage_key,
                    display_order=next_order + idx,
                    is_primary=is_primary,
                )
                created_images.append(img_repo.create_image(db, img))

        return created_images
    except Exception:
        for _, storage_key in saved_files:
            delete_stored_file(storage_key)
        raise


def list_listing_images(db: Session, listing_id: int) -> list[FoodImage]:
    listing = listing_repo.get_food_listing_by_id(db, listing_id)
    if not listing:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Food listing not found.",
        )
    return img_repo.get_images_for_listing(db, listing_id)


def update_listing_image(
    db: Session,
    current_user: User,
    image_id: int,
    payload: FoodImageUpdate,
) -> FoodImage:
    with img_repo.image_transaction(db):
        image = img_repo.get_image_by_id(db, image_id)
        if not image:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Food image not found.",
            )
        listing = listing_repo.get_food_listing_by_id(db, image.food_listing_id)
        if not listing or (
            listing.donor_id != current_user.id and current_user.role != UserRole.ADMIN
        ):
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="You do not have permission to modify this image.",
            )

        if payload.is_primary is True:
            img_repo.clear_primary_for_listing(db, image.food_listing_id)
            image.is_primary = True
        elif payload.is_primary is False:
            image.is_primary = False

        if payload.display_order is not None:
            image.display_order = payload.display_order

        return img_repo.save_image(db, image)


def delete_listing_image(
    db: Session,
    current_user: User,
    image_id: int,
) -> dict:
    storage_key: str | None = None
    with img_repo.image_transaction(db):
        image = img_repo.get_image_by_id(db, image_id)
        if not image:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Food image not found.",
            )
        listing = listing_repo.get_food_listing_by_id(db, image.food_listing_id)
        if not listing or (
            listing.donor_id != current_user.id and current_user.role != UserRole.ADMIN
        ):
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="You do not have permission to delete this image.",
            )
        storage_key = image.storage_key
        img_repo.delete_image(db, image)

    delete_stored_file(storage_key)
    return {"detail": "Image deleted."}

