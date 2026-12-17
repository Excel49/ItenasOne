import csv
import io
import logging
from datetime import date, datetime
from typing import Annotated, Literal
from uuid import UUID
from zoneinfo import ZoneInfo

from fastapi import APIRouter, Depends, File, HTTPException, Path, Query, UploadFile, Response

from .file_storage import delete_image, save_image
from .integrations import assignment_names, create_notification, list_assignable_officers, validate_officer, validate_unit
from .repositories import ticket_repository
from .schemas import (
    AdditionalDataUpdate, AssignableOfficer, AssignmentUpdate, CategoryCreate, CategoryResponse, CategoryUpdate,
    PublicTrackingResponse, StatusUpdate, TicketCreate, TicketCreated, TicketDetail,
    TicketHistoryEvent, TicketSummary,
)
from .security import require_admin, require_internal_key, require_service_user, require_user

logger = logging.getLogger("itenas_one.complaint_ticket.routes")
router = APIRouter(prefix="/complaints", tags=["Complaints"], dependencies=[Depends(require_internal_key)])
TicketStatus = Literal["Diterima", "Ditolak", "Data Tambahan", "Diverifikasi", "Ditugaskan", "Diproses", "Selesai"]


def _owned_or_assigned(ticket_id: UUID, user: tuple[UUID, str, UUID | None]) -> dict:
    user_id, role, unit_id = user
    ticket = ticket_repository.get(ticket_id)
    if not ticket:
        raise HTTPException(404, "Ticket was not found")
    if role == "ADM" or role in ("MHS", "DSN") and ticket["reporter_id"] == user_id:
        return ticket
    if role == "PTG" and unit_id is not None and ticket["assigned_unit_id"] == unit_id and ticket["assigned_officer_id"] == user_id:
        return ticket
    raise HTTPException(403, "You may not access this ticket")


@router.get("/categories", response_model=list[CategoryResponse])
def categories():
    return ticket_repository.list_categories()


@router.post("/categories", response_model=CategoryResponse, status_code=201)
def create_category(body: CategoryCreate, user=Depends(require_user)):
    require_admin(user)
    if body.unit_default_id:
        validate_unit(body.unit_default_id)
    return ticket_repository.create_category(body)


@router.patch("/categories/{category_id}", response_model=CategoryResponse)
def update_category(category_id: Annotated[int, Path(gt=0)], body: CategoryUpdate, user=Depends(require_user)):
    require_admin(user)
    if body.unit_default_id:
        validate_unit(body.unit_default_id)
    row = ticket_repository.update_category(category_id, body)
    if not row:
        raise HTTPException(404, "Category was not found")
    return row


@router.delete("/categories/{category_id}", status_code=204)
def delete_category(category_id: Annotated[int, Path(gt=0)], user=Depends(require_user)):
    require_admin(user)
    if not ticket_repository.delete_category(category_id):
        raise HTTPException(404, "Category was not found")
    return Response(status_code=204)


@router.post("", response_model=TicketCreated, status_code=201)
def create_ticket(body: TicketCreate, user=Depends(require_user)):
    reporter_id = require_service_user(user)
    category = ticket_repository.get_category(body.category_id)
    if category is None:
        raise HTTPException(404, "Category was not found")
    assigned_unit_id = category["unit_default_id"]
    if assigned_unit_id:
        validate_unit(assigned_unit_id)
    today = datetime.now(ZoneInfo("Asia/Jakarta")).date()
    result = ticket_repository.create(reporter_id, body, today, assigned_unit_id)
    create_notification(reporter_id, "Pengaduan diterima", f"Pengaduan {result['ticket_no']} telah diterima.", result["id"])
    logger.info("Created complaint ticket %s", result["ticket_no"])
    return result


@router.get("", response_model=list[TicketSummary])
def queue(
    status: TicketStatus | None = None,
    limit: Annotated[int, Query(ge=1, le=100)] = 25,
    offset: Annotated[int, Query(ge=0)] = 0,
    user=Depends(require_user),
):
    user_id, role, unit_id = user
    if role not in ("ADM", "PTG"):
        raise HTTPException(403, "Administrator or assigned unit staff is required")
    return ticket_repository.list_queue(role, user_id, unit_id, status, limit, offset)


@router.get("/mine", response_model=list[TicketSummary])
def my_tickets(
    limit: Annotated[int, Query(ge=1, le=100)] = 25,
    offset: Annotated[int, Query(ge=0)] = 0,
    user=Depends(require_user),
):
    reporter_id = require_service_user(user)
    return ticket_repository.list_mine(reporter_id, limit, offset)


@router.get("/track/{tracking_code}", response_model=PublicTrackingResponse)
def track_ticket(tracking_code: Annotated[str, Path(min_length=16, max_length=128)]):
    result = ticket_repository.public_tracking(tracking_code)
    if result is None:
        raise HTTPException(404, "Tracking code was not found")
    return result


@router.get("/statistics")
def statistics(
    date_from: date | None = None,
    date_to: date | None = None,
    user=Depends(require_user),
):
    require_admin(user)
    if date_from and date_to and date_from > date_to:
        raise HTTPException(400, "date_from must be on or before date_to")
    return ticket_repository.statistics(date_from, date_to)


@router.get("/statistics/export")
def export_statistics(
    format: Literal["csv"] = "csv",
    date_from: date | None = None,
    date_to: date | None = None,
    user=Depends(require_user),
):
    require_admin(user)
    if date_from and date_to and date_from > date_to:
        raise HTTPException(400, "date_from must be on or before date_to")
    stats = ticket_repository.statistics(date_from, date_to)
    content = io.StringIO()
    writer = csv.writer(content)
    writer.writerow(["metric", "key", "value"])
    for row in stats["by_status"]:
        writer.writerow(["status_count", row["status"], row["count"]])
    for row in stats["by_category"]:
        writer.writerow(["category_count", row["category_id"], row["count"]])
    writer.writerow(["average_resolution_hours", "actual", stats["average_resolution_hours"] or ""])
    return Response(content.getvalue(), media_type="text/csv", headers={"Content-Disposition": 'attachment; filename="complaint-statistics.csv"'})


@router.get("/{ticket_id}", response_model=TicketDetail)
def ticket_detail(ticket_id: UUID, user=Depends(require_user)):
    ticket = _owned_or_assigned(ticket_id, user)
    _user_id, role, _unit_id = user
    if role in ("ADM", "PTG"):
        ticket = dict(ticket)
        ticket["assigned_unit_nama"], ticket["assigned_officer_nama"] = assignment_names(
            ticket.get("assigned_unit_id"), ticket.get("assigned_officer_id"),
        )
    return ticket


@router.get("/{ticket_id}/history", response_model=list[TicketHistoryEvent])
def ticket_history(ticket_id: UUID, user=Depends(require_user)):
    ticket = _owned_or_assigned(ticket_id, user)
    _user_id, role, _unit_id = user
    rows = ticket_repository.history(ticket_id)
    assignment_note = None
    if any(row["status_baru"] == "Ditugaskan" for row in rows):
        if role in ("ADM", "PTG"):
            unit_name, officer_name = assignment_names(ticket.get("assigned_unit_id"), ticket.get("assigned_officer_id"))
            assignment_note = f"Petugas: {officer_name or 'Petugas terkait'} · Unit: {unit_name or 'Unit terkait'}"
        else:
            assignment_note = "Tiket diteruskan ke unit penanganan."
    return [
        {**{key: value for key, value in row.items() if key != "actor_id"},
         **({"catatan": assignment_note} if row["status_baru"] == "Ditugaskan" else {})}
        for row in rows
    ]


@router.patch("/{ticket_id}/additional-data")
def complete_additional_data(ticket_id: UUID, body: AdditionalDataUpdate, user=Depends(require_user)):
    reporter_id = require_service_user(user)
    updated = ticket_repository.replace_additional_data(ticket_id, reporter_id, body.deskripsi)
    return updated


@router.patch("/{ticket_id}/status")
def update_ticket_status(ticket_id: UUID, body: StatusUpdate, user=Depends(require_user)):
    user_id, role, unit_id = user
    if role not in ("ADM", "PTG"):
        raise HTTPException(403, "Only an administrator or assigned unit staff may update this ticket")
    updated = ticket_repository.transition(ticket_id, body.status, user_id, role, unit_id, body.catatan)
    create_notification(updated["reporter_id"], "Status pengaduan berubah", f"Pengaduan kini berstatus {updated['status']}.", ticket_id)
    return {"id": updated["id"], "status": updated["status"], "resolved_at": updated["resolved_at"]}


@router.patch("/{ticket_id}/assignment")
def assign_ticket(ticket_id: UUID, body: AssignmentUpdate, user=Depends(require_user)):
    actor_id = require_admin(user)
    ticket = ticket_repository.get(ticket_id)
    if not ticket:
        raise HTTPException(404, "Ticket was not found")
    if ticket["assigned_unit_id"] != body.assigned_unit_id:
        raise HTTPException(409, "Petugas must belong to the ticket's target unit")
    validate_unit(body.assigned_unit_id)
    if body.assigned_officer_id:
        validate_officer(body.assigned_officer_id, body.assigned_unit_id)
    unit_name, officer_name = assignment_names(body.assigned_unit_id, body.assigned_officer_id)
    assignment_note = f"Petugas: {officer_name or 'Petugas terkait'} · Unit: {unit_name or 'Unit terkait'}"
    updated = ticket_repository.assign(ticket_id, body, actor_id, assignment_note)
    create_notification(updated["reporter_id"], "Pengaduan ditugaskan", "Pengaduan telah ditugaskan ke unit penanganan.", ticket_id)
    if body.assigned_officer_id:
        create_notification(body.assigned_officer_id, "Tugas pengaduan baru", "Anda menerima penugasan pengaduan.", ticket_id)
    return {key: updated[key] for key in ("id", "status", "assigned_unit_id", "assigned_officer_id")}


@router.get("/{ticket_id}/assignable-officers", response_model=list[AssignableOfficer])
def assignable_officers(ticket_id: UUID, user=Depends(require_user)):
    require_admin(user)
    ticket = ticket_repository.get(ticket_id)
    if not ticket:
        raise HTTPException(404, "Ticket was not found")
    if ticket["status"] != "Diverifikasi":
        raise HTTPException(409, "Only a verified ticket can be assigned")
    unit_id = ticket["assigned_unit_id"]
    if not unit_id:
        return []
    return list_assignable_officers(unit_id)


@router.post("/{ticket_id}/attachments", status_code=201)
async def upload_attachment(ticket_id: UUID, file: UploadFile = File(...), user=Depends(require_user)):
    reporter_id = require_service_user(user)
    relative_path, mime, size = await save_image(file, "complaints")
    try:
        result = ticket_repository.add_attachment(ticket_id, reporter_id, relative_path, mime, size)
    except Exception:
        delete_image(relative_path)
        raise
    return result
