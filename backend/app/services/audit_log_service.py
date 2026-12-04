from sqlalchemy.orm import Session

from app.models.audit_log import AuditLog
from app.repositories import audit_log_repository as audit_repo

_REDACTED_KEYS = {"password", "hashed_password", "token", "access_token", "secret"}


def _sanitize(values: dict | None) -> dict | None:
    if not values:
        return None
    return {
        k: ("[REDACTED]" if k.lower() in _REDACTED_KEYS else v)
        for k, v in values.items()
    }


def record_audit_event(
    db: Session,
    *,
    actor_id: int | None,
    action: str,
    entity_type: str,
    entity_id: str | int | None = None,
    description: str | None = None,
    old_values: dict | None = None,
    new_values: dict | None = None,
    ip_address: str | None = None,
    user_agent: str | None = None,
) -> AuditLog:
    log = AuditLog(
        actor_id=actor_id,
        action=action,
        entity_type=entity_type,
        entity_id=str(entity_id) if entity_id is not None else None,
        description=description,
        old_values=_sanitize(old_values),
        new_values=_sanitize(new_values),
        ip_address=ip_address,
        user_agent=user_agent,
    )
    return audit_repo.create_audit_log(db, log)


def list_audit_logs(
    db: Session,
    actor_id: int | None = None,
    entity_type: str | None = None,
    action: str | None = None,
    skip: int = 0,
    limit: int = 50,
) -> list[AuditLog]:
    return audit_repo.list_audit_logs(
        db=db,
        actor_id=actor_id,
        entity_type=entity_type,
        action=action,
        skip=skip,
        limit=limit,
    )

