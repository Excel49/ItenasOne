import logging
from datetime import date
from pathlib import Path
from typing import Annotated, Literal
from uuid import UUID

from fastapi import APIRouter, Depends, File, Form, HTTPException, Path as PathParam, Query, UploadFile, Response
from fastapi.responses import FileResponse

from .config import settings
from .file_storage import delete_image, save_image
from .integrations import notify
from .repositories import item_repository
from .schemas import ClaimCreate, ClaimDecision, ClaimResponse, ItemCreated, ItemHistoryEvent, ItemPublic, ItemStatusUpdate, ItemTracking
from .security import require_admin, require_internal_key, require_mhs, require_user

logger = logging.getLogger("itenas_one.lost_found.routes")
router = APIRouter(prefix="/items", tags=["Lost & Found"], dependencies=[Depends(require_internal_key)])
claim_router = APIRouter(prefix="/claims", tags=["Claims"], dependencies=[Depends(require_internal_key)])
stats_router = APIRouter(prefix="/statistics", tags=["Statistics"], dependencies=[Depends(require_internal_key)])


def _public_claim(row: dict) -> dict:
    return {key: value for key, value in row.items() if key != "bukti_path"} | {"bukti_available": bool(row.get("bukti_path"))}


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
    user=Depends(require_user),
):
    reporter_id = require_mhs(user)
    if not all(value.strip() for value in (kategori, nama_barang, deskripsi, lokasi)):
        raise HTTPException(400, "Text fields cannot be blank")
    photo_path = None
    if foto:
        photo_path, _mime, _size = await save_image(foto, "items")
    try:
        item, matches = item_repository.create(reporter_id, item_type, kategori, nama_barang, deskripsi, lokasi, tanggal_kejadian, photo_path)
    except Exception:
        if photo_path:
            delete_image(photo_path)
        raise
    notify(reporter_id, "Laporan barang diterima", f"Laporan {item['item_no']} telah diterima.", item["id"])
    for matched_id, matched_reporter_id in matches:
        notify(reporter_id, "Barang yang cocok ditemukan", f"Ada laporan barang yang cocok dengan {item['item_no']}.", item["id"])
        notify(matched_reporter_id, "Barang yang cocok ditemukan", "Ada laporan barang yang cocok dengan laporan Anda.", matched_id)
    logger.info("Created lost & found item %s; new matches=%d", item["item_no"], len(matches))
    return item


@router.get("/mine", response_model=list[ItemPublic])
def my_items(limit: Annotated[int, Query(ge=1, le=100)] = 25, offset: Annotated[int, Query(ge=0)] = 0, user=Depends(require_user)):
    reporter_id = require_mhs(user)
    return item_repository.mine(reporter_id, limit, offset)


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
    if role != "ADM" and item["reporter_id"] != actor_id:
        raise HTTPException(403, "You may not access this item history")
    return item_repository.history(item_id)


@router.get("/{item_id}/photo")
def item_photo(item_id: UUID, user=Depends(require_user)):
    actor_id, role = user
    item = item_repository.get_owner(item_id)
    if not item:
        raise HTTPException(404, "Item was not found")
    if role != "ADM" and item["reporter_id"] != actor_id:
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
    claimant_id = require_mhs(user)
    if not deskripsi_bukti.strip():
        raise HTTPException(400, "Claim evidence description cannot be blank")
    evidence_path = None
    if bukti:
        evidence_path, _mime, _size = await save_image(bukti, "claims")
    try:
        claim, reporter_id = item_repository.create_claim(item_id, claimant_id, ClaimCreate(deskripsi_bukti=deskripsi_bukti), evidence_path)
    except Exception:
        if evidence_path:
            delete_image(evidence_path)
        raise
    notify(reporter_id, "Klaim barang diajukan", "Petugas akan meninjau klaim atas barang Anda.", item_id)
    return _public_claim(claim)


@router.get("/{item_id}/claims", response_model=list[ClaimResponse])
def item_claims(item_id: UUID, user=Depends(require_user)):
    actor_id, role = user
    if role == "ADM":
        rows = item_repository.list_claims(None, None, 100, 0)
        return [_public_claim(row) for row in rows if row["item_id"] == item_id]
    if role == "MHS":
        rows = item_repository.list_claims(actor_id, None, 100, 0)
        return [_public_claim(row) for row in rows if row["item_id"] == item_id]
    raise HTTPException(403, "This operation is not enabled for your role")


@claim_router.get("/mine", response_model=list[ClaimResponse])
def my_claims(user=Depends(require_user)):
    claimant_id = require_mhs(user)
    return [_public_claim(row) for row in item_repository.list_claims(claimant_id, None, 100, 0)]


@claim_router.get("", response_model=list[ClaimResponse])
def claims_queue(
    status: Literal["Diajukan", "Diverifikasi", "Ditolak", "Diserahkan"] | None = None,
    limit: Annotated[int, Query(ge=1, le=100)] = 25,
    offset: Annotated[int, Query(ge=0)] = 0,
    user=Depends(require_user),
):
    require_admin(user)
    return [_public_claim(row) for row in item_repository.list_claims(None, status, limit, offset)]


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


@claim_router.patch("/{claim_id}/decision")
def decide_claim(claim_id: UUID, body: ClaimDecision, user=Depends(require_user)):
    actor_id = require_admin(user)
    claim, claimant_id, reporter_id = item_repository.decide_claim(claim_id, actor_id, body.decision, body.catatan)
    status_text = "diverifikasi" if body.decision == "VERIFIED" else "ditolak"
    notify(claimant_id, "Hasil verifikasi klaim", f"Klaim barang Anda {status_text}.", claim["item_id"])
    notify(reporter_id, "Status klaim barang berubah", f"Klaim atas barang Anda {status_text}.", claim["item_id"])
    return _public_claim(claim)


@claim_router.post("/{claim_id}/handover")
def record_handover(claim_id: UUID, user=Depends(require_user)):
    require_admin(user)
    claim, claimant_id, reporter_id, item_id = item_repository.handover(claim_id, user[0])
    notify(claimant_id, "Serah terima barang tercatat", "Serah terima barang telah dicatat oleh petugas.", item_id)
    notify(reporter_id, "Barang telah diserahkan", "Proses klaim barang Anda telah diserahterimakan.", item_id)
    return claim


@router.patch("/{item_id}/status")
def close_item(item_id: UUID, body: ItemStatusUpdate, user=Depends(require_user)):
    actor_id = require_admin(user)
    if body.status != "Ditutup":
        raise HTTPException(409, "Item states are changed by matching and claim workflow; only a handed-over item may be closed here")
    return item_repository.close_item(item_id, actor_id, body.catatan)


@stats_router.get("")
def statistics(date_from: date | None = None, date_to: date | None = None, user=Depends(require_user)):
    require_admin(user)
    if date_from and date_to and date_from > date_to:
        raise HTTPException(400, "date_from must be on or before date_to")
    return item_repository.statistics(date_from, date_to)
