import hmac
from typing import Annotated
from uuid import UUID

from fastapi import Header, HTTPException

from .config import settings


def require_internal_key(value: Annotated[str | None, Header(alias="X-Internal-Key")] = None) -> None:
    if value is None or not hmac.compare_digest(value, settings.INTERNAL_SERVICE_KEY):
        raise HTTPException(status_code=401, detail="Internal service authentication required")


def require_user(
    user_id: Annotated[str | None, Header(alias="X-User-Id")] = None,
    role: Annotated[str | None, Header(alias="X-User-Role")] = None,
    unit_value: Annotated[str | None, Header(alias="X-User-Unit-Id")] = None,
) -> tuple[UUID, str, UUID | None]:
    if user_id is None or role is None:
        raise HTTPException(status_code=401, detail="A valid user session is required")
    try:
        parsed_id = UUID(user_id)
    except ValueError as exc:
        raise HTTPException(status_code=401, detail="Invalid user context") from exc
    if role not in {"MHS", "DSN", "PTG", "ADM"}:
        raise HTTPException(status_code=401, detail="Invalid user role")
    try:
        unit_id = UUID(unit_value) if unit_value else None
    except ValueError as exc:
        raise HTTPException(status_code=401, detail="Invalid user unit context") from exc
    return parsed_id, role, unit_id


def require_mhs(user: tuple[UUID, str, UUID | None]) -> UUID:
    user_id, role, _unit_id = user
    if role != "MHS":
        # DSN capabilities are deliberately denied until the proposal is clarified.
        raise HTTPException(status_code=403, detail="This operation is not enabled for your role")
    return user_id


def require_admin(user: tuple[UUID, str, UUID | None]) -> UUID:
    user_id, role, _unit_id = user
    if role != "ADM":
        raise HTTPException(status_code=403, detail="Administrator role is required")
    return user_id
