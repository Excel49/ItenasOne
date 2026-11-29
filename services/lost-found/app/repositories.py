from datetime import date
from typing import Any
from uuid import UUID

from psycopg.rows import dict_row

from .database import pool


PUBLIC_COLUMNS = "id, item_no, \"type\", kategori, nama_barang, deskripsi, lokasi, tanggal_kejadian, status, created_at"


class ItemRepository:
    def search(self, item_type: str | None, category: str | None, location: str | None, date_from: date | None, date_to: date | None, limit: int, offset: int) -> list[dict[str, Any]]:
        clauses: list[str] = []
        params: list[Any] = []
        if item_type:
            params.append(item_type)
            clauses.append(f'"type" = %s')
        if category:
            params.append(f'%{category}%')
            clauses.append('kategori ILIKE %s')
        if location:
            params.append(f'%{location}%')
            clauses.append('lokasi ILIKE %s')
        if date_from:
            params.append(date_from)
            clauses.append('tanggal_kejadian >= %s')
        if date_to:
            params.append(date_to)
            clauses.append('tanggal_kejadian <= %s')
        where = f" WHERE {' AND '.join(clauses)}" if clauses else ''
        params.extend([limit, offset])
        with pool.connection() as conn:
            return conn.execute(
                f"SELECT {PUBLIC_COLUMNS} FROM lost_found_schema.items{where} ORDER BY created_at DESC LIMIT %s OFFSET %s",
                params,
                row_factory=dict_row,
            ).fetchall()

    def get(self, item_id: UUID) -> dict[str, Any] | None:
        with pool.connection() as conn:
            return conn.execute(
                f"SELECT {PUBLIC_COLUMNS} FROM lost_found_schema.items WHERE id = %s",
                (item_id,), row_factory=dict_row,
            ).fetchone()

    def track(self, code: str) -> dict[str, Any] | None:
        with pool.connection() as conn:
            item = conn.execute(
                "SELECT id, item_no, status, created_at FROM lost_found_schema.items WHERE tracking_code = %s",
                (code,), row_factory=dict_row,
            ).fetchone()
            if not item:
                return None
            history = conn.execute(
                "SELECT status_baru AS status, created_at AS occurred_at FROM lost_found_schema.item_history WHERE item_id = %s ORDER BY created_at, id",
                (item['id'],), row_factory=dict_row,
            ).fetchall()
            return {"item_no": item['item_no'], "status": item['status'], "created_at": item['created_at'], "history": history}


item_repository = ItemRepository()
