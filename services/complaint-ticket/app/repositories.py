from datetime import date
from secrets import token_urlsafe
from typing import Any
from uuid import UUID

from psycopg.rows import dict_row

from .database import pool
from .schemas import TicketCreate


class TicketRepository:
    def list_categories(self) -> list[dict[str, Any]]:
        with pool.connection() as conn:
            return conn.execute(
                "SELECT id, nama, prioritas_default, unit_default_id FROM complaint_schema.categories ORDER BY nama, id",
                row_factory=dict_row,
            ).fetchall()

    def create(self, reporter_id: UUID, body: TicketCreate, today: date) -> dict[str, Any]:
        with pool.connection() as conn, conn.transaction():
            counter = conn.execute(
                """INSERT INTO complaint_schema.ticket_counters(date_key, last_seq) VALUES (%s, 1)
                   ON CONFLICT (date_key) DO UPDATE SET last_seq = complaint_schema.ticket_counters.last_seq + 1
                   RETURNING last_seq""",
                (today,),
            ).fetchone()[0]
            ticket_no = f"ITN-{today.strftime('%y%m%d')}-{counter:04d}"
            tracking_code = token_urlsafe(32)
            row = conn.execute(
                """INSERT INTO complaint_schema.tickets
                   (ticket_no, tracking_code, reporter_id, category_id, gedung, ruangan, judul, deskripsi, prioritas)
                   VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s)
                   RETURNING id, ticket_no, tracking_code, status, created_at""",
                (ticket_no, tracking_code, reporter_id, body.category_id, body.gedung.strip(), body.ruangan.strip() if body.ruangan else None,
                 body.judul.strip(), body.deskripsi.strip(), body.prioritas.strip()),
                row_factory=dict_row,
            ).fetchone()
            conn.execute(
                """INSERT INTO complaint_schema.ticket_history(ticket_id, status_lama, status_baru, actor_id)
                   VALUES (%s, NULL, 'Diterima', %s)""",
                (row['id'], reporter_id),
            )
            return row

    def list_mine(self, reporter_id: UUID) -> list[dict[str, Any]]:
        with pool.connection() as conn:
            return conn.execute(
                """SELECT id, ticket_no, judul, gedung, ruangan, prioritas, status, created_at
                   FROM complaint_schema.tickets WHERE reporter_id = %s ORDER BY created_at DESC""",
                (reporter_id,), row_factory=dict_row,
            ).fetchall()

    def public_tracking(self, tracking_code: str) -> dict[str, Any] | None:
        with pool.connection() as conn:
            ticket = conn.execute(
                "SELECT id, ticket_no, status, created_at FROM complaint_schema.tickets WHERE tracking_code = %s",
                (tracking_code,), row_factory=dict_row,
            ).fetchone()
            if not ticket:
                return None
            events = conn.execute(
                """SELECT status_baru AS status, created_at AS occurred_at
                   FROM complaint_schema.ticket_history WHERE ticket_id = %s ORDER BY created_at, id""",
                (ticket['id'],), row_factory=dict_row,
            ).fetchall()
            return {"ticket_no": ticket['ticket_no'], "status": ticket['status'], "created_at": ticket['created_at'], "history": events}


ticket_repository = TicketRepository()
