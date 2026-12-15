import unittest
from contextlib import contextmanager
from unittest.mock import patch
from uuid import uuid4

from fastapi import HTTPException

from app.repositories import ItemRepository
from app.schemas import ClaimCreate


class FakeResult:
    def __init__(self, row):
        self.row = row

    def fetchone(self):
        return self.row


class FakeConnection:
    def __init__(self, item, active_claim=False):
        self.item = item
        self.active_claim = active_claim
        self.statements = []

    @contextmanager
    def transaction(self):
        yield

    def execute(self, query, params=()):
        normalized = " ".join(query.split())
        self.statements.append((normalized, params))
        if normalized.startswith("SELECT reporter_id,"):
            return FakeResult(self.item)
        if normalized.startswith("SELECT 1 FROM lost_found_schema.claims"):
            return FakeResult({"exists": 1} if self.active_claim else None)
        if normalized.startswith("INSERT INTO lost_found_schema.claims"):
            return FakeResult({
                "id": uuid4(), "item_id": params[0], "claimant_id": params[1],
                "claimant_name_snapshot": params[2], "claimant_nim_nip_snapshot": params[3],
                "deskripsi_bukti": params[4], "bukti_path": params[5], "status": "Diajukan",
                "verified_by": None, "verified_at": None, "handed_over_at": None, "claim_no": params[6],
            })
        return FakeResult(None)


class ClaimWorkflowTests(unittest.TestCase):
    def setUp(self):
        self.item_id = uuid4()
        self.reporter_id = uuid4()
        self.claimant_id = uuid4()

    def run_create(self, item_type="TEMUAN", status="Dititipkan", reporter_id=None, active_claim=False, item_name="Barang uji"):
        connection = FakeConnection({
            "reporter_id": reporter_id or self.reporter_id,
            "type": item_type,
            "status": status,
            "nama_barang": item_name,
        }, active_claim=active_claim)

        @contextmanager
        def connected():
            yield connection

        with patch("app.repositories.pool.connection", connected):
            result = ItemRepository().create_claim(
                self.item_id, self.claimant_id, "Mahasiswa Penguji", "DEMO-MHS-002",
                ClaimCreate(deskripsi_bukti="Saya dapat menjelaskan ciri khusus barang ini"), None,
            )
        return result, connection

    def test_other_student_can_claim_officially_deposited_found_item(self):
        (claim, reporter_id), connection = self.run_create()
        self.assertEqual(claim["status"], "Diajukan")
        self.assertEqual(claim["claimant_name_snapshot"], "Mahasiswa Penguji")
        self.assertEqual(reporter_id, self.reporter_id)
        history = next(params for query, params in connection.statements if query.startswith("INSERT INTO lost_found_schema.item_history"))
        self.assertEqual(history[0:2], (self.item_id, self.claimant_id))

    def test_found_items_are_not_restricted_to_a_specific_name(self):
        for name in ("Flashdisk Kingston", "Payung Lipat", "Buku Catatan"):
            with self.subTest(item_name=name):
                (claim, _reporter_id), _connection = self.run_create(item_name=name)
                self.assertEqual(claim["status"], "Diajukan")

    def test_reporter_cannot_claim_own_found_item(self):
        with self.assertRaises(HTTPException) as raised:
            self.run_create(reporter_id=self.claimant_id)
        self.assertEqual(raised.exception.status_code, 409)

    def test_lost_item_cannot_be_claimed(self):
        with self.assertRaises(HTTPException) as raised:
            self.run_create(item_type="HILANG")
        self.assertEqual(raised.exception.status_code, 409)

    def test_found_item_cannot_be_claimed_before_ptg_confirms_custody(self):
        for status in ("Menunggu Pengambilan", "Diamankan Pelapor"):
            with self.subTest(status=status), self.assertRaises(HTTPException) as raised:
                self.run_create(status=status)
            self.assertEqual(raised.exception.status_code, 409)

    def test_item_cannot_have_a_second_active_claim(self):
        with self.assertRaises(HTTPException) as raised:
            self.run_create(active_claim=True)
        self.assertEqual(raised.exception.status_code, 409)


if __name__ == "__main__":
    unittest.main()
