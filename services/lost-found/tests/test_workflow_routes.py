import unittest
import json
from datetime import date, datetime, timezone
from unittest.mock import AsyncMock, patch
from uuid import uuid4

from fastapi import HTTPException

from app.main import app
from app import routes
from app.config import settings
from app.schemas import ClaimDecision, ClaimMessageCreate, CustodyConfirmation, HandoverConfirmation, TicketValidation


async def asgi_get(path, user_id, role):
    messages=[]
    async def receive():
        return {"type":"http.request","body":b"","more_body":False}
    async def send(message):
        messages.append(message)
    scope={"type":"http","asgi":{"version":"3.0","spec_version":"2.3"},"http_version":"1.1","method":"GET",
        "scheme":"http","path":path,"raw_path":path.encode(),"query_string":b"","root_path":"",
        "headers":[(b"x-internal-key",settings.INTERNAL_SERVICE_KEY.encode()),(b"x-user-id",str(user_id).encode()),(b"x-user-role",role.encode())],
        "client":("127.0.0.1",12345),"server":("testserver",80)}
    await app(scope,receive,send)
    start=next(message for message in messages if message["type"]=="http.response.start")
    body=b"".join(message.get("body",b"") for message in messages if message["type"]=="http.response.body")
    return start["status"],json.loads(body)


class MemoryWorkflow:
    """Exercise route wiring/RBAC without touching a developer or CI database."""
    def __init__(self):
        self.mhs_reporter = uuid4()
        self.mhs_claimant = uuid4()
        self.dsn_reporter = uuid4()
        self.dsn_claimant = uuid4()
        self.admin = uuid4()
        self.ptg = uuid4()
        self.other_ptg = uuid4()
        self.item = None
        self.claim = None
        self.messages = []
        self.used_codes = set()

    def create(self, reporter_id, item_type, category, name, description, location, event_date, photo_path, found=None):
        mode = (found or {}).get("custody_mode")
        status = "Dilaporkan" if item_type == "HILANG" else ("Diamankan Pelapor" if mode == "REPORTER_SECURED" else "Menunggu Pengambilan")
        self.item = {"id": uuid4(), "item_no": "BRG-261215-8001", "type": item_type, "reporter_id": reporter_id,
            "kategori": category, "nama_barang": name, "deskripsi": description, "lokasi": location,
            "tanggal_kejadian": event_date, "foto_path": photo_path, "status": status, "created_at": datetime.now(timezone.utc),
            "kondisi_barang": (found or {}).get("kondisi_barang"), "waktu_penemuan": (found or {}).get("waktu_penemuan"),
            "custody_mode": mode, "reported_staff_name": (found or {}).get("reported_staff_name"),
            "reported_storage_location": (found or {}).get("reported_storage_location"), "storage_location": None,
            "tracking_code": "test-tracking-code-1234567890"}
        return self.item, []

    def get(self, item_id):
        return self.item if self.item and self.item["id"] == item_id else None

    def get_owner(self, item_id):
        return self.item if self.item and self.item["id"] == item_id else None

    def mine(self, reporter_id, limit, offset):
        return [self.item] if self.item and self.item["reporter_id"] == reporter_id else []

    def ptg_tasks(self, actor_id):
        custody = [self.item] if self.item and self.item["status"] in ("Menunggu Pengambilan", "Diamankan Pelapor") else []
        pickups = [self.claim] if self.claim and self.claim["pickup_officer_id"] == actor_id and self.claim["status"] == "Siap Diambil" else []
        return {"custody": custody, "pickups": pickups}

    def confirm_custody(self, item_id, actor_id, storage_location, note):
        if self.item["id"] != item_id or self.item["status"] not in ("Menunggu Pengambilan", "Diamankan Pelapor"):
            raise HTTPException(409, "not awaiting receipt")
        self.item.update(status="Dititipkan", storage_location=storage_location, deposited_by=actor_id, deposited_at=datetime.now(timezone.utc))
        return self.item

    def create_claim(self, item_id, claimant_id, claimant_name, claimant_nim_nip, body, evidence_path):
        if item_id != self.item["id"]: raise HTTPException(404, "missing")
        if claimant_id == self.item["reporter_id"]: raise HTTPException(409, "owner cannot claim")
        if self.item["type"] != "TEMUAN" or self.item["status"] != "Dititipkan": raise HTTPException(409, "not claimable")
        if self.claim and self.claim["status"] in ("Diajukan", "Perlu Informasi", "Disetujui", "Siap Diambil"):
            raise HTTPException(409, "active claim exists")
        self.claim = {"id": uuid4(), "item_id": item_id, "item_no": self.item["item_no"], "nama_barang": self.item["nama_barang"],
            "claim_no": "CLM-261215-TEST", "claimant_id": claimant_id, "claimant_nama": claimant_name,
            "claimant_nim_nip": claimant_nim_nip, "deskripsi_bukti": body.deskripsi_bukti, "bukti_path": evidence_path,
            "status": "Diajukan", "verified_by": None, "verified_at": None, "handed_over_at": None,
            "pickup_location": None, "pickup_officer_id": None, "ticket_code": None, "ticket_issued_at": None, "rejection_reason": None}
        self.item["status"] = "Klaim Diajukan"
        self.messages = []
        return self.claim, self.item["reporter_id"]

    def list_claims(self, claimant_id, status, limit, offset):
        if not self.claim: return []
        if claimant_id and self.claim["claimant_id"] != claimant_id: return []
        if status and self.claim["status"] != status: return []
        return [self.claim]

    def decide_claim(self, claim_id, actor_id, actor_name, decision, note, pickup_location=None, pickup_officer_id=None):
        if not self.claim or self.claim["id"] != claim_id: raise HTTPException(404, "missing")
        if self.claim["status"] != "Diajukan" or self.item["status"] != "Klaim Diajukan": raise HTTPException(409, "not pending")
        if decision == "NEED_INFO":
            self.claim["status"] = "Perlu Informasi"; self.item["status"] = "Perlu Informasi"
            self.messages.append({"id":1,"claim_id":claim_id,"author_id":actor_id,"author_role":"ADM","author_name":actor_name,"message":note,"created_at":datetime.now(timezone.utc)})
        elif decision == "REJECTED":
            self.claim["status"]="Ditolak"; self.claim["rejection_reason"]=note; self.item["status"]="Dititipkan"
            self.messages.append({"id":1,"claim_id":claim_id,"author_id":actor_id,"author_role":"ADM","author_name":actor_name,"message":note,"created_at":datetime.now(timezone.utc)})
        else:
            self.claim.update(status="Siap Diambil",verified_by=actor_id,verified_at=datetime.now(timezone.utc),pickup_location=pickup_location,
                pickup_officer_id=pickup_officer_id,ticket_code="one-time-secret-ticket",ticket_issued_at=datetime.now(timezone.utc))
            self.item["status"]="Siap Diambil"
        return self.claim, self.claim["claimant_id"], self.item["reporter_id"]

    def claim_messages(self, claim_id, actor_id, role):
        if not self.claim or self.claim["id"] != claim_id: raise HTTPException(404, "missing")
        if role != "ADM" and (role not in ("MHS", "DSN") or self.claim["claimant_id"] != actor_id): raise HTTPException(403, "private")
        return self.messages

    def add_claim_message(self, claim_id, actor_id, role, author_name, message):
        self.claim_messages(claim_id, actor_id, role)
        participant_role = "ADM" if role == "ADM" else "MHS"
        row={"id":len(self.messages)+1,"claim_id":claim_id,"author_id":actor_id,"author_role":participant_role,"author_name":author_name,"message":message,"created_at":datetime.now(timezone.utc)}
        self.messages.append(row)
        if participant_role == "MHS" and self.claim["status"] == "Perlu Informasi":
            self.claim["status"]="Diajukan"; self.item["status"]="Klaim Diajukan"
        return row

    def claim_evidence(self, claim_id):
        if not self.claim or self.claim["id"] != claim_id: return None
        return {"claimant_id":self.claim["claimant_id"],"reporter_id":self.item["reporter_id"],"item_id":self.item["id"],"bukti_path":None}

    def validate_ticket(self, ticket_code, actor_id):
        if not self.claim or self.claim["ticket_code"] != ticket_code: raise HTTPException(404, "missing")
        if self.claim["pickup_officer_id"] != actor_id: raise HTTPException(403, "assigned officer only")
        if self.claim["status"] != "Siap Diambil" or ticket_code in self.used_codes: raise HTTPException(409, "inactive")
        self.claim["ticket_validated_by"] = actor_id
        self.claim["ticket_validated_at"] = datetime.now(timezone.utc)
        return self.claim | {"kategori":self.item["kategori"],"kondisi_barang":self.item["kondisi_barang"],"storage_location":self.item["storage_location"]}

    def handover(self, ticket_code, actor_id, identity_verified):
        if not self.claim or self.claim["ticket_code"] != ticket_code: raise HTTPException(404,"missing")
        if self.claim["pickup_officer_id"] != actor_id: raise HTTPException(403,"assigned officer only")
        if self.claim["status"] != "Siap Diambil" or ticket_code in self.used_codes: raise HTTPException(409,"inactive")
        if not identity_verified: raise HTTPException(400,"identity required")
        if self.claim.get("ticket_validated_by") != actor_id or not self.claim.get("ticket_validated_at"): raise HTTPException(409,"validation required")
        self.used_codes.add(ticket_code); self.claim.update(status="Diambil",handed_over_at=datetime.now(timezone.utc),handover_by=actor_id)
        self.item["status"]="Diambil"
        return self.claim,self.claim["claimant_id"],self.item["reporter_id"]


class ClaimWorkflowRouteTests(unittest.IsolatedAsyncioTestCase):
    async def asyncSetUp(self):
        self.repo=MemoryWorkflow()
        self.identities={self.repo.mhs_reporter:{"id":str(self.repo.mhs_reporter),"nama":"Pelapor Demo","nim_nip":"MHS-1","role":"MHS","status":"ACTIVE"},
            self.repo.mhs_claimant:{"id":str(self.repo.mhs_claimant),"nama":"Pemilik Demo","nim_nip":"MHS-2","role":"MHS","status":"ACTIVE"},
            self.repo.dsn_reporter:{"id":str(self.repo.dsn_reporter),"nama":"Dosen Pelapor","nim_nip":"DSN-1","role":"DSN","status":"ACTIVE"},
            self.repo.dsn_claimant:{"id":str(self.repo.dsn_claimant),"nama":"Dosen Pemilik","nim_nip":"DSN-2","role":"DSN","status":"ACTIVE"},
            self.repo.admin:{"id":str(self.repo.admin),"nama":"Admin Demo","role":"ADM","status":"ACTIVE"},
            self.repo.ptg:{"id":str(self.repo.ptg),"nama":"Petugas Demo","nim_nip":"PTG-1","role":"PTG","status":"ACTIVE"}}
        patches=[patch.object(routes,"item_repository",self.repo),patch.object(routes,"user_identity",lambda user_id:self.identities[user_id]),
            patch.object(routes,"validate_pickup_officer",lambda user_id:self.identities[user_id]),patch.object(routes,"notify"),
            patch.object(routes,"active_administrators",lambda:[{"id":str(self.repo.admin)}]),patch.object(routes,"active_lost_found_staff",lambda:[{"id":str(self.repo.ptg)}]),
            patch.object(routes,"save_image",AsyncMock(return_value=("items/demo.png","image/png",16)))]
        self.patches=[p.start() for p in patches]
        self.addAsyncCleanup(self._stop_patches,patches)

    async def _stop_patches(self, patches):
        for item in reversed(patches): item.stop()

    async def test_dsn_can_report_and_claim_personally_without_staff_access(self):
        report = await routes.create_item("HILANG", "Aksesori", "Kartu", "Kartu identitas", "Ruang Dosen", date(2026,12,15),
            None, None, None, None, None, None, user=(self.repo.dsn_reporter,"DSN"))
        self.assertEqual(report["reporter_id"], self.repo.dsn_reporter)
        self.assertEqual(routes.my_items(user=(self.repo.dsn_reporter,"DSN"))[0]["id"], report["id"])
        self.assertEqual(routes.my_items(user=(self.repo.dsn_claimant,"DSN")), [])

        self.repo.create(self.repo.mhs_reporter,"TEMUAN","Elektronik","Flashdisk","USB hitam","Gedung A",date(2026,12,15),"items/demo.png",
            {"custody_mode":"AT_LOCATION","kondisi_barang":"Baik","waktu_penemuan":datetime.now(timezone.utc)})
        routes.confirm_custody(self.repo.item["id"],CustodyConfirmation(storage_location="Kantor Sarpras"),user=(self.repo.ptg,"PTG"))
        claim = await routes.create_claim(self.repo.item["id"],"Bukti kepemilikan",None,user=(self.repo.dsn_claimant,"DSN"))
        self.assertEqual(claim["claimant_id"],self.repo.dsn_claimant)
        self.assertEqual(routes.my_claims(user=(self.repo.dsn_claimant,"DSN"))[0]["id"],claim["id"])
        self.assertEqual(routes.my_claims(user=(self.repo.dsn_reporter,"DSN")),[])
        reply = routes.post_claim_message(claim["id"],ClaimMessageCreate(message="Saya dapat menjelaskan cirinya."),user=(self.repo.dsn_claimant,"DSN"))
        self.assertEqual(reply["author_role"],"MHS")  # persisted participant kind satisfies the existing DB constraint
        with self.assertRaises(HTTPException) as queue_error:
            routes.claims_queue(user=(self.repo.dsn_claimant,"DSN"))
        self.assertEqual(queue_error.exception.status_code,403)
        with self.assertRaises(HTTPException) as custody_error:
            routes.confirm_custody(self.repo.item["id"],CustodyConfirmation(storage_location="Loket"),user=(self.repo.dsn_claimant,"DSN"))
        self.assertEqual(custody_error.exception.status_code,403)
        with self.assertRaises(HTTPException) as task_error:
            routes.ptg_tasks(user=(self.repo.dsn_claimant,"DSN"))
        self.assertEqual(task_error.exception.status_code,403)
        with self.assertRaises(HTTPException) as decision_error:
            routes.decide_claim(claim["id"],ClaimDecision(decision="REJECTED",catatan="Tidak sesuai"),user=(self.repo.dsn_claimant,"DSN"))
        self.assertEqual(decision_error.exception.status_code,403)
        with self.assertRaises(HTTPException) as message_privacy_error:
            routes.get_claim_messages(claim["id"],user=(self.repo.dsn_reporter,"DSN"))
        self.assertEqual(message_privacy_error.exception.status_code,403)

    async def test_mhs_ptg_admin_complete_custody_claim_conversation_ticket_and_one_time_handover(self):
        from starlette.datastructures import Headers
        from fastapi import UploadFile
        report=await routes.create_item("TEMUAN","Elektronik","Flashdisk Kingston","USB 64GB hitam","Gedung A",date(2026,12,15),
            UploadFile(filename="found.png",file=__import__('io').BytesIO(b"x"),headers=Headers({"content-type":"image/png"})),
            "Kondisi baik","2026-12-15T10:00:00+07:00","REPORTED_HANDED_TO_STAFF","Petugas yang dilaporkan","Pos satpam",user=(self.repo.mhs_reporter,"MHS"))
        self.assertEqual(report["status"],"Menunggu Pengambilan")
        self.assertEqual(report["custody_mode"],"REPORTED_HANDED_TO_STAFF")
        self.assertEqual(report["reported_staff_name"],"Petugas yang dilaporkan")
        self.assertEqual(report["reported_storage_location"],"Pos satpam")
        self.assertEqual(self.repo.item["storage_location"],None)
        with self.assertRaises(HTTPException) as owner_error:
            await routes.create_claim(self.repo.item["id"],"Saya pemilik",None,user=(self.repo.mhs_reporter,"MHS"))
        self.assertEqual(owner_error.exception.status_code,409)

        tasks=routes.ptg_tasks(user=(self.repo.ptg,"PTG"))
        self.assertEqual(len(tasks["custody"]),1)
        deposited=routes.confirm_custody(self.repo.item["id"],CustodyConfirmation(storage_location="Kantor Sarpras"),user=(self.repo.ptg,"PTG"))
        self.assertEqual(deposited["status"],"Dititipkan")
        self.assertEqual(deposited["storage_location"],"Kantor Sarpras")
        with self.assertRaises(HTTPException): routes.confirm_custody(self.repo.item["id"],CustodyConfirmation(storage_location="Kantor Sarpras"),user=(self.repo.other_ptg,"PTG"))

        claim=await routes.create_claim(self.repo.item["id"],"Bukti ciri unik",None,user=(self.repo.mhs_claimant,"MHS"))
        claim_id=claim["id"]
        self.assertEqual(claim["status"],"Diajukan")
        # Older claim rows can lack an identity number snapshot; resolve it from Auth.
        self.repo.claim["claimant_nim_nip"]=None
        mine=routes.my_claims(user=(self.repo.mhs_claimant,"MHS"))
        self.assertEqual(len(mine),1)
        self.assertEqual(mine[0]["claimant_nama"],"Pemilik Demo")
        self.assertEqual(mine[0]["claimant_nim_nip"],"MHS-2")
        mhs_status,mhs_body=await asgi_get("/claims/mine",self.repo.mhs_claimant,"MHS")
        self.assertEqual(mhs_status,200)
        self.assertEqual(mhs_body[0]["claimant_nama"],"Pemilik Demo")
        self.assertEqual(mhs_body[0]["claimant_nim_nip"],"MHS-2")
        self.assertEqual(routes.my_claims(user=(self.repo.mhs_reporter,"MHS")),[])
        queue=routes.claims_queue(user=(self.repo.admin,"ADM"))
        self.assertEqual(len(queue),1)
        self.assertEqual(queue[0]["claimant_nama"],"Pemilik Demo")
        self.assertEqual(queue[0]["claimant_nim_nip"],"MHS-2")
        adm_status,adm_body=await asgi_get("/claims",self.repo.admin,"ADM")
        self.assertEqual(adm_status,200)
        self.assertEqual(adm_body[0]["claimant_nama"],"Pemilik Demo")
        self.assertEqual(adm_body[0]["claimant_nim_nip"],"MHS-2")
        self.repo.claim["claimant_nim_nip"]="MHS-2"
        with patch.object(routes,"user_identity",side_effect=HTTPException(404,"identity unavailable")):
            safe_queue=routes.claims_queue(user=(self.repo.admin,"ADM"))
        self.assertEqual(safe_queue[0]["claimant_nama"],"Pemilik Demo")
        self.assertEqual(safe_queue[0]["claimant_nim_nip"],"MHS-2")
        with self.assertRaises(HTTPException) as role_error:
            routes.claims_queue(user=(self.repo.ptg,"PTG"))
        self.assertEqual(role_error.exception.status_code,403)

        request_info=routes.decide_claim(claim_id,ClaimDecision(decision="NEED_INFO",catatan="Sebutkan goresan pada sisi kanan."),user=(self.repo.admin,"ADM"))
        self.assertEqual(request_info["status"],"Perlu Informasi")
        self.assertEqual(routes.get_claim_messages(claim_id,user=(self.repo.mhs_claimant,"MHS"))[0]["message"],"Sebutkan goresan pada sisi kanan.")
        with self.assertRaises(HTTPException): routes.get_claim_messages(claim_id,user=(self.repo.mhs_reporter,"MHS"))
        reply=routes.post_claim_message(claim_id,ClaimMessageCreate(message="Ada goresan kecil di sisi kanan."),user=(self.repo.mhs_claimant,"MHS"))
        self.assertEqual(reply["author_role"],"MHS")
        self.assertEqual(self.repo.claim["status"],"Diajukan")

        approved=routes.decide_claim(claim_id,ClaimDecision(decision="VERIFIED",pickup_location="Pos Satpam Utama",pickup_officer_id=self.repo.ptg),user=(self.repo.admin,"ADM"))
        self.assertEqual(approved["status"],"Siap Diambil")
        ticket=routes.my_claims(user=(self.repo.mhs_claimant,"MHS"))[0]["ticket_code"]
        self.assertTrue(ticket)
        with self.assertRaises(HTTPException) as skip_validation:
            routes.record_handover(HandoverConfirmation(ticket_code=ticket,identity_verified=True),user=(self.repo.ptg,"PTG"))
        self.assertEqual(skip_validation.exception.status_code,409)
        with self.assertRaises(HTTPException) as wrong_ticket:
            routes.validate_pickup_ticket(TicketValidation(ticket_code="wrong-ticket-code"),user=(self.repo.ptg,"PTG"))
        self.assertEqual(wrong_ticket.exception.status_code,404)
        with self.assertRaises(HTTPException) as wrong_handover:
            routes.record_handover(HandoverConfirmation(ticket_code="wrong-ticket-code",identity_verified=True),user=(self.repo.ptg,"PTG"))
        self.assertEqual(wrong_handover.exception.status_code,404)
        with self.assertRaises(HTTPException) as unassigned:
            routes.validate_pickup_ticket(TicketValidation(ticket_code=ticket),user=(self.repo.other_ptg,"PTG"))
        self.assertEqual(unassigned.exception.status_code,403)
        validated=routes.validate_pickup_ticket(TicketValidation(ticket_code=ticket),user=(self.repo.ptg,"PTG"))
        self.assertEqual(validated["claimant_nim_nip"],"MHS-2")
        handover=routes.record_handover(HandoverConfirmation(ticket_code=ticket,identity_verified=True),user=(self.repo.ptg,"PTG"))
        self.assertEqual(handover["status"],"Diambil")
        self.assertEqual(self.repo.item["status"],"Diambil")
        with self.assertRaises(HTTPException) as replay:
            routes.validate_pickup_ticket(TicketValidation(ticket_code=ticket),user=(self.repo.ptg,"PTG"))
        self.assertEqual(replay.exception.status_code,409)
        with self.assertRaises(HTTPException) as replay_handover:
            routes.record_handover(HandoverConfirmation(ticket_code=ticket,identity_verified=True),user=(self.repo.ptg,"PTG"))
        self.assertEqual(replay_handover.exception.status_code,409)

    async def test_adm_rejection_requires_reason_and_leaves_item_available_for_a_new_claim(self):
        self.repo.create(self.repo.mhs_reporter,"TEMUAN","Aksesoris","Payung","Biru","Lobby",date(2026,12,15),"items/demo.png",
            {"custody_mode":"AT_LOCATION","kondisi_barang":"Baik","waktu_penemuan":datetime.now(timezone.utc)})
        routes.confirm_custody(self.repo.item["id"],CustodyConfirmation(storage_location="Kantor Sarpras"),user=(self.repo.ptg,"PTG"))
        with self.assertRaises(ValueError): ClaimDecision(decision="REJECTED")
        claim=await routes.create_claim(self.repo.item["id"],"Tidak cocok",None,user=(self.repo.mhs_claimant,"MHS"))
        routes.decide_claim(claim["id"],ClaimDecision(decision="REJECTED",catatan="Bukti tidak cocok dengan ciri yang disimpan."),user=(self.repo.admin,"ADM"))
        self.assertEqual(self.repo.claim["status"],"Ditolak")
        self.assertEqual(self.repo.item["status"],"Dititipkan")
        self.assertEqual(self.repo.claim["rejection_reason"],"Bukti tidak cocok dengan ciri yang disimpan.")

    async def test_ptg_can_confirm_official_custody_for_each_reported_found_item_mode(self):
        from fastapi import UploadFile
        from starlette.datastructures import Headers

        modes=("AT_LOCATION","REPORTER_SECURED","REPORTED_HANDED_TO_STAFF")
        for index,mode in enumerate(modes):
            with self.subTest(custody_mode=mode):
                self.repo.item=None
                upload=UploadFile(filename="found.png",file=__import__('io').BytesIO(b"x"),headers=Headers({"content-type":"image/png"}))
                reported_staff="Petugas yang dilaporkan" if mode=="REPORTED_HANDED_TO_STAFF" else None
                reported_location="Pos satpam" if mode=="REPORTED_HANDED_TO_STAFF" else None
                report=await routes.create_item("TEMUAN","Elektronik",f"Barang mode {index}","Deskripsi","Gedung A",date(2026,12,16),upload,
                    "Kondisi baik","2026-12-16T10:00:00+07:00",mode,reported_staff,reported_location,user=(self.repo.mhs_reporter,"MHS"))
                self.assertEqual(report["custody_mode"],mode)
                expected_status="Diamankan Pelapor" if mode=="REPORTER_SECURED" else "Menunggu Pengambilan"
                self.assertEqual(report["status"],expected_status)
                tasks=routes.ptg_tasks(user=(self.repo.ptg,"PTG"))
                self.assertEqual(tasks["custody"][0]["custody_mode"],mode)
                received=routes.confirm_custody(report["id"],CustodyConfirmation(storage_location="Kantor Sarpras"),user=(self.repo.ptg,"PTG"))
                self.assertEqual(received["status"],"Dititipkan")
                self.assertEqual(received["storage_location"],"Kantor Sarpras")


if __name__ == "__main__":
    unittest.main()
