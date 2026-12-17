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
) -> tuple[UUID, str]:
    if user_id is None or role not in {"MHS", "DSN", "PTG", "ADM"}:
        raise HTTPException(status_code=401, detail="A valid user session is required")
    try:
        return UUID(user_id), role
    except ValueError as exc:
        raise HTTPException(status_code=401, detail="Invalid user context") from exc


def require_campus_user(user: tuple[UUID, str]) -> UUID:
    user_id, role = user
    if role not in {"MHS", "DSN"}:
        raise HTTPException(status_code=403, detail="This operation is not enabled for your role")
    return user_id


def require_admin(user: tuple[UUID, str]) -> UUID:
    user_id, role = user
    if role != "ADM":
        raise HTTPException(status_code=403, detail="Administrator role is required")
    return user_id


def require_ptg(user: tuple[UUID, str]) -> UUID:
    user_id, role = user
    if role != "PTG":
        raise HTTPException(status_code=403, detail="Petugas Lost & Found diperlukan")
    return user_id
