import logging
from datetime import date, datetime
from pathlib import Path
from typing import Annotated, Literal
from uuid import UUID

from fastapi import APIRouter, Depends, File, Form, HTTPException, Path as PathParam, Query, UploadFile, Response
from fastapi.responses import FileResponse

from .config import settings
from .file_storage import delete_image, save_image
from .integrations import active_administrators, active_lost_found_staff, notify, user_identity, validate_pickup_officer
from .repositories import item_repository
from .schemas import ClaimCreate, ClaimDecision, ClaimMessage, ClaimMessageCreate, ClaimResponse, CustodyConfirmation, HandoverConfirmation, ItemCreated, ItemFoundCreate, ItemHistoryEvent, ItemPublic, ItemTracking, TicketValidation
from .security import require_admin, require_campus_user, require_internal_key, require_ptg, require_user

logger = logging.getLogger("itenas_one.lost_found.routes")
router = APIRouter(prefix="/items", tags=["Lost & Found"], dependencies=[Depends(require_internal_key)])
claim_router = APIRouter(prefix="/claims", tags=["Claims"], dependencies=[Depends(require_internal_key)])
stats_router = APIRouter(prefix="/statistics", tags=["Statistics"], dependencies=[Depends(require_internal_key)])
task_router = APIRouter(tags=["Lost & Found Tasks"], dependencies=[Depends(require_internal_key)])


def _public_claim(row: dict, include_ticket: bool = False) -> dict:
    result = {key: value for key, value in row.items() if key not in {"bukti_path", "ticket_code"}} | {"bukti_available": bool(row.get("bukti_path"))}
    result["ticket_code"] = row.get("ticket_code") if include_ticket else None
    for source_key,target_key in (("claimant_id","claimant_nama"),("pickup_officer_id","pickup_officer_nama")):
        needs_identity = not result.get(target_key) or (source_key=="claimant_id" and not result.get("claimant_nim_nip"))
        if source_key in row and row.get(source_key) and needs_identity:
            try:
                identity=user_identity(row[source_key])
                result[target_key]=result.get(target_key) or identity.get("nama")
                if source_key=="claimant_id" and not result.get("claimant_nim_nip"):
                    result["claimant_nim_nip"]=identity.get("nim_nip")
            except HTTPException:
                if not result.get(target_key):
                    result[target_key]=None
    return result


@router.get("", response_model=list[ItemPublic])
def search_items(
    item_type: Annotated[Literal["HILANG", "TEMUAN"] | None, Query(alias="type")] = None,
    category: Annotated[str | None, Query(min_length=1, max_length=120)] = None,
    location: Annotated[str | None, Query(min_length=1, max_length=240)] = None,
    date_from: date | None = None,
    date_to: date | None = None,
    limit: Annotated[int, Query(ge=1, le=100)] = 25,
    offset: Annotated[int, Query(ge=0)] = 0,
):
    if date_from and date_to and date_from > date_to:
        raise HTTPException(400, "date_from must be on or before date_to")
    return item_repository.search(item_type, category, location, date_from, date_to, limit, offset)


@router.post("", response_model=ItemCreated, status_code=201)
async def create_item(
    item_type: Annotated[Literal["HILANG", "TEMUAN"], Form(alias="type")],
    kategori: Annotated[str, Form(min_length=1, max_length=120)],
    nama_barang: Annotated[str, Form(min_length=1, max_length=200)],
    deskripsi: Annotated[str, Form(min_length=1, max_length=10000)],
    lokasi: Annotated[str, Form(min_length=1, max_length=240)],
    tanggal_kejadian: Annotated[date, Form()],
    foto: UploadFile | None = File(default=None),
    kondisi_barang: str | None = Form(default=None, max_length=2000),
    waktu_penemuan: datetime | None = Form(default=None),
    custody_mode: Literal["AT_LOCATION", "REPORTER_SECURED", "REPORTED_HANDED_TO_STAFF"] | None = Form(default=None),
    reported_staff_name: str | None = Form(default=None, max_length=160),
    reported_storage_location: str | None = Form(default=None, max_length=240),
    user=Depends(require_user),
):
    reporter_id = require_campus_user(user)
    if not all(value.strip() for value in (kategori, nama_barang, deskripsi, lokasi)):
        raise HTTPException(400, "Text fields cannot be blank")
    found = None
    if item_type == "TEMUAN":
        if not foto:
            raise HTTPException(422, "Foto wajib disertakan untuk laporan barang temuan")
        try:
            found = ItemFoundCreate(kondisi_barang=kondisi_barang or "", waktu_penemuan=waktu_penemuan,
                custody_mode=custody_mode, reported_staff_name=reported_staff_name,
                reported_storage_location=reported_storage_location)
        except Exception as exc:
            raise HTTPException(422, "Lengkapi kondisi, waktu penemuan, dan informasi penitipan yang diwajibkan") from exc
        if found.waktu_penemuan.tzinfo is None:
            raise HTTPException(422, "Waktu penemuan harus menyertakan zona waktu")
    elif any(value is not None for value in (kondisi_barang,waktu_penemuan,custody_mode,reported_staff_name,reported_storage_location)):
        raise HTTPException(422, "Informasi penitipan hanya berlaku untuk laporan barang temuan")
    photo_path = None
    if foto:
        photo_path, _mime, _size = await save_image(foto, "items")
    try:
        item, matches = item_repository.create(reporter_id, item_type, kategori, nama_barang, deskripsi, lokasi, tanggal_kejadian, photo_path, found.model_dump() if found else None)
    except Exception:
        if photo_path:
            delete_image(photo_path)
        raise
    notify(reporter_id, "Laporan barang diterima", f"Laporan {item['item_no']} telah diterima dengan status {item['status']}.", item["id"])
    if item_type == "TEMUAN":
        notify(reporter_id, "Tugas penitipan barang dibuat", "Petugas perlu mengambil atau mengonfirmasi penitipan barang temuan Anda.", item["id"])
        try:
            for staff in active_lost_found_staff():
                notify(UUID(staff["id"]),"Tugas barang temuan baru",f"Tugas penitipan {item['item_no']} menunggu penanganan.",item["id"])
        except (HTTPException,KeyError,ValueError):
            logger.exception("Could not notify PTG recipients for item %s",item["id"])
    for matched_id, matched_reporter_id in matches:
        notify(reporter_id, "Barang yang cocok ditemukan", f"Ada laporan barang yang cocok dengan {item['item_no']}.", item["id"])
        notify(matched_reporter_id, "Barang yang cocok ditemukan", "Ada laporan barang yang cocok dengan laporan Anda.", matched_id)
    logger.info("Created lost & found item %s; new matches=%d", item["item_no"], len(matches))
    return item


@router.get("/mine", response_model=list[ItemPublic])
def my_items(limit: Annotated[int, Query(ge=1, le=100)] = 25, offset: Annotated[int, Query(ge=0)] = 0, user=Depends(require_user)):
    reporter_id = require_campus_user(user)
    return item_repository.mine(reporter_id, limit, offset)


@task_router.get("/tasks")
def ptg_tasks(user=Depends(require_user)):
    actor_id = require_ptg(user)
    return item_repository.ptg_tasks(actor_id)


@router.post("/{item_id}/custody/confirm", response_model=ItemPublic)
def confirm_custody(item_id: UUID, body: CustodyConfirmation, user=Depends(require_user)):
    actor_id = require_ptg(user)
    item = item_repository.confirm_custody(item_id,actor_id,body.storage_location,body.catatan)
    owner = item_repository.get_owner(item_id)
    if owner:
        notify(owner["reporter_id"],"Penitipan barang dikonfirmasi",f"Petugas telah menerima {item['item_no']} dan menitipkannya di {item['storage_location']}.",item_id)
    for claimant_id in item.get("legacy_claimant_ids",[]):
        notify(claimant_id,"Penitipan barang dikonfirmasi","Petugas telah mengonfirmasi barang yang Anda klaim. Administrator dapat melanjutkan verifikasi.",item_id)
    return item_repository.get(item_id)


@router.get("/track/{tracking_code}", response_model=ItemTracking)
def track_item(tracking_code: Annotated[str, PathParam(min_length=16, max_length=128)]):
    result = item_repository.track(tracking_code)
    if result is None:
        raise HTTPException(404, "Tracking code was not found")
    return result


@router.get("/{item_id}/history", response_model=list[ItemHistoryEvent])
def item_history(item_id: UUID, user=Depends(require_user)):
    actor_id, role = user
    item = item_repository.get_owner(item_id)
    if not item:
        raise HTTPException(404, "Item was not found")
    if role == "PTG" and not item_repository.ptg_can_access_item(item_id,actor_id):
        raise HTTPException(403, "Item is not assigned to this petugas")
    if role not in ("ADM","PTG") and item["reporter_id"] != actor_id:
        raise HTTPException(403, "You may not access this item history")
    return item_repository.history(item_id)


@router.get("/{item_id}/photo")
def item_photo(item_id: UUID, user=Depends(require_user)):
    actor_id, role = user
    item = item_repository.get_owner(item_id)
    if not item:
        raise HTTPException(404, "Item was not found")
    if role == "PTG" and not item_repository.ptg_can_access_item(item_id,actor_id):
        raise HTTPException(403, "Item is not assigned to this petugas")
    if role not in ("ADM","PTG") and item["reporter_id"] != actor_id:
        raise HTTPException(403, "You may not access this item photo")
    if not item["foto_path"]:
        raise HTTPException(404, "Item photo was not found")
    root = settings.UPLOADS_PATH.resolve()
    path = (root / item["foto_path"]).resolve()
    if not path.is_relative_to(root) or not path.is_file():
        raise HTTPException(404, "Item photo was not found")
    media_type = "image/png" if path.suffix == ".png" else "image/jpeg"
    return FileResponse(path, media_type=media_type, filename=path.name)


@router.get("/{item_id}", response_model=ItemPublic)
def get_item(item_id: UUID):
    item = item_repository.get(item_id)
    if item is None:
        raise HTTPException(404, "Item was not found")
    return item


@router.post("/{item_id}/claims", response_model=ClaimResponse, status_code=201)
async def create_claim(
    item_id: UUID,
    deskripsi_bukti: Annotated[str, Form(min_length=1, max_length=10000)],
    bukti: UploadFile | None = File(default=None),
    user=Depends(require_user),
):
    claimant_id = require_campus_user(user)
    if not deskripsi_bukti.strip():
        raise HTTPException(400, "Claim evidence description cannot be blank")
    evidence_path = None
    if bukti:
        evidence_path, _mime, _size = await save_image(bukti, "claims")
    try:
        identity=user_identity(claimant_id)
        claim, reporter_id = item_repository.create_claim(item_id, claimant_id,identity.get("nama") or "Pengguna",identity.get("nim_nip") or "",ClaimCreate(deskripsi_bukti=deskripsi_bukti), evidence_path)
    except Exception:
        if evidence_path:
            delete_image(evidence_path)
        raise
    notify(reporter_id, "Klaim barang diajukan", "Petugas akan meninjau klaim atas barang Anda.", item_id)
    notify(claimant_id,"Klaim diterima",f"Klaim {claim.get('claim_no','')} telah masuk ke antrean administrator.",item_id)
    try:
        for administrator in active_administrators():
            notify(UUID(administrator["id"]),"Klaim barang menunggu verifikasi",f"Klaim {claim.get('claim_no','')} perlu ditinjau.",item_id)
    except (HTTPException,KeyError,ValueError):
        logger.exception("Could not notify ADM recipients for claim %s",claim.get("id"))
    return _public_claim(claim)


@router.get("/{item_id}/claims", response_model=list[ClaimResponse])
def item_claims(item_id: UUID, user=Depends(require_user)):
    actor_id, role = user
    if role == "ADM":
        rows = item_repository.list_claims(None, None, 100, 0)
        return [_public_claim(row) for row in rows if row["item_id"] == item_id]
    if role in ("MHS", "DSN"):
        rows = item_repository.list_claims(actor_id, None, 100, 0)
        return [_public_claim(row) for row in rows if row["item_id"] == item_id]
    raise HTTPException(403, "This operation is not enabled for your role")


@claim_router.get("/mine", response_model=list[ClaimResponse])
def my_claims(user=Depends(require_user)):
    claimant_id = require_campus_user(user)
    return [_public_claim(row,include_ticket=True) for row in item_repository.list_claims(claimant_id, None, 100, 0)]


@claim_router.get("", response_model=list[ClaimResponse])
def claims_queue(
    status: Literal["Diajukan", "Perlu Informasi", "Disetujui", "Siap Diambil", "Ditolak", "Diambil"] | None = None,
    limit: Annotated[int, Query(ge=1, le=100)] = 25,
    offset: Annotated[int, Query(ge=0)] = 0,
    user=Depends(require_user),
):
    require_admin(user)
    result=[]
    for row in item_repository.list_claims(None,status,limit,offset):
        claimant_name=row.get("claimant_nama")
        try:
            claimant_name=user_identity(row["claimant_id"]).get("nama") or claimant_name
        except HTTPException:
            logger.warning("Could not resolve claimant name for claim %s; using stored snapshot",row.get("claim_no"))
        result.append(_public_claim(row) | {"claimant_nama":claimant_name})
    return result


@claim_router.get("/{claim_id}/messages", response_model=list[ClaimMessage])
def get_claim_messages(claim_id: UUID, user=Depends(require_user)):
    actor_id,role=user
    return item_repository.claim_messages(claim_id,actor_id,role)


@claim_router.post("/{claim_id}/messages", response_model=ClaimMessage, status_code=201)
def post_claim_message(claim_id: UUID, body: ClaimMessageCreate, user=Depends(require_user)):
    actor_id,role=user
    if role not in ("ADM","MHS","DSN"):
        raise HTTPException(403,"Only the claimant and ADM may participate in claim conversations")
    identity=user_identity(actor_id)
    message=item_repository.add_claim_message(claim_id,actor_id,role,identity.get("nama") or "Pengguna",body.message)
    claim=item_repository.claim_evidence(claim_id)
    if claim:
        if role=="ADM":
            notify(claim["claimant_id"],"Pesan klaim barang",f"Administrator mengirim pesan pada klaim {claim_id}.",claim["item_id"])
        else:
            try:
                for administrator in active_administrators():
                    notify(UUID(administrator["id"]),"Balasan pemohon klaim",f"Pemohon mengirim pesan pada klaim {claim_id}.",claim["item_id"])
            except (HTTPException,KeyError,ValueError):
                logger.exception("Could not notify administrator recipients for claim %s",claim_id)
    return message


@claim_router.get("/{claim_id}/history", response_model=list[ItemHistoryEvent])
def claim_history(claim_id: UUID, user=Depends(require_user)):
    actor_id, role = user
    return item_repository.claim_history(claim_id, actor_id, role)


@claim_router.get("/{claim_id}/evidence")
def claim_evidence(claim_id: UUID, user=Depends(require_user)):
    actor_id, role = user
    claim = item_repository.claim_evidence(claim_id)
    if not claim:
        raise HTTPException(404,"Claim was not found")
    if role != "ADM" and actor_id != claim["claimant_id"]:
        raise HTTPException(403,"You may not access this claim evidence")
    if not claim["bukti_path"]:
        raise HTTPException(404,"Claim evidence was not supplied")
    root=settings.UPLOADS_PATH.resolve()
    path=(root/claim["bukti_path"]).resolve()
    if not path.is_relative_to(root) or not path.is_file():
        raise HTTPException(404,"Claim evidence was not found")
    return FileResponse(path,media_type="image/png" if path.suffix==".png" else "image/jpeg",filename=path.name)


@claim_router.post("/validate-ticket")
def validate_pickup_ticket(body: TicketValidation,user=Depends(require_user)):
    actor_id=require_ptg(user)
    ticket=item_repository.validate_ticket(body.ticket_code,actor_id)
    owner=user_identity(ticket["claimant_id"])
    officer=user_identity(ticket["pickup_officer_id"])
    return ticket | {"claimant_nama":owner.get("nama"),"claimant_nim_nip":owner.get("nim_nip"),"pickup_officer_nama":officer.get("nama")}


@claim_router.patch("/{claim_id}/decision")
def decide_claim(claim_id: UUID, body: ClaimDecision, user=Depends(require_user)):
    actor_id = require_admin(user)
    identity=user_identity(actor_id)
    if body.decision=="VERIFIED":
        validate_pickup_officer(body.pickup_officer_id)
    claim, claimant_id, reporter_id = item_repository.decide_claim(claim_id, actor_id,identity.get("nama") or "Administrator", body.decision, body.catatan,body.pickup_location,body.pickup_officer_id)
    status_text = {"VERIFIED":"disetujui; tiket pengambilan telah diterbitkan","REJECTED":"ditolak","NEED_INFO":"memerlukan informasi tambahan"}[body.decision]
    notify(claimant_id, "Hasil verifikasi klaim", f"Klaim barang Anda {status_text}.", claim["item_id"])
    notify(reporter_id, "Status klaim barang berubah", f"Klaim atas barang Anda {status_text}.", claim["item_id"])
    if body.decision=="VERIFIED":
        notify(body.pickup_officer_id,"Tugas pengambilan barang",f"Anda ditugaskan menyerahkan barang untuk klaim {claim.get('claim_no')}.",claim["item_id"])
    return _public_claim(claim)


@claim_router.post("/confirm-handover")
def record_handover(body:HandoverConfirmation,user=Depends(require_user)):
    actor_id=require_ptg(user)
    claim, claimant_id, reporter_id = item_repository.handover(body.ticket_code,actor_id,body.identity_verified)
    item_id=claim["item_id"]
    notify(claimant_id, "Serah terima barang tercatat", "Serah terima barang telah dicatat oleh petugas.", item_id)
    notify(reporter_id, "Barang telah diserahkan", "Proses klaim barang Anda telah diserahterimakan.", item_id)
    return claim


@stats_router.get("")
def statistics(date_from: date | None = None, date_to: date | None = None, user=Depends(require_user)):
    require_admin(user)
    if date_from and date_to and date_from > date_to:
        raise HTTPException(400, "date_from must be on or before date_to")
    return item_repository.statistics(date_from, date_to)
