import json
import logging
from urllib.error import HTTPError, URLError
from urllib.request import Request, urlopen
from uuid import UUID

from fastapi import HTTPException

from .config import settings

logger = logging.getLogger("itenas_one.complaint_ticket.integrations")


def _request(url: str, method: str = "GET", payload: dict | None = None) -> dict:
    headers = {"X-Internal-Key": settings.INTERNAL_SERVICE_KEY, "Accept": "application/json"}
    body = None
    if payload is not None:
        headers["Content-Type"] = "application/json"
        body = json.dumps(payload).encode("utf-8")
    req = Request(url, data=body, headers=headers, method=method)
    try:
        with urlopen(req, timeout=3) as response:
            return json.loads(response.read())
    except HTTPError as exc:
        raise HTTPException(404 if exc.code == 404 else 502, "Referenced service record is unavailable") from exc
    except (URLError, TimeoutError, ValueError) as exc:
        raise HTTPException(503, "A required internal service is unavailable") from exc


def validate_unit(unit_id: UUID) -> None:
    _request(f"{settings.DIRECTORY_NOTIFICATION_SERVICE_URL.rstrip('/')}/internal/units/{unit_id}")


def assignment_names(unit_id: UUID | None, officer_id: UUID | None) -> tuple[str | None, str | None]:
    unit_name = officer_name = None
    if unit_id:
        try:
            unit_name = _request(f"{settings.DIRECTORY_NOTIFICATION_SERVICE_URL.rstrip('/')}/internal/units/{unit_id}").get("nama")
        except HTTPException:
            logger.warning("Could not resolve directory unit name %s", unit_id)
    if officer_id:
        try:
            officer = _request(f"{settings.AUTH_SERVICE_URL.rstrip('/')}/auth/internal/users/{officer_id}")
            officer_name = officer.get("nama")
        except HTTPException:
            logger.warning("Could not resolve assigned officer name %s", officer_id)
    return unit_name, officer_name


def validate_officer(officer_id: UUID, unit_id: UUID) -> None:
    user = _request(f"{settings.AUTH_SERVICE_URL.rstrip('/')}/auth/internal/users/{officer_id}")
    if user.get("status") != "ACTIVE" or user.get("role") != "PTG" or user.get("unit_id") != str(unit_id):
        raise HTTPException(400, "Assigned officer must be an active PTG member of the selected unit")


def list_assignable_officers(unit_id: UUID) -> list[dict]:
    result = _request(f"{settings.AUTH_SERVICE_URL.rstrip('/')}/auth/internal/users/unit/{unit_id}/officers")
    return result.get("items", [])


def create_notification(recipient_id: UUID, title: str, message: str, ticket_id: UUID) -> None:
    url = f"{settings.DIRECTORY_NOTIFICATION_SERVICE_URL.rstrip('/')}/internal/notifications"
    try:
        _request(url, "POST", {
            "recipient_id": str(recipient_id), "tipe": "COMPLAINT_STATUS", "judul": title,
            "pesan": message, "ref_type": "TICKET", "ref_id": str(ticket_id),
        })
    except Exception:
        logger.exception("Notification delivery failed for ticket %s", ticket_id)
