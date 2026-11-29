from datetime import date, datetime
from typing import Literal
from uuid import UUID

from pydantic import BaseModel


class ItemPublic(BaseModel):
    id: UUID
    item_no: str
    type: Literal['HILANG', 'TEMUAN']
    kategori: str
    nama_barang: str
    deskripsi: str
    lokasi: str
    tanggal_kejadian: date
    status: str
    created_at: datetime


class ItemTrackingEvent(BaseModel):
    status: str
    occurred_at: datetime


class ItemTracking(BaseModel):
    item_no: str
    status: str
    created_at: datetime
    history: list[ItemTrackingEvent]
