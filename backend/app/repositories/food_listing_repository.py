from sqlalchemy import select, desc, func
from sqlalchemy.orm import Session
from app.models.food_listing import (FoodListing,FoodListingStatus)
from datetime import datetime, timezone

def create_food_listing(db:Session,listing:FoodListing)->FoodListing:
    db.add(listing)
    db.commit()
    db.refresh(listing)

    return listing

def get_food_listing_by_id(db:Session,listing_id:int)->FoodListing | None:
    statement= select(FoodListing).where(FoodListing.id==listing_id)
    return db.execute(statement).scalar_one_or_none()

def get_donor_listings(db:Session,donor_id:int,skip:int=0,limit:int=20)->list[FoodListing]:
    statement= (
        select(FoodListing)
        .where(FoodListing.donor_id==donor_id)
        .order_by(desc(FoodListing.created_at))
        .offset(skip)
        .limit(limit)
    )
    return list(db.execute(statement).scalars().all())

def get_available_listings(db:Session,skip:int=0,limit:int=20)->list[FoodListing]:
    now = datetime.now(timezone.utc)
    statement= (
        select(FoodListing)
        .where(
            FoodListing.status==FoodListingStatus.AVAILABLE,
            FoodListing.available_from <= now,
            FoodListing.available_until > now,
            FoodListing.expires_at > now,
        )
        .order_by(desc(FoodListing.created_at))
        .offset(skip)
        .limit(limit)
    )
    return list(db.execute(statement).scalars().all())

def update_food_listing(db: Session,listing: FoodListing) -> FoodListing:
    db.add(listing)
    db.commit()
    db.refresh(listing)

    return listing

def cancel_food_listing(db: Session,listing: FoodListing) -> FoodListing:

    listing.status = FoodListingStatus.CANCELLED

    db.add(listing)
    db.commit()
    db.refresh(listing)

    return listing


def get_food_listing_response(
    db: Session,
    listing: FoodListing,
) -> dict:
    coordinates = db.execute(
        select(
            func.ST_Y(FoodListing.pickup_location).label("latitude"),
            func.ST_X(FoodListing.pickup_location).label("longitude"),
        ).where(FoodListing.id == listing.id)
    ).mappings().one()

    response = {
        column.key: getattr(listing, column.key)
        for column in FoodListing.__table__.columns
        if column.key != "pickup_location"
    }
    response["latitude"] = coordinates["latitude"]
    response["longitude"] = coordinates["longitude"]
    return response


def get_food_listing_responses(
    db: Session,
    listings: list[FoodListing],
) -> list[dict]:
    if not listings:
        return []

    listing_ids = [listing.id for listing in listings]
    coordinate_rows = db.execute(
        select(
            FoodListing.id,
            func.ST_Y(FoodListing.pickup_location).label("latitude"),
            func.ST_X(FoodListing.pickup_location).label("longitude"),
        ).where(FoodListing.id.in_(listing_ids))
    ).mappings().all()

    coordinates = {
        row["id"]: {
            "latitude": row["latitude"],
            "longitude": row["longitude"],
        }
        for row in coordinate_rows
    }

    responses = []
    for listing in listings:
        response = {
            column.key: getattr(listing, column.key)
            for column in FoodListing.__table__.columns
            if column.key != "pickup_location"
        }
        response.update(coordinates[listing.id])
        responses.append(response)

    return responses
