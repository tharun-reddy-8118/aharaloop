import enum
from fastapi import HTTPException, status

from app.models.user import UserRole


class Capability(str, enum.Enum):
    CAN_DONATE = "CAN_DONATE"
    CAN_RESERVE = "CAN_RESERVE"
    CAN_VOLUNTEER = "CAN_VOLUNTEER"
    CAN_MANAGE_NGO = "CAN_MANAGE_NGO"
    CAN_ADMINISTER_PLATFORM = "CAN_ADMINISTER_PLATFORM"


SELF_SERVICE_CAPABILITIES: set[Capability] = {
    Capability.CAN_RESERVE,
    Capability.CAN_DONATE,
    Capability.CAN_VOLUNTEER,
}

ROLE_CAPABILITIES: dict[UserRole, set[Capability]] = {
    UserRole.DONOR: {Capability.CAN_DONATE, Capability.CAN_RESERVE},
    UserRole.RECIPIENT: {Capability.CAN_RESERVE},
    UserRole.VOLUNTEER: {Capability.CAN_VOLUNTEER, Capability.CAN_RESERVE},
    UserRole.NGO_ADMIN: {Capability.CAN_MANAGE_NGO, Capability.CAN_RESERVE},
    UserRole.ADMIN: set(Capability),
}


def resolve_user_capabilities(
    role: UserRole,
    stored_capabilities: list[str] | None,
) -> list[str]:
    """Return effective capabilities, merging stored multi-capabilities with privileged role rights."""
    if stored_capabilities is None:
        return sorted(c.value for c in ROLE_CAPABILITIES.get(role, set()))

    valid_values = {c.value for c in Capability}
    effective: set[Capability] = {
        Capability(raw) for raw in stored_capabilities if raw in valid_values
    }
    if role == UserRole.ADMIN:
        effective = set(Capability)
    elif role == UserRole.NGO_ADMIN:
        effective.add(Capability.CAN_MANAGE_NGO)

    return sorted(c.value for c in effective)


def normalize_self_service_capabilities(
    requested: list[str],
    role: UserRole = UserRole.RECIPIENT,
) -> list[str]:
    """Validate self-service capability selection while preserving privileged role permissions."""
    if not requested:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Select at least one capability for your account.",
        )

    parsed: set[Capability] = set()
    for raw in requested:
        cleaned = raw.strip().upper()
        try:
            cap = Capability(cleaned)
        except ValueError as exc:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                detail=f"Unknown capability: {raw}",
            ) from exc

        if cap not in SELF_SERVICE_CAPABILITIES:
            # Allow existing ADMIN / NGO_ADMIN accounts to retain privileged flags cleanly
            if role == UserRole.ADMIN or (
                role == UserRole.NGO_ADMIN and cap == Capability.CAN_MANAGE_NGO
            ):
                parsed.add(cap)
                continue
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail=f"Capability {cap.value} cannot be self-assigned.",
            )
        parsed.add(cap)

    return resolve_user_capabilities(role, [c.value for c in parsed])

