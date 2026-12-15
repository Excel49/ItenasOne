from datetime import date, datetime
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field, StringConstraints
from typing import Annotated, Literal


NonBlank = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1)]


class TicketCreate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    category_id: int = Field(gt=0)
    gedung: Annotated[NonBlank, Field(max_length=120)]
    ruangan: Annotated[str | None, Field(max_length=120)] = None
    judul: Annotated[NonBlank, Field(max_length=200)]
    deskripsi: Annotated[NonBlank, Field(max_length=10000)]
    prioritas: Annotated[NonBlank, Field(max_length=30)]


class CategoryResponse(BaseModel):
    id: int
    nama: str
    prioritas_default: str
    unit_default_id: UUID | None


class TicketCreated(BaseModel):
    id: UUID
    ticket_no: str
    tracking_code: str
    status: str
    assigned_unit_id: UUID | None = None
    created_at: datetime


class TicketSummary(BaseModel):
    id: UUID
    ticket_no: str
    judul: str
    gedung: str
    ruangan: str | None
    prioritas: str
    status: str
    created_at: datetime


class TrackingEvent(BaseModel):
    status: str
    occurred_at: datetime


class PublicTrackingResponse(BaseModel):
    ticket_no: str
    status: str
    created_at: datetime
    history: list[TrackingEvent]


class TicketDetail(TicketSummary):
    reporter_id: UUID
    category_id: int
    deskripsi: str
    assigned_unit_id: UUID | None
    assigned_officer_id: UUID | None
    assigned_unit_nama: str | None = None
    assigned_officer_nama: str | None = None
    resolved_at: datetime | None


class TicketHistoryEvent(BaseModel):
    id: int
    status_lama: str | None
    status_baru: str
    catatan: str | None
    created_at: datetime


class StatusUpdate(BaseModel):
    model_config = ConfigDict(extra="forbid")
    status: Literal["Ditolak", "Data Tambahan", "Diterima", "Diverifikasi", "Diproses", "Selesai"]
    catatan: Annotated[str | None, Field(max_length=10000)] = None


class AssignmentUpdate(BaseModel):
    model_config = ConfigDict(extra="forbid")
    assigned_unit_id: UUID
    assigned_officer_id: UUID


class AssignableOfficer(BaseModel):
    id: UUID
    nama: str
    nim_nip: str


class AdditionalDataUpdate(BaseModel):
    model_config = ConfigDict(extra="forbid")
    deskripsi: Annotated[NonBlank, Field(max_length=10000)]


class CategoryCreate(BaseModel):
    model_config = ConfigDict(extra="forbid")
    nama: Annotated[NonBlank, Field(max_length=120)]
    prioritas_default: Annotated[NonBlank, Field(max_length=30)]
    unit_default_id: UUID | None = None


class CategoryUpdate(BaseModel):
    model_config = ConfigDict(extra="forbid")
    nama: Annotated[NonBlank | None, Field(max_length=120)] = None
    prioritas_default: Annotated[NonBlank | None, Field(max_length=30)] = None
    unit_default_id: UUID | None = None
