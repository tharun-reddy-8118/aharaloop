from contextlib import contextmanager

from sqlalchemy import select, update
from sqlalchemy.orm import Session

from app.models.food_image import FoodImage


@contextmanager
def image_transaction(db: Session):
    try:
        yield
        db.commit()
    except Exception:
        db.rollback()
        raise


def create_image(db: Session, image: FoodImage) -> FoodImage:
    db.add(image)
    db.flush()
    return image


def get_image_by_id(db: Session, image_id: int) -> FoodImage | None:
    return db.scalar(select(FoodImage).where(FoodImage.id == image_id))


def get_images_for_listing(
    db: Session,
    food_listing_id: int,
) -> list[FoodImage]:
    return list(
        db.scalars(
            select(FoodImage)
            .where(FoodImage.food_listing_id == food_listing_id)
            .order_by(FoodImage.is_primary.desc(), FoodImage.display_order.asc(), FoodImage.id.asc())
        ).all()
    )


def clear_primary_for_listing(db: Session, food_listing_id: int) -> None:
    db.execute(
        update(FoodImage)
        .where(FoodImage.food_listing_id == food_listing_id)
        .values(is_primary=False)
    )


def save_image(db: Session, image: FoodImage) -> FoodImage:
    db.add(image)
    db.flush()
    return image


def delete_image(db: Session, image: FoodImage) -> None:
    db.delete(image)
    db.flush()

