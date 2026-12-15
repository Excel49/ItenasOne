from datetime import date, datetime
from typing import Literal
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field, StringConstraints, model_validator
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
    status: Literal['Dilaporkan','Menunggu Pengambilan','Diamankan Pelapor','Dititipkan','Klaim Diajukan','Perlu Informasi','Disetujui','Ditolak','Siap Diambil','Diambil']
    created_at: datetime
    kondisi_barang: str | None = None
    waktu_penemuan: datetime | None = None
    custody_mode: str | None = None
    reported_staff_name: str | None = None
    reported_storage_location: str | None = None
    storage_location: str | None = None
    deposited_at: datetime | None = None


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
    item_no: str | None = None
    nama_barang: str | None = None
    claim_no: str | None = None
    claimant_id: UUID
    claimant_nama: str | None = None
    claimant_nim_nip: str | None = None
    deskripsi_bukti: str
    bukti_available: bool
    status: str
    verified_by: UUID | None
    verified_at: datetime | None
    handed_over_at: datetime | None
    pickup_location: str | None = None
    pickup_officer_id: UUID | None = None
    pickup_officer_nama: str | None = None
    ticket_code: str | None = None
    ticket_issued_at: datetime | None = None
    rejection_reason: str | None = None


class ClaimDecision(BaseModel):
    model_config = ConfigDict(extra="forbid")
    decision: Literal["NEED_INFO", "VERIFIED", "REJECTED"]
    catatan: Annotated[str | None, Field(max_length=10000)] = None
    pickup_location: Annotated[NonBlank | None, Field(max_length=240)] = None
    pickup_officer_id: UUID | None = None

    @model_validator(mode="after")
    def validate_decision(self):
        if self.decision in ("NEED_INFO", "REJECTED") and not (self.catatan or "").strip():
            raise ValueError("A reason is required for this decision")
        if self.decision == "VERIFIED" and (not self.pickup_location or not self.pickup_officer_id):
            raise ValueError("Pickup location and responsible PTG are required for approval")
        return self


class ItemFoundCreate(BaseModel):
    kondisi_barang: Annotated[NonBlank, Field(max_length=2000)]
    waktu_penemuan: datetime
    custody_mode: Literal["AT_LOCATION", "REPORTER_SECURED", "REPORTED_HANDED_TO_STAFF"]
    reported_staff_name: Annotated[str | None, Field(max_length=160)] = None
    reported_storage_location: Annotated[str | None, Field(max_length=240)] = None

    @model_validator(mode="after")
    def validate_reported_handover(self):
        if self.custody_mode == "REPORTED_HANDED_TO_STAFF" and not (self.reported_staff_name or "").strip():
            raise ValueError("Petugas yang dilaporkan menerima barang wajib diisi")
        if self.custody_mode == "REPORTED_HANDED_TO_STAFF" and not (self.reported_storage_location or "").strip():
            raise ValueError("Lokasi penitipan yang dilaporkan wajib diisi")
        return self


class CustodyConfirmation(BaseModel):
    model_config = ConfigDict(extra="forbid")
    storage_location: Annotated[NonBlank, Field(max_length=240)]
    catatan: Annotated[str | None, Field(max_length=10000)] = None


class ClaimMessageCreate(BaseModel):
    model_config = ConfigDict(extra="forbid")
    message: Annotated[NonBlank, Field(max_length=10000)]


class ClaimMessage(BaseModel):
    id: int
    claim_id: UUID
    author_id: UUID | None
    author_role: Literal["MHS", "ADM"]
    author_name: str
    message: str
    created_at: datetime


class TicketValidation(BaseModel):
    model_config = ConfigDict(extra="forbid")
    ticket_code: Annotated[NonBlank, Field(max_length=96)]


class HandoverConfirmation(BaseModel):
    model_config = ConfigDict(extra="forbid")
    ticket_code: Annotated[NonBlank, Field(max_length=96)]
    identity_verified: Literal[True]
