import hmac
from typing import Annotated

from fastapi import Header, HTTPException

from .config import settings


def require_internal_key(value: Annotated[str | None, Header(alias="X-Internal-Key")] = None) -> None:
    if value is None or not hmac.compare_digest(value, settings.INTERNAL_SERVICE_KEY):
        raise HTTPException(status_code=401, detail="Internal service authentication required")
