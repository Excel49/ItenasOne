import json
import logging
from urllib.error import HTTPError, URLError
from urllib.request import Request, urlopen
from uuid import UUID

from .config import settings

logger = logging.getLogger("itenas_one.lost_found.integrations")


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
