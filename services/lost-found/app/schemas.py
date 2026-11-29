from datetime import date, datetime
from typing import Literal
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field, StringConstraints
from typing import Annotated

NonBlank = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1)]


class ItemPublic(BaseModel):
    id: UUID
    item_no: str
    type: Literal["HILANG", "TEMUAN"]
    kategori: str
    nama_barang: str
    deskripsi: str
    lokasi: str
    tanggal_kejadian: date
    status: str
    created_at: datetime


class ItemCreated(ItemPublic):
    tracking_code: str


class ItemTrackingEvent(BaseModel):
    status: str
    occurred_at: datetime


class ItemTracking(BaseModel):
    item_no: str
    status: str
    created_at: datetime
    history: list[ItemTrackingEvent]


class ItemHistoryEvent(BaseModel):
    id: int
    status_lama: str | None
    status_baru: str
    actor_id: UUID | None
    catatan: str | None
    created_at: datetime


class ClaimCreate(BaseModel):
    model_config = ConfigDict(extra="forbid")
    deskripsi_bukti: Annotated[NonBlank, Field(max_length=10000)]


class ClaimResponse(BaseModel):
    id: UUID
    item_id: UUID
    claimant_id: UUID
    deskripsi_bukti: str
    bukti_available: bool
    status: str
    verified_by: UUID | None
    verified_at: datetime | None
    handed_over_at: datetime | None


class ClaimDecision(BaseModel):
    model_config = ConfigDict(extra="forbid")
    decision: Literal["VERIFIED", "REJECTED"]
    catatan: Annotated[str | None, Field(max_length=10000)] = None


class ItemStatusUpdate(BaseModel):
    model_config = ConfigDict(extra="forbid")
    status: Literal["Dilaporkan", "Dicocokkan", "Klaim Diajukan", "Klaim Diverifikasi", "Diserahkan", "Ditutup"]
    catatan: Annotated[str | None, Field(max_length=10000)] = None
