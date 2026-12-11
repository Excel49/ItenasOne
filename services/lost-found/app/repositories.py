import re
from datetime import date
from secrets import token_urlsafe
from typing import Any
from uuid import UUID

from fastapi import HTTPException
from psycopg.rows import dict_row

from .database import pool
from .schemas import ClaimCreate

PUBLIC_COLUMNS = 'id,item_no,tracking_code,"type",kategori,nama_barang,deskripsi,lokasi,tanggal_kejadian,status,created_at'


def _keywords(value: str) -> set[str]:
    return {token for token in re.findall(r"[\w]+", value.casefold(), flags=re.UNICODE) if len(token) > 1}


class ItemRepository:
    def search(self, item_type: str | None, category: str | None, location: str | None, date_from: date | None, date_to: date | None, limit: int, offset: int) -> list[dict[str, Any]]:
        clauses: list[str] = []
        params: list[Any] = []
        if item_type:
            clauses.append('"type"=%s'); params.append(item_type)
        if category:
            clauses.append("kategori ILIKE %s"); params.append(f"%{category}%")
        if location:
            clauses.append("lokasi ILIKE %s"); params.append(f"%{location}%")
        if date_from:
            clauses.append("tanggal_kejadian >= %s"); params.append(date_from)
        if date_to:
            clauses.append("tanggal_kejadian <= %s"); params.append(date_to)
        where = f"WHERE {' AND '.join(clauses)}" if clauses else ""
        params.extend((limit, offset))
        with pool.connection() as conn:
            return conn.execute(
                f"SELECT id,item_no,\"type\",kategori,nama_barang,deskripsi,lokasi,tanggal_kejadian,status,created_at FROM lost_found_schema.items {where} ORDER BY created_at DESC LIMIT %s OFFSET %s",
                params,
            ).fetchall()

    def create(self, reporter_id: UUID, item_type: str, category: str, name: str, description: str, location: str, event_date: date, photo_path: str | None) -> tuple[dict[str, Any], list[tuple[UUID, UUID]]]:
        today = date.today()
        matches: list[tuple[UUID, UUID]] = []
        with pool.connection() as conn, conn.transaction():
            counter = conn.execute(
                """INSERT INTO lost_found_schema.item_counters(date_key,last_seq) VALUES(%s,1)
                   ON CONFLICT(date_key) DO UPDATE SET last_seq=lost_found_schema.item_counters.last_seq+1
                   RETURNING last_seq""", (today,),
            ).fetchone()["last_seq"]
            if counter > 9999:
                raise HTTPException(409, "Daily item number capacity has been reached")
            item_no = f"BRG-{today.strftime('%y%m%d')}-{counter:04d}"
            tracking_code = token_urlsafe(32)
            item = conn.execute(
                f"""INSERT INTO lost_found_schema.items(item_no,tracking_code,\"type\",reporter_id,kategori,nama_barang,deskripsi,lokasi,tanggal_kejadian,foto_path)
                    VALUES(%s,%s,%s,%s,%s,%s,%s,%s,%s,%s) RETURNING {PUBLIC_COLUMNS}""",
                (item_no,tracking_code,item_type,reporter_id,category.strip(),name.strip(),description.strip(),location.strip(),event_date,photo_path),
            ).fetchone()
            conn.execute("INSERT INTO lost_found_schema.item_history(item_id,status_lama,status_baru,actor_id) VALUES(%s,NULL,'Dilaporkan',%s)", (item["id"], reporter_id))

            tokens = _keywords(f"{name} {description}")
            if tokens:
                opposite = "TEMUAN" if item_type == "HILANG" else "HILANG"
                candidates = conn.execute(
                    """SELECT id,\"type\",reporter_id,nama_barang,deskripsi FROM lost_found_schema.items
                       WHERE id<>%s AND \"type\"=%s AND status IN ('Dilaporkan','Dicocokkan')
                         AND lower(btrim(kategori))=lower(btrim(%s))
                         AND lower(btrim(lokasi))=lower(btrim(%s)) AND tanggal_kejadian=%s""",
                    (item["id"],opposite,category,location,event_date),
                ).fetchall()
                for candidate in candidates:
                    if not tokens.intersection(_keywords(f"{candidate['nama_barang']} {candidate['deskripsi']}")):
                        continue
                    lost_id, found_id = (item["id"], candidate["id"]) if item_type == "HILANG" else (candidate["id"], item["id"])
                    inserted = conn.execute(
                        """INSERT INTO lost_found_schema.item_matches(lost_item_id,found_item_id,skor,status)
                           VALUES(%s,%s,4.00,'MATCHED') ON CONFLICT(lost_item_id,found_item_id) DO NOTHING RETURNING id""",
                        (lost_id,found_id),
                    ).fetchone()
                    if not inserted:
                        continue
                    for matched_id in (item["id"], candidate["id"]):
                        previous = conn.execute(
                            "UPDATE lost_found_schema.items SET status='Dicocokkan' WHERE id=%s AND status='Dilaporkan' RETURNING id",
                            (matched_id,),
                        ).fetchone()
                        if previous:
                            conn.execute(
                                "INSERT INTO lost_found_schema.item_history(item_id,status_lama,status_baru,actor_id,catatan) VALUES(%s,'Dilaporkan','Dicocokkan',%s,'Aturan kategori, lokasi, tanggal, dan kata kunci cocok')",
                                (matched_id, reporter_id),
                            )
                    matches.append((candidate["id"],candidate["reporter_id"]))
            item = conn.execute(f"SELECT {PUBLIC_COLUMNS} FROM lost_found_schema.items WHERE id=%s", (item["id"],)).fetchone()
        return item, matches

    def get(self, item_id: UUID) -> dict[str, Any] | None:
        with pool.connection() as conn:
            return conn.execute(f"SELECT {PUBLIC_COLUMNS} FROM lost_found_schema.items WHERE id=%s", (item_id,)).fetchone()

    def get_owner(self, item_id: UUID) -> dict[str, Any] | None:
        with pool.connection() as conn:
            return conn.execute(f"SELECT {PUBLIC_COLUMNS},reporter_id,foto_path FROM lost_found_schema.items WHERE id=%s", (item_id,)).fetchone()

    def mine(self, reporter_id: UUID, limit: int, offset: int) -> list[dict[str, Any]]:
        with pool.connection() as conn:
            return conn.execute(
                f"SELECT {PUBLIC_COLUMNS} FROM lost_found_schema.items WHERE reporter_id=%s ORDER BY created_at DESC LIMIT %s OFFSET %s",
                (reporter_id,limit,offset),
            ).fetchall()

    def track(self, code: str) -> dict[str, Any] | None:
        with pool.connection() as conn:
            item = conn.execute("SELECT id,item_no,status,created_at FROM lost_found_schema.items WHERE tracking_code=%s", (code,)).fetchone()
            if not item:
                return None
            history = conn.execute(
                "SELECT status_baru AS status,created_at AS occurred_at FROM lost_found_schema.item_history WHERE item_id=%s ORDER BY created_at,id",
                (item["id"],),
            ).fetchall()
            return {"item_no":item["item_no"],"status":item["status"],"created_at":item["created_at"],"history":history}

    def history(self, item_id: UUID) -> list[dict[str, Any]]:
        with pool.connection() as conn:
            return conn.execute(
                "SELECT id,status_lama,status_baru,actor_id,catatan,created_at FROM lost_found_schema.item_history WHERE item_id=%s ORDER BY created_at,id",
                (item_id,),
            ).fetchall()

    def create_claim(self, item_id: UUID, claimant_id: UUID, body: ClaimCreate, evidence_path: str | None) -> tuple[dict[str, Any], UUID]:
        with pool.connection() as conn, conn.transaction():
            item = conn.execute("SELECT reporter_id,status FROM lost_found_schema.items WHERE id=%s FOR UPDATE", (item_id,)).fetchone()
            if not item:
                raise HTTPException(404, "Item was not found")
            if item["reporter_id"] == claimant_id:
                raise HTTPException(409, "A reporter cannot claim their own item")
            if item["status"] != "Dicocokkan":
                raise HTTPException(409, "Claims are accepted only for matched items")
            duplicate = conn.execute("SELECT 1 FROM lost_found_schema.claims WHERE item_id=%s AND claimant_id=%s AND status='Diajukan'", (item_id,claimant_id)).fetchone()
            if duplicate:
                raise HTTPException(409, "You already have a pending claim for this item")
            claim = conn.execute(
                """INSERT INTO lost_found_schema.claims(item_id,claimant_id,deskripsi_bukti,bukti_path,status)
                   VALUES(%s,%s,%s,%s,'Diajukan') RETURNING id,item_id,claimant_id,deskripsi_bukti,bukti_path,status,verified_by,verified_at,handed_over_at""",
                (item_id,claimant_id,body.deskripsi_bukti.strip(),evidence_path),
            ).fetchone()
            conn.execute("UPDATE lost_found_schema.items SET status='Klaim Diajukan' WHERE id=%s", (item_id,))
            conn.execute("INSERT INTO lost_found_schema.item_history(item_id,status_lama,status_baru,actor_id,catatan) VALUES(%s,'Dicocokkan','Klaim Diajukan',%s,%s)", (item_id,claimant_id,f"CLAIM_ID={claim['id']}; status=Diajukan"))
            return claim, item["reporter_id"]

    def list_claims(self, claimant_id: UUID | None, status: str | None, limit: int, offset: int) -> list[dict[str, Any]]:
        clauses=[]; params=[]
        if claimant_id:
            clauses.append("c.claimant_id=%s"); params.append(claimant_id)
        if status:
            clauses.append("c.status=%s"); params.append(status)
        where=f"WHERE {' AND '.join(clauses)}" if clauses else ""
        params.extend((limit,offset))
        with pool.connection() as conn:
            return conn.execute(
                f"""SELECT c.id,c.item_id,c.claimant_id,c.deskripsi_bukti,c.bukti_path,c.status,c.verified_by,c.verified_at,c.handed_over_at,
                           i.item_no,i.nama_barang,i.status AS item_status
                    FROM lost_found_schema.claims c JOIN lost_found_schema.items i ON i.id=c.item_id
                    {where} ORDER BY c.verified_at NULLS FIRST,c.id LIMIT %s OFFSET %s""",
                params,
            ).fetchall()

    def decide_claim(self, claim_id: UUID, actor_id: UUID, decision: str, note: str | None) -> tuple[dict[str, Any], UUID, UUID]:
        with pool.connection() as conn, conn.transaction():
            claim = conn.execute(
                """SELECT c.id,c.item_id,c.claimant_id,c.status AS claim_status,i.reporter_id,i.status AS item_status
                   FROM lost_found_schema.claims c JOIN lost_found_schema.items i ON i.id=c.item_id
                   WHERE c.id=%s FOR UPDATE OF c,i""", (claim_id,),
            ).fetchone()
            if not claim:
                raise HTTPException(404, "Claim was not found")
            if claim["claim_status"] != "Diajukan" or claim["item_status"] != "Klaim Diajukan":
                raise HTTPException(409, "Claim is not awaiting verification")
            approved = decision == "VERIFIED"
            new_item_status = "Klaim Diverifikasi" if approved else "Dicocokkan"
            claim_status = "Diverifikasi" if approved else "Ditolak"
            updated = conn.execute(
                "UPDATE lost_found_schema.claims SET status=%s,verified_by=%s,verified_at=now() WHERE id=%s RETURNING id,item_id,claimant_id,deskripsi_bukti,bukti_path,status,verified_by,verified_at,handed_over_at",
                (claim_status,actor_id,claim_id),
            ).fetchone()
            conn.execute("UPDATE lost_found_schema.items SET status=%s WHERE id=%s", (new_item_status,claim["item_id"]))
            conn.execute(
                "INSERT INTO lost_found_schema.item_history(item_id,status_lama,status_baru,actor_id,catatan) VALUES(%s,'Klaim Diajukan',%s,%s,%s)",
                (claim["item_id"],new_item_status,actor_id,f"CLAIM_ID={claim_id}; status={claim_status}" + (f"; {note}" if note else "")),
            )
            return updated, claim["claimant_id"], claim["reporter_id"]

    def handover(self, claim_id: UUID, actor_id: UUID) -> tuple[dict[str, Any], UUID, UUID, UUID]:
        with pool.connection() as conn, conn.transaction():
            row = conn.execute(
                """SELECT c.id,c.item_id,c.claimant_id,c.status AS claim_status,i.reporter_id,i.status AS item_status
                   FROM lost_found_schema.claims c JOIN lost_found_schema.items i ON i.id=c.item_id
                   WHERE c.id=%s FOR UPDATE OF c,i""", (claim_id,),
            ).fetchone()
            if not row:
                raise HTTPException(404, "Claim was not found")
            if row["claim_status"] != "Diverifikasi" or row["item_status"] != "Klaim Diverifikasi":
                raise HTTPException(409, "Only a verified claim can be handed over")
            claim = conn.execute(
                "UPDATE lost_found_schema.claims SET status='Diserahkan',handed_over_at=now() WHERE id=%s RETURNING id,item_id,claimant_id,status,verified_by,verified_at,handed_over_at",
                (claim_id,),
            ).fetchone()
            conn.execute("UPDATE lost_found_schema.items SET status='Diserahkan' WHERE id=%s", (row["item_id"],))
            conn.execute("INSERT INTO lost_found_schema.item_history(item_id,status_lama,status_baru,actor_id,catatan) VALUES(%s,'Klaim Diverifikasi','Diserahkan',%s,%s)", (row["item_id"],actor_id,f"CLAIM_ID={claim_id}; status=Diserahkan"))
            return claim,row["claimant_id"],row["reporter_id"],row["item_id"]

    def claim_history(self, claim_id: UUID, actor_id: UUID, role: str) -> list[dict[str, Any]]:
        with pool.connection() as conn:
            claim = conn.execute(
                """SELECT c.claimant_id,c.item_id,i.reporter_id FROM lost_found_schema.claims c
                   JOIN lost_found_schema.items i ON i.id=c.item_id WHERE c.id=%s""", (claim_id,),
            ).fetchone()
            if not claim:
                raise HTTPException(404,"Claim was not found")
            if role != "ADM" and actor_id not in (claim["claimant_id"],claim["reporter_id"]):
                raise HTTPException(403,"You may not access this claim history")
            return conn.execute(
                """SELECT id,status_lama,status_baru,actor_id,catatan,created_at FROM lost_found_schema.item_history
                   WHERE item_id=%s AND catatan LIKE %s ORDER BY created_at,id""",
                (claim["item_id"],f"CLAIM_ID={claim_id};%"),
            ).fetchall()

    def claim_evidence(self, claim_id: UUID) -> dict[str, Any] | None:
        with pool.connection() as conn:
            return conn.execute(
                """SELECT c.claimant_id,c.bukti_path,i.reporter_id FROM lost_found_schema.claims c
                   JOIN lost_found_schema.items i ON i.id=c.item_id WHERE c.id=%s""",(claim_id,),
            ).fetchone()

    def close_item(self, item_id: UUID, actor_id: UUID, note: str | None) -> dict[str, Any]:
        with pool.connection() as conn, conn.transaction():
            row=conn.execute("SELECT status FROM lost_found_schema.items WHERE id=%s FOR UPDATE",(item_id,)).fetchone()
            if not row:
                raise HTTPException(404,"Item was not found")
            if row["status"] != "Diserahkan":
                raise HTTPException(409,"Only a handed-over item can be closed")
            updated=conn.execute("UPDATE lost_found_schema.items SET status='Ditutup' WHERE id=%s RETURNING id,item_no,status",(item_id,)).fetchone()
            conn.execute("INSERT INTO lost_found_schema.item_history(item_id,status_lama,status_baru,actor_id,catatan) VALUES(%s,'Diserahkan','Ditutup',%s,%s)",(item_id,actor_id,note))
            return updated

    def statistics(self, date_from: date | None, date_to: date | None) -> dict[str, Any]:
        clauses=[]; params=[]
        if date_from: clauses.append("created_at::date >= %s"); params.append(date_from)
        if date_to: clauses.append("created_at::date <= %s"); params.append(date_to)
        where=f"WHERE {' AND '.join(clauses)}" if clauses else ""
        with pool.connection() as conn:
            counts=conn.execute(f"SELECT \"type\",status,count(*) AS count FROM lost_found_schema.items {where} GROUP BY \"type\",status ORDER BY \"type\",status",params).fetchall()
            returned=conn.execute(f"""SELECT count(*) AS returned_count,avg(extract(epoch FROM (h.created_at-i.created_at))/3600.0) AS average_hours
                FROM lost_found_schema.items i JOIN LATERAL (SELECT created_at FROM lost_found_schema.item_history WHERE item_id=i.id AND status_baru='Diserahkan' ORDER BY created_at LIMIT 1) h ON true {where.replace('created_at::date','i.created_at::date')}""",params).fetchone()
        return {"by_type_and_status":counts,"returned_count":returned["returned_count"],"average_hours_to_handover":returned["average_hours"]}


item_repository = ItemRepository()
