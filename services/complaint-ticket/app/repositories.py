from datetime import date
from secrets import token_urlsafe
from typing import Any
from uuid import UUID

from fastapi import HTTPException
from psycopg.rows import dict_row

from .database import pool
from .schemas import AssignmentUpdate, CategoryCreate, CategoryUpdate, TicketCreate


class TicketRepository:
    def get_category(self, category_id: int) -> dict[str, Any] | None:
        with pool.connection() as conn:
            return conn.execute(
                "SELECT id,nama,prioritas_default,unit_default_id FROM complaint_schema.categories WHERE id=%s",
                (category_id,),
            ).fetchone()

    def list_categories(self) -> list[dict[str, Any]]:
        with pool.connection() as conn:
            return conn.execute(
                "SELECT id, nama, prioritas_default, unit_default_id FROM complaint_schema.categories ORDER BY nama, id",
            ).fetchall()

    def create_category(self, body: CategoryCreate) -> dict[str, Any]:
        with pool.connection() as conn:
            return conn.execute(
                "INSERT INTO complaint_schema.categories(nama,prioritas_default,unit_default_id) VALUES(%s,%s,%s) RETURNING id,nama,prioritas_default,unit_default_id",
                (body.nama.strip(), body.prioritas_default.strip(), body.unit_default_id),
            ).fetchone()

    def update_category(self, category_id: int, body: CategoryUpdate) -> dict[str, Any] | None:
        values = body.model_dump(exclude_unset=True)
        if not values:
            raise HTTPException(400, "At least one category field must be supplied")
        if "nama" in values and values["nama"] is not None:
            values["nama"] = values["nama"].strip()
        if "prioritas_default" in values and values["prioritas_default"] is not None:
            values["prioritas_default"] = values["prioritas_default"].strip()
        assignments = ",".join(f"{column}=%s" for column in values)
        params = [*values.values(), category_id]
        with pool.connection() as conn:
            return conn.execute(
                f"UPDATE complaint_schema.categories SET {assignments} WHERE id=%s RETURNING id,nama,prioritas_default,unit_default_id",
                params,
            ).fetchone()

    def delete_category(self, category_id: int) -> bool:
        with pool.connection() as conn:
            return conn.execute("DELETE FROM complaint_schema.categories WHERE id=%s RETURNING id", (category_id,)).rowcount == 1

    def create(self, reporter_id: UUID, body: TicketCreate, today: date, assigned_unit_id: UUID | None) -> dict[str, Any]:
        with pool.connection() as conn, conn.transaction():
            counter = conn.execute(
                """INSERT INTO complaint_schema.ticket_counters(date_key,last_seq) VALUES(%s,1)
                   ON CONFLICT (date_key) DO UPDATE SET last_seq=complaint_schema.ticket_counters.last_seq+1
                   RETURNING last_seq""", (today,),
            ).fetchone()["last_seq"]
            if counter > 9999:
                raise HTTPException(409, "Daily ticket number capacity has been reached")
            ticket_no = f"ITN-{today.strftime('%y%m%d')}-{counter:04d}"
            tracking_code = token_urlsafe(32)
            row = conn.execute(
                """INSERT INTO complaint_schema.tickets
                   (ticket_no,tracking_code,reporter_id,category_id,gedung,ruangan,judul,deskripsi,prioritas,assigned_unit_id)
                   VALUES(%s,%s,%s,%s,%s,%s,%s,%s,%s,%s)
                   RETURNING id,ticket_no,tracking_code,status,assigned_unit_id,created_at""",
                (ticket_no, tracking_code, reporter_id, body.category_id, body.gedung.strip(), body.ruangan.strip() if body.ruangan else None,
                 body.judul.strip(), body.deskripsi.strip(), body.prioritas.strip(), assigned_unit_id),
            ).fetchone()
            conn.execute(
                "INSERT INTO complaint_schema.ticket_history(ticket_id,status_lama,status_baru,actor_id) VALUES(%s,NULL,'Diterima',%s)",
                (row["id"], reporter_id),
            )
            return row

    def list_mine(self, reporter_id: UUID, limit: int, offset: int) -> list[dict[str, Any]]:
        with pool.connection() as conn:
            return conn.execute(
                """SELECT id,ticket_no,judul,gedung,ruangan,prioritas,status,created_at
                   FROM complaint_schema.tickets WHERE reporter_id=%s ORDER BY created_at DESC LIMIT %s OFFSET %s""",
                (reporter_id, limit, offset),
            ).fetchall()

    def list_queue(self, role: str, user_id: UUID, unit_id: UUID | None, status: str | None, limit: int, offset: int) -> list[dict[str, Any]]:
        clauses: list[str] = []
        params: list[Any] = []
        if role == "PTG":
            if unit_id is None:
                raise HTTPException(403, "Petugas account has no assigned unit")
            clauses.extend(("assigned_unit_id=%s", "assigned_officer_id=%s"))
            params.extend((unit_id, user_id))
        if status:
            clauses.append("status=%s")
            params.append(status)
        where = f"WHERE {' AND '.join(clauses)}" if clauses else ""
        params.extend((limit, offset))
        with pool.connection() as conn:
            return conn.execute(
                f"""SELECT id,ticket_no,judul,gedung,ruangan,prioritas,status,assigned_unit_id,assigned_officer_id,created_at
                    FROM complaint_schema.tickets {where} ORDER BY created_at DESC LIMIT %s OFFSET %s""",
                params,
            ).fetchall()

    def get(self, ticket_id: UUID) -> dict[str, Any] | None:
        with pool.connection() as conn:
            return conn.execute(
                """SELECT id,ticket_no,tracking_code,reporter_id,category_id,gedung,ruangan,judul,deskripsi,prioritas,status,
                          assigned_unit_id,assigned_officer_id,created_at,resolved_at
                   FROM complaint_schema.tickets WHERE id=%s""", (ticket_id,),
            ).fetchone()

    def history(self, ticket_id: UUID) -> list[dict[str, Any]]:
        with pool.connection() as conn:
            return conn.execute(
                "SELECT id,status_lama,status_baru,actor_id,catatan,created_at FROM complaint_schema.ticket_history WHERE ticket_id=%s ORDER BY created_at,id",
                (ticket_id,),
            ).fetchall()

    def replace_additional_data(self, ticket_id: UUID, reporter_id: UUID, description: str) -> dict[str, Any]:
        with pool.connection() as conn, conn.transaction():
            row = conn.execute(
                "SELECT status FROM complaint_schema.tickets WHERE id=%s AND reporter_id=%s FOR UPDATE", (ticket_id, reporter_id),
            ).fetchone()
            if not row:
                raise HTTPException(404, "Ticket was not found")
            if row["status"] != "Data Tambahan":
                raise HTTPException(409, "Ticket is not awaiting additional information")
            updated = conn.execute(
                "UPDATE complaint_schema.tickets SET deskripsi=%s,status='Diterima' WHERE id=%s RETURNING id,status",
                (description.strip(), ticket_id),
            ).fetchone()
            conn.execute(
                "INSERT INTO complaint_schema.ticket_history(ticket_id,status_lama,status_baru,actor_id,catatan) VALUES(%s,'Data Tambahan','Diterima',%s,'Pelapor melengkapi deskripsi')",
                (ticket_id, reporter_id),
            )
            return updated

    def transition(self, ticket_id: UUID, target: str, actor_id: UUID, role: str, unit_id: UUID | None, note: str | None) -> dict[str, Any]:
        transitions = {
            "Diterima": {"Ditolak", "Data Tambahan", "Diverifikasi"},
            "Data Tambahan": {"Diterima"},
            "Diverifikasi": {"Ditugaskan"},
            "Ditugaskan": {"Diproses"},
            "Diproses": {"Selesai"},
            "Ditolak": set(), "Selesai": set(),
        }
        with pool.connection() as conn, conn.transaction():
            row = conn.execute(
                "SELECT status,assigned_unit_id,assigned_officer_id,reporter_id FROM complaint_schema.tickets WHERE id=%s FOR UPDATE",
                (ticket_id,),
            ).fetchone()
            if not row:
                raise HTTPException(404, "Ticket was not found")
            if role == "PTG" and (unit_id is None or row["assigned_unit_id"] != unit_id or row["assigned_officer_id"] != actor_id):
                raise HTTPException(403, "Ticket is not assigned to this officer and unit")
            if target not in transitions[row["status"]]:
                raise HTTPException(409, f"Transition {row['status']} -> {target} is not allowed")
            if role == "PTG" and not (row["status"] == "Ditugaskan" and target == "Diproses" or row["status"] == "Diproses" and target == "Selesai"):
                raise HTTPException(403, "Petugas may only start or complete assigned work")
            if row["status"] == "Diverifikasi" and target == "Ditugaskan" and not row["assigned_unit_id"]:
                raise HTTPException(409, "Assign the ticket before moving it to Ditugaskan")
            resolved = "now()" if target == "Selesai" else "resolved_at"
            updated = conn.execute(
                f"UPDATE complaint_schema.tickets SET status=%s,resolved_at={resolved} WHERE id=%s RETURNING id,status,resolved_at",
                (target, ticket_id),
            ).fetchone()
            conn.execute(
                "INSERT INTO complaint_schema.ticket_history(ticket_id,status_lama,status_baru,actor_id,catatan) VALUES(%s,%s,%s,%s,%s)",
                (ticket_id, row["status"], target, actor_id, note),
            )
            return {**updated, "reporter_id": row["reporter_id"]}

    def assign(self, ticket_id: UUID, body: AssignmentUpdate, actor_id: UUID, history_note: str) -> dict[str, Any]:
        with pool.connection() as conn, conn.transaction():
            row = conn.execute("SELECT status,assigned_unit_id,assigned_officer_id,reporter_id FROM complaint_schema.tickets WHERE id=%s FOR UPDATE", (ticket_id,)).fetchone()
            if not row:
                raise HTTPException(404, "Ticket was not found")
            if row["status"] != "Diverifikasi":
                raise HTTPException(409, "Only a verified ticket can be assigned")
            if not row["assigned_unit_id"] or row["assigned_unit_id"] != body.assigned_unit_id:
                raise HTTPException(409, "Assignment unit must match the ticket target unit")
            updated = conn.execute(
                """UPDATE complaint_schema.tickets SET assigned_officer_id=%s,status='Ditugaskan'
                   WHERE id=%s RETURNING id,status,assigned_unit_id,assigned_officer_id""",
                (body.assigned_officer_id, ticket_id),
            ).fetchone()
            conn.execute(
                "INSERT INTO complaint_schema.ticket_history(ticket_id,status_lama,status_baru,actor_id,catatan) VALUES(%s,'Diverifikasi','Ditugaskan',%s,%s)",
                (ticket_id, actor_id, history_note),
            )
            return {**updated, "reporter_id": row["reporter_id"]}

    def add_attachment(self, ticket_id: UUID, reporter_id: UUID, path: str, mime: str, size: int) -> dict[str, Any]:
        with pool.connection() as conn, conn.transaction():
            ticket = conn.execute("SELECT status FROM complaint_schema.tickets WHERE id=%s AND reporter_id=%s FOR UPDATE", (ticket_id, reporter_id)).fetchone()
            if not ticket:
                raise HTTPException(404, "Ticket was not found")
            if ticket["status"] not in ("Diterima", "Data Tambahan"):
                raise HTTPException(409, "Evidence can only be added while a ticket is under review")
            return conn.execute(
                "INSERT INTO complaint_schema.ticket_attachments(ticket_id,file_path,mime_type,size_bytes) VALUES(%s,%s,%s,%s) RETURNING id,ticket_id,mime_type,size_bytes,uploaded_at",
                (ticket_id, path, mime, size),
            ).fetchone()

    def statistics(self, date_from: date | None, date_to: date | None) -> dict[str, Any]:
        clauses: list[str] = []
        params: list[Any] = []
        if date_from:
            clauses.append("created_at::date >= %s"); params.append(date_from)
        if date_to:
            clauses.append("created_at::date <= %s"); params.append(date_to)
        where = f"WHERE {' AND '.join(clauses)}" if clauses else ""
        with pool.connection() as conn:
            status_counts = conn.execute(f"SELECT status,count(*) AS count FROM complaint_schema.tickets {where} GROUP BY status ORDER BY status", params).fetchall()
            category_counts = conn.execute(
                f"SELECT c.id AS category_id,c.nama,count(t.id) AS count FROM complaint_schema.categories c LEFT JOIN complaint_schema.tickets t ON t.category_id=c.id {'AND' if where else 'WHERE'} {(' AND '.join(clauses)) if clauses else 'TRUE'} GROUP BY c.id,c.nama ORDER BY c.nama",
                params,
            ).fetchall()
            duration = conn.execute(f"SELECT avg(extract(epoch FROM (resolved_at-created_at))/3600.0) AS average_resolution_hours FROM complaint_schema.tickets {where} {'AND' if where else 'WHERE'} resolved_at IS NOT NULL", params).fetchone()
        return {"by_status": status_counts, "by_category": category_counts, "average_resolution_hours": duration["average_resolution_hours"]}

    def public_tracking(self, tracking_code: str) -> dict[str, Any] | None:
        with pool.connection() as conn:
            ticket = conn.execute("SELECT id,ticket_no,status,created_at FROM complaint_schema.tickets WHERE tracking_code=%s", (tracking_code,)).fetchone()
            if not ticket:
                return None
            events = conn.execute(
                "SELECT status_baru AS status,created_at AS occurred_at FROM complaint_schema.ticket_history WHERE ticket_id=%s ORDER BY created_at,id",
                (ticket["id"],),
            ).fetchall()
            return {"ticket_no": ticket["ticket_no"], "status": ticket["status"], "created_at": ticket["created_at"], "history": events}


ticket_repository = TicketRepository()
