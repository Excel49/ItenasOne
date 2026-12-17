import re
from datetime import date
from secrets import token_hex, token_urlsafe
from typing import Any
from uuid import UUID

from fastapi import HTTPException
from psycopg.rows import dict_row

from .database import pool
from .schemas import ClaimCreate

PUBLIC_COLUMNS = 'id,item_no,tracking_code,"type",kategori,nama_barang,deskripsi,lokasi,tanggal_kejadian,status,created_at,kondisi_barang,waktu_penemuan,custody_mode,reported_staff_name,reported_storage_location,storage_location,deposited_at'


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

    def create(self, reporter_id: UUID, item_type: str, category: str, name: str, description: str, location: str, event_date: date, photo_path: str | None, found: dict | None = None) -> tuple[dict[str, Any], list[tuple[UUID, UUID]]]:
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
            found = found or {}
            custody_mode = found.get("custody_mode")
            initial_status = "Dilaporkan" if item_type == "HILANG" else (
                "Diamankan Pelapor" if custody_mode == "REPORTER_SECURED" else "Menunggu Pengambilan"
            )
            item = conn.execute(
                f"""INSERT INTO lost_found_schema.items(item_no,tracking_code,\"type\",reporter_id,kategori,nama_barang,deskripsi,lokasi,tanggal_kejadian,foto_path,
                    kondisi_barang,waktu_penemuan,custody_mode,reported_staff_name,reported_storage_location,status)
                    VALUES(%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s) RETURNING {PUBLIC_COLUMNS}""",
                (item_no,tracking_code,item_type,reporter_id,category.strip(),name.strip(),description.strip(),location.strip(),event_date,photo_path,
                 found.get("kondisi_barang"),found.get("waktu_penemuan"),custody_mode,found.get("reported_staff_name"),found.get("reported_storage_location"),initial_status),
            ).fetchone()
            conn.execute("INSERT INTO lost_found_schema.item_history(item_id,status_lama,status_baru,actor_id,catatan) VALUES(%s,NULL,%s,%s,%s)", (item["id"],initial_status,reporter_id,f"Laporan {item_type}; mode penitipan={custody_mode or 'N/A'}"))

            tokens = _keywords(f"{name} {description}")
            if tokens:
                opposite = "TEMUAN" if item_type == "HILANG" else "HILANG"
                candidates = conn.execute(
                    """SELECT id,\"type\",reporter_id,nama_barang,deskripsi,status FROM lost_found_schema.items
                       WHERE id<>%s AND \"type\"=%s AND status IN ('Dilaporkan','Menunggu Pengambilan','Diamankan Pelapor','Dititipkan')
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
                    for matched_id, matched_status in ((item["id"],item["status"]),(candidate["id"],candidate["status"])):
                        conn.execute(
                            "INSERT INTO lost_found_schema.item_history(item_id,status_lama,status_baru,actor_id,catatan) VALUES(%s,%s,%s,%s,'Potensi kecocokan kategori, lokasi, tanggal, dan kata kunci ditemukan; status penitipan tidak berubah')",
                            (matched_id,matched_status,matched_status,reporter_id),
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

    def ptg_can_access_item(self, item_id: UUID, actor_id: UUID) -> bool:
        with pool.connection() as conn:
            row=conn.execute(
                """SELECT 1 FROM lost_found_schema.items i WHERE i.id=%s AND i."type"='TEMUAN'
                   AND i.status IN ('Menunggu Pengambilan','Diamankan Pelapor','Dititipkan','Klaim Diajukan','Perlu Informasi','Disetujui','Siap Diambil')
                   AND (i.status IN ('Menunggu Pengambilan','Diamankan Pelapor') OR EXISTS (
                       SELECT 1 FROM lost_found_schema.claims c WHERE c.item_id=i.id AND c.pickup_officer_id=%s AND c.status='Siap Diambil'
                   ))""",
                (item_id,actor_id),
            ).fetchone()
            return bool(row)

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

    def confirm_custody(self, item_id: UUID, actor_id: UUID, storage_location: str, note: str | None) -> dict[str, Any]:
        with pool.connection() as conn, conn.transaction():
            item = conn.execute('SELECT status,"type" FROM lost_found_schema.items WHERE id=%s FOR UPDATE', (item_id,)).fetchone()
            if not item:
                raise HTTPException(404, "Item was not found")
            if item["type"] != "TEMUAN" or item["status"] not in ("Menunggu Pengambilan", "Diamankan Pelapor"):
                raise HTTPException(409, "This found item is not awaiting official custody confirmation")
            legacy = conn.execute(
                "SELECT id,item_id,claimant_id FROM lost_found_schema.claims WHERE item_id=%s AND awaiting_legacy_custody=true FOR UPDATE",
                (item_id,),
            ).fetchall()
            target_status = "Klaim Diajukan" if legacy else "Dititipkan"
            updated = conn.execute(
                "UPDATE lost_found_schema.items SET status=%s,storage_location=%s,deposited_by=%s,deposited_at=now() WHERE id=%s RETURNING id,item_no,status,storage_location,deposited_by,deposited_at",
                (target_status,storage_location.strip(),actor_id,item_id),
            ).fetchone()
            conn.execute(
                "INSERT INTO lost_found_schema.item_history(item_id,status_lama,status_baru,actor_id,catatan) VALUES(%s,%s,%s,%s,%s)",
                (item_id,item["status"],target_status,actor_id,note or f"PTG mengonfirmasi penitipan resmi di {storage_location.strip()}"),
            )
            for claim in legacy:
                conn.execute("UPDATE lost_found_schema.claims SET status='Diajukan',awaiting_legacy_custody=false WHERE id=%s", (claim["id"],))
            return updated | {"legacy_claimant_ids":[claim["claimant_id"] for claim in legacy]}

    def ptg_tasks(self, actor_id: UUID) -> dict[str, list[dict[str, Any]]]:
        with pool.connection() as conn:
            custody = conn.execute(
                """SELECT id,item_no,nama_barang,kategori,lokasi,status,custody_mode,reported_staff_name,reported_storage_location,created_at
                   FROM lost_found_schema.items WHERE "type"='TEMUAN' AND status IN ('Menunggu Pengambilan','Diamankan Pelapor')
                   ORDER BY created_at,id LIMIT 100"""
            ).fetchall()
            pickups = conn.execute(
                """SELECT c.id,c.claim_no,c.item_id,c.claimant_id,c.status,c.pickup_location,c.ticket_issued_at,
                          i.item_no,i.nama_barang,i.kategori
                   FROM lost_found_schema.claims c JOIN lost_found_schema.items i ON i.id=c.item_id
                   WHERE c.pickup_officer_id=%s AND c.status='Siap Diambil' ORDER BY c.ticket_issued_at,c.id LIMIT 100""",
                (actor_id,),
            ).fetchall()
            return {"custody": custody, "pickups": pickups}

    def create_claim(self, item_id: UUID, claimant_id: UUID, claimant_name: str, claimant_nim_nip: str, body: ClaimCreate, evidence_path: str | None) -> tuple[dict[str, Any], UUID]:
        with pool.connection() as conn, conn.transaction():
            item = conn.execute('SELECT reporter_id,"type",status FROM lost_found_schema.items WHERE id=%s FOR UPDATE', (item_id,)).fetchone()
            if not item:
                raise HTTPException(404, "Item was not found")
            if item["reporter_id"] == claimant_id:
                raise HTTPException(409, "A reporter cannot claim their own item")
            if item["type"] != "TEMUAN":
                raise HTTPException(409, "Only found items can be claimed")
            if item["status"] != "Dititipkan":
                raise HTTPException(409, "Claims are accepted only after PTG confirms official custody")
            duplicate = conn.execute("SELECT 1 FROM lost_found_schema.claims WHERE item_id=%s AND status IN ('Diajukan','Perlu Informasi','Disetujui','Siap Diambil')", (item_id,)).fetchone()
            if duplicate:
                raise HTTPException(409, "This item already has an active claim")
            claim_no = f"CLM-{date.today().strftime('%y%m%d')}-{token_hex(6).upper()}"
            claim = conn.execute(
                """INSERT INTO lost_found_schema.claims(item_id,claimant_id,claimant_name_snapshot,claimant_nim_nip_snapshot,deskripsi_bukti,bukti_path,status,claim_no)
                   VALUES(%s,%s,%s,%s,%s,%s,'Diajukan',%s) RETURNING id,item_id,claimant_id,claimant_name_snapshot AS claimant_nama,claimant_nim_nip_snapshot AS claimant_nim_nip,deskripsi_bukti,bukti_path,status,verified_by,verified_at,handed_over_at,claim_no""",
                (item_id,claimant_id,claimant_name,claimant_nim_nip,body.deskripsi_bukti.strip(),evidence_path,claim_no),
            ).fetchone()
            conn.execute("UPDATE lost_found_schema.items SET status='Klaim Diajukan' WHERE id=%s", (item_id,))
            conn.execute("INSERT INTO lost_found_schema.item_history(item_id,status_lama,status_baru,actor_id,catatan) VALUES(%s,'Dititipkan','Klaim Diajukan',%s,%s)", (item_id,claimant_id,f"CLAIM_ID={claim['id']}; status=Diajukan"))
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
                           c.claim_no,c.claimant_name_snapshot AS claimant_nama,c.claimant_nim_nip_snapshot AS claimant_nim_nip,
                           c.pickup_location,c.pickup_officer_id,c.ticket_code,c.ticket_issued_at,c.rejection_reason,
                           i.item_no,i.nama_barang,i.status AS item_status
                    FROM lost_found_schema.claims c JOIN lost_found_schema.items i ON i.id=c.item_id
                    {where} ORDER BY c.verified_at NULLS FIRST,c.id LIMIT %s OFFSET %s""",
                params,
            ).fetchall()

    def decide_claim(self, claim_id: UUID, actor_id: UUID, actor_name: str, decision: str, note: str | None,
                     pickup_location: str | None = None, pickup_officer_id: UUID | None = None) -> tuple[dict[str, Any], UUID, UUID]:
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
            if decision == "VERIFIED" and (not pickup_location or not pickup_officer_id):
                raise HTTPException(400, "Pickup location and responsible PTG are required for approval")
            new_item_status = {"NEED_INFO":"Perlu Informasi","REJECTED":"Dititipkan","VERIFIED":"Siap Diambil"}[decision]
            claim_status = {"NEED_INFO":"Perlu Informasi","REJECTED":"Ditolak","VERIFIED":"Siap Diambil"}[decision]
            ticket_code = token_urlsafe(32) if decision == "VERIFIED" else None
            updated = conn.execute(
                """UPDATE lost_found_schema.claims SET status=%s,
                       verified_by=CASE WHEN %s THEN %s ELSE verified_by END,
                       verified_at=CASE WHEN %s THEN now() ELSE verified_at END,
                       pickup_location=CASE WHEN %s THEN %s ELSE pickup_location END,
                       pickup_officer_id=CASE WHEN %s THEN %s ELSE pickup_officer_id END,
                       ticket_code=CASE WHEN %s THEN %s ELSE NULL END,
                       ticket_issued_at=CASE WHEN %s THEN now() ELSE NULL END,
                       rejection_reason=CASE WHEN %s THEN %s ELSE NULL END
                   WHERE id=%s RETURNING id,item_id,claimant_id,deskripsi_bukti,bukti_path,status,verified_by,verified_at,handed_over_at,
                       claim_no,claimant_name_snapshot AS claimant_nama,claimant_nim_nip_snapshot AS claimant_nim_nip,
                       pickup_location,pickup_officer_id,ticket_code,ticket_issued_at,rejection_reason""",
                (claim_status,decision=="VERIFIED",actor_id,decision=="VERIFIED",decision=="VERIFIED",pickup_location,decision=="VERIFIED",pickup_officer_id,
                 decision=="VERIFIED",ticket_code,decision=="VERIFIED",decision=="REJECTED",note if decision=="REJECTED" else None,claim_id),
            ).fetchone()
            conn.execute("UPDATE lost_found_schema.items SET status=%s WHERE id=%s", (new_item_status,claim["item_id"]))
            if decision == "VERIFIED":
                conn.execute(
                    "INSERT INTO lost_found_schema.item_history(item_id,status_lama,status_baru,actor_id,catatan) VALUES(%s,'Klaim Diajukan','Disetujui',%s,%s)",
                    (claim["item_id"],actor_id,f"CLAIM_ID={claim_id}; status=Disetujui" + (f"; {note}" if note else "")),
                )
            else:
                conn.execute(
                    "INSERT INTO lost_found_schema.item_history(item_id,status_lama,status_baru,actor_id,catatan) VALUES(%s,%s,%s,%s,%s)",
                    (claim["item_id"],claim["item_status"],new_item_status,actor_id,f"CLAIM_ID={claim_id}; status={claim_status}; {note.strip()}"),
                )
            if decision == "VERIFIED":
                conn.execute("INSERT INTO lost_found_schema.item_history(item_id,status_lama,status_baru,actor_id,catatan) VALUES(%s,'Disetujui','Siap Diambil',%s,%s)", (claim["item_id"],actor_id,f"CLAIM_ID={claim_id}; tiket pengambilan diterbitkan"))
            elif decision in ("NEED_INFO","REJECTED"):
                conn.execute(
                    "INSERT INTO lost_found_schema.claim_messages(claim_id,author_id,author_role,author_name,message) VALUES(%s,%s,'ADM',%s,%s)",
                    (claim_id,actor_id,actor_name,note.strip()),
                )
            return updated, claim["claimant_id"], claim["reporter_id"]

    def claim_messages(self, claim_id: UUID, actor_id: UUID, role: str) -> list[dict[str, Any]]:
        with pool.connection() as conn:
            claim = conn.execute("SELECT claimant_id FROM lost_found_schema.claims WHERE id=%s", (claim_id,)).fetchone()
            if not claim:
                raise HTTPException(404, "Claim was not found")
            if role != "ADM" and (role not in ("MHS", "DSN") or claim["claimant_id"] != actor_id):
                raise HTTPException(403, "You may not access this claim conversation")
            return conn.execute("SELECT id,claim_id,author_id,author_role,author_name,message,created_at FROM lost_found_schema.claim_messages WHERE claim_id=%s ORDER BY created_at,id", (claim_id,)).fetchall()

    def add_claim_message(self, claim_id: UUID, actor_id: UUID, role: str, author_name: str, message: str) -> dict[str, Any]:
        if role not in ("ADM", "MHS", "DSN"):
            raise HTTPException(403, "Only the claimant and ADM may participate in claim conversations")
        participant_role = "ADM" if role == "ADM" else "MHS"
        with pool.connection() as conn, conn.transaction():
            claim = conn.execute("SELECT claimant_id,status,item_id FROM lost_found_schema.claims WHERE id=%s FOR UPDATE", (claim_id,)).fetchone()
            if not claim:
                raise HTTPException(404, "Claim was not found")
            if participant_role == "MHS" and claim["claimant_id"] != actor_id:
                raise HTTPException(403, "You may only reply to your own claim")
            message_row = conn.execute(
                "INSERT INTO lost_found_schema.claim_messages(claim_id,author_id,author_role,author_name,message) VALUES(%s,%s,%s,%s,%s) RETURNING id,claim_id,author_id,author_role,author_name,message,created_at",
                (claim_id,actor_id,participant_role,author_name.strip(),message.strip()),
            ).fetchone()
            if participant_role == "MHS" and claim["status"] == "Perlu Informasi":
                conn.execute("UPDATE lost_found_schema.claims SET status='Diajukan' WHERE id=%s", (claim_id,))
                conn.execute("UPDATE lost_found_schema.items SET status='Klaim Diajukan' WHERE id=%s AND status='Perlu Informasi'", (claim["item_id"],))
                conn.execute("INSERT INTO lost_found_schema.item_history(item_id,status_lama,status_baru,actor_id,catatan) VALUES(%s,'Perlu Informasi','Klaim Diajukan',%s,%s)", (claim["item_id"],actor_id,f"CLAIM_ID={claim_id}; pemohon mengirim informasi tambahan"))
            return message_row

    def validate_ticket(self, ticket_code: str, actor_id: UUID) -> dict[str, Any]:
        with pool.connection() as conn, conn.transaction():
            row = conn.execute(
                """SELECT c.id,c.claim_no,c.item_id,c.claimant_id,c.status,c.pickup_location,c.pickup_officer_id,c.ticket_issued_at,
                          i.item_no,i.nama_barang,i.kategori,i.kondisi_barang,i.storage_location,i.status AS item_status
                   FROM lost_found_schema.claims c JOIN lost_found_schema.items i ON i.id=c.item_id WHERE c.ticket_code=%s FOR UPDATE OF c""",
                (ticket_code,),
            ).fetchone()
            if not row:
                raise HTTPException(404, "Tiket pengambilan tidak ditemukan")
            if row["pickup_officer_id"] != actor_id:
                raise HTTPException(403, "Tiket ini ditugaskan kepada petugas lain")
            if row["status"] != "Siap Diambil" or row["item_status"] != "Siap Diambil":
                raise HTTPException(409, "Tiket telah digunakan atau tidak aktif")
            validation=conn.execute("UPDATE lost_found_schema.claims SET ticket_validated_by=%s,ticket_validated_at=now() WHERE id=%s RETURNING ticket_validated_by,ticket_validated_at",(actor_id,row["id"])).fetchone()
            return row | validation

    def handover(self, ticket_code: str, actor_id: UUID, identity_verified: bool) -> tuple[dict[str, Any], UUID, UUID]:
        with pool.connection() as conn, conn.transaction():
            row = conn.execute(
                """SELECT c.id,c.item_id,c.claimant_id,c.status AS claim_status,c.claim_no,c.ticket_code,c.pickup_officer_id,c.ticket_validated_by,c.ticket_validated_at,
                          i.reporter_id,i.status AS item_status
                   FROM lost_found_schema.claims c JOIN lost_found_schema.items i ON i.id=c.item_id
                   WHERE c.ticket_code=%s FOR UPDATE OF c,i""", (ticket_code,),
            ).fetchone()
            if not row:
                raise HTTPException(404, "Tiket pengambilan tidak ditemukan")
            if row["pickup_officer_id"] != actor_id:
                raise HTTPException(403, "Tiket ini ditugaskan kepada petugas lain")
            if not identity_verified:
                raise HTTPException(400, "Identitas pemilik harus diverifikasi petugas")
            if row["claim_status"] != "Siap Diambil" or row["item_status"] != "Siap Diambil":
                raise HTTPException(409, "Tiket telah digunakan atau tidak aktif")
            if row["ticket_validated_by"] != actor_id or not row["ticket_validated_at"]:
                raise HTTPException(409, "Petugas harus memvalidasi tiket sebelum mencatat serah terima")
            claim = conn.execute(
                "UPDATE lost_found_schema.claims SET status='Diambil',handed_over_at=now(),ticket_used_at=now(),handover_by=%s,identity_verified_at=now() WHERE id=%s AND ticket_used_at IS NULL RETURNING id,item_id,claimant_id,status,verified_by,verified_at,handed_over_at,claim_no",
                (actor_id,row["id"]),
            ).fetchone()
            if not claim:
                raise HTTPException(409, "Tiket ini telah digunakan")
            conn.execute("UPDATE lost_found_schema.items SET status='Diambil' WHERE id=%s", (row["item_id"],))
            conn.execute("INSERT INTO lost_found_schema.item_history(item_id,status_lama,status_baru,actor_id,catatan) VALUES(%s,'Siap Diambil','Diambil',%s,%s)", (row["item_id"],actor_id,f"CLAIM_ID={row['id']}; tiket {row['claim_no']} divalidasi dan barang diserahkan"))
            return claim,row["claimant_id"],row["reporter_id"]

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

    def statistics(self, date_from: date | None, date_to: date | None) -> dict[str, Any]:
        clauses=[]; params=[]
        if date_from: clauses.append("created_at::date >= %s"); params.append(date_from)
        if date_to: clauses.append("created_at::date <= %s"); params.append(date_to)
        where=f"WHERE {' AND '.join(clauses)}" if clauses else ""
        with pool.connection() as conn:
            counts=conn.execute(f"SELECT \"type\",status,count(*) AS count FROM lost_found_schema.items {where} GROUP BY \"type\",status ORDER BY \"type\",status",params).fetchall()
            returned=conn.execute(f"""SELECT count(*) AS returned_count,avg(extract(epoch FROM (h.created_at-i.created_at))/3600.0) AS average_hours
                FROM lost_found_schema.items i JOIN LATERAL (SELECT created_at FROM lost_found_schema.item_history WHERE item_id=i.id AND status_baru='Diambil' ORDER BY created_at LIMIT 1) h ON true {where.replace('created_at::date','i.created_at::date')}""",params).fetchone()
        return {"by_type_and_status":counts,"returned_count":returned["returned_count"],"average_hours_to_handover":returned["average_hours"]}


item_repository = ItemRepository()
