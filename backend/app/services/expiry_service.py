from sqlalchemy.orm import Session

from app.repositories import expiry_repository as expiry_repo


def run_expiry_sweep(db: Session) -> dict[str, int]:
    return expiry_repo.expire_stale_listings_and_reservations(db)

