import logging
import threading
import time

from sqlalchemy.orm import Session

from app.repositories import expiry_repository as expiry_repo

logger = logging.getLogger("aharaloop.expiry")

_sweep_lock = threading.Lock()
_last_sweep_monotonic: float | None = None


def run_expiry_sweep(db: Session) -> dict[str, int]:
    global _last_sweep_monotonic
    result = expiry_repo.expire_stale_listings_and_reservations(db)
    with _sweep_lock:
        _last_sweep_monotonic = time.monotonic()
    return result


def sweep_if_stale(
    db: Session,
    min_interval_seconds: float = 60.0,
) -> dict[str, int] | None:
    """Run an idempotent expiry sweep at most once per interval in serverless environments."""
    global _last_sweep_monotonic
    now = time.monotonic()
    with _sweep_lock:
        if (
            _last_sweep_monotonic is not None
            and (now - _last_sweep_monotonic) < min_interval_seconds
        ):
            return None
        # Optimistically stamp before releasing lock so concurrent requests skip duplicate sweeps.
        previous = _last_sweep_monotonic
        _last_sweep_monotonic = now

    try:
        return expiry_repo.expire_stale_listings_and_reservations(db)
    except Exception as exc:
        with _sweep_lock:
            _last_sweep_monotonic = previous
        logger.warning("On-demand expiry sweep skipped due to error: %s", exc)
        return None
