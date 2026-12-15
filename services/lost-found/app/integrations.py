import json
import logging
from urllib.error import HTTPError, URLError
from urllib.request import Request, urlopen
from uuid import UUID

from fastapi import HTTPException

from .config import settings

logger = logging.getLogger("itenas_one.lost_found.integrations")


def _request(url: str, method: str = "GET", payload: dict | None = None) -> dict:
    headers = {"X-Internal-Key": settings.INTERNAL_SERVICE_KEY, "Accept": "application/json"}
    body = None
    if payload is not None:
        headers["Content-Type"] = "application/json"
        body = json.dumps(payload).encode("utf-8")
    request = Request(url, data=body, headers=headers, method=method)
    try:
        with urlopen(request, timeout=3) as response:
            return json.loads(response.read())
    except HTTPError as exc:
        raise HTTPException(404 if exc.code == 404 else 502, "Referenced service record is unavailable") from exc
    except (URLError, TimeoutError, ValueError) as exc:
        raise HTTPException(503, "A required internal service is unavailable") from exc


def notify(recipient_id: UUID, title: str, message: str, item_id: UUID) -> None:
    url = f"{settings.DIRECTORY_NOTIFICATION_SERVICE_URL.rstrip('/')}/internal/notifications"
    payload = {
        "recipient_id": str(recipient_id), "tipe": "LOST_FOUND_STATUS", "judul": title,
        "pesan": message, "ref_type": "ITEM", "ref_id": str(item_id),
    }
    request = Request(url, data=json.dumps(payload).encode(), method="POST", headers={
        "X-Internal-Key": settings.INTERNAL_SERVICE_KEY, "Content-Type": "application/json", "Accept": "application/json",
    })
    try:
        with urlopen(request, timeout=3) as response:
            response.read(1024)
    except (HTTPError, URLError, TimeoutError, ValueError):
        logger.exception("Notification delivery failed for item %s", item_id)


def user_identity(user_id: UUID) -> dict:
    identity = _request(f"{settings.AUTH_SERVICE_URL.rstrip('/')}/auth/internal/users/{user_id}")
    if not isinstance(identity, dict):
        raise HTTPException(502, "Identity service returned an invalid response")
    return identity


def validate_pickup_officer(officer_id: UUID) -> dict:
    user = user_identity(officer_id)
    if user.get("status") != "ACTIVE" or user.get("role") != "PTG":
        raise HTTPException(400, "Petugas penanggung jawab harus akun PTG yang aktif")
    return user


def active_administrators() -> list[dict]:
    result = _request(f"{settings.AUTH_SERVICE_URL.rstrip('/')}/auth/internal/users/administrators")
    return result.get("items", [])


def active_lost_found_staff() -> list[dict]:
    result = _request(f"{settings.AUTH_SERVICE_URL.rstrip('/')}/auth/internal/users/active-petugas")
    return result.get("items", [])
