import unittest
from contextlib import nullcontext
from datetime import date, datetime, timezone
from unittest.mock import patch
from uuid import UUID

from fastapi import HTTPException

from app import integrations, repositories, routes
from app.schemas import AssignmentUpdate, StatusUpdate, TicketCreate

MHS_ID = UUID("11111111-1111-4111-8111-111111111111")
ADM_ID = UUID("22222222-2222-4222-8222-222222222222")
PTG_ID = UUID("33333333-3333-4333-8333-333333333333")
UNIT_ID = UUID("aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa")
OTHER_UNIT_ID = UUID("bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb")
OFFICER_ID = UUID("cccccccc-cccc-4ccc-8ccc-cccccccccccc")
TICKET_ID = UUID("dddddddd-dddd-4ddd-8ddd-dddddddddddd")


class Cursor:
    def __init__(self, row=None, rows=None):
        self.row = row
        self.rows = rows or []
        self.rowcount = 1 if row else 0

    def fetchone(self):
        return self.row

    def fetchall(self):
        return self.rows


class AssignmentConnection:
    def __init__(self, assigned_unit_id=UNIT_ID, status="Ditugaskan"):
        self.ticket = {
            "id": TICKET_ID, "ticket_no": "ITN-TEST-0001", "judul": "Wi-Fi", "gedung": "Demo",
            "ruangan": None, "prioritas": "Normal", "status": status,
            "assigned_unit_id": assigned_unit_id, "assigned_officer_id": OFFICER_ID,
            "reporter_id": MHS_ID, "resolved_at": None,
        }
        self.history_rows = []
        self.queries = []

    def __enter__(self):
        return self

    def __exit__(self, *_args):
        return False

    def transaction(self):
        return nullcontext()

    def execute(self, sql, params=()):
        self.queries.append((" ".join(sql.split()), params))
        normalized = " ".join(sql.split())
        if normalized.startswith("SELECT status,assigned_unit_id,assigned_officer_id,reporter_id"):
            return Cursor({key: self.ticket[key] for key in ("status", "assigned_unit_id", "assigned_officer_id", "reporter_id")})
        if normalized.startswith("UPDATE complaint_schema.tickets SET status="):
            self.ticket["status"] = params[0]
            return Cursor({"id": TICKET_ID, "status": params[0], "resolved_at": None})
        if normalized.startswith("INSERT INTO complaint_schema.ticket_history"):
            self.history_rows.append(params)
            return Cursor({"id": len(self.history_rows)})
        if normalized.startswith("SELECT id,ticket_no,judul,gedung,ruangan,prioritas,status,assigned_unit_id"):
            selected_unit = params[0]
            selected_officer = params[1]
            return Cursor(rows=[dict(self.ticket)] if selected_unit == self.ticket["assigned_unit_id"] and selected_officer == self.ticket["assigned_officer_id"] else [])
        return Cursor()


class CreateConnection:
    def __init__(self):
        self.insert_params = None
        self.insert_sql = None
        self.history_rows = []
        self.history_sql = None

    def __enter__(self):
        return self

    def __exit__(self, *_args):
        return False

    def transaction(self):
        return nullcontext()

    def execute(self, sql, params=()):
        normalized = " ".join(sql.split())
        if normalized.startswith("INSERT INTO complaint_schema.ticket_counters"):
            return Cursor({"last_seq": 1})
        if normalized.startswith("INSERT INTO complaint_schema.tickets"):
            self.insert_params = params
            self.insert_sql = normalized
            return Cursor({
                "id": TICKET_ID, "ticket_no": "ITN-261215-0001", "tracking_code": "tracking",
                "status": "Diterima", "assigned_unit_id": params[-1], "created_at": datetime.now(timezone.utc),
            })
        if normalized.startswith("INSERT INTO complaint_schema.ticket_history"):
            self.history_sql = normalized
            self.history_rows.append(params)
            return Cursor()
        raise AssertionError(f"Unexpected SQL in create regression test: {normalized}")


class WorkflowConnection:
    def __init__(self):
        self.ticket = None
        self.history_rows = []

    def __enter__(self):
        return self

    def __exit__(self, *_args):
        return False

    def transaction(self):
        return nullcontext()

    def execute(self, sql, params=()):
        normalized = " ".join(sql.split())
        if normalized.startswith("SELECT id,nama,prioritas_default,unit_default_id FROM complaint_schema.categories"):
            return Cursor({"id": 9, "nama": "DEMO - Jaringan", "prioritas_default": "Normal", "unit_default_id": UNIT_ID})
        if normalized.startswith("INSERT INTO complaint_schema.ticket_counters"):
            return Cursor({"last_seq": 1})
        if normalized.startswith("INSERT INTO complaint_schema.tickets"):
            self.ticket = {
                "id": TICKET_ID, "ticket_no": params[0], "tracking_code": params[1], "reporter_id": params[2],
                "category_id": params[3], "gedung": params[4], "ruangan": params[5], "judul": params[6],
                "deskripsi": params[7], "prioritas": params[8], "assigned_unit_id": params[9],
                "assigned_officer_id": None, "status": "Diterima", "created_at": datetime.now(timezone.utc),
                "resolved_at": None,
            }
            return Cursor({key: self.ticket[key] for key in ("id", "ticket_no", "tracking_code", "status", "assigned_unit_id", "created_at")})
        if normalized.startswith("SELECT status,assigned_unit_id,assigned_officer_id,reporter_id"):
            if not self.ticket:
                return Cursor()
            return Cursor({key: self.ticket[key] for key in ("status", "assigned_unit_id", "assigned_officer_id", "reporter_id")})
        if normalized.startswith("UPDATE complaint_schema.tickets SET assigned_officer_id="):
            self.ticket["assigned_officer_id"] = params[0]
            self.ticket["status"] = "Ditugaskan"
            return Cursor({key: self.ticket[key] for key in ("id", "status", "assigned_unit_id", "assigned_officer_id")})
        if normalized.startswith("UPDATE complaint_schema.tickets SET status="):
            self.ticket["status"] = params[0]
            return Cursor({key: self.ticket[key] for key in ("id", "status", "resolved_at")})
        if normalized.startswith("INSERT INTO complaint_schema.ticket_history"):
            if "VALUES(%s,NULL,'Diterima',%s)" in normalized:
                self.history_rows.append({"id": len(self.history_rows) + 1, "status_lama": None, "status_baru": "Diterima", "actor_id": params[1], "catatan": None, "created_at": datetime.now(timezone.utc)})
            elif "VALUES(%s,'Diverifikasi','Ditugaskan',%s,%s)" in normalized:
                self.history_rows.append({"id": len(self.history_rows) + 1, "status_lama": "Diverifikasi", "status_baru": "Ditugaskan", "actor_id": params[1], "catatan": params[2], "created_at": datetime.now(timezone.utc)})
            else:
                self.history_rows.append({"id": len(self.history_rows) + 1, "status_lama": params[1], "status_baru": params[2], "actor_id": params[3], "catatan": params[4], "created_at": datetime.now(timezone.utc)})
            return Cursor()
        if normalized.startswith("SELECT id,ticket_no,tracking_code,reporter_id,category_id"):
            return Cursor(dict(self.ticket) if self.ticket and params[0] == self.ticket["id"] else None)
        if normalized.startswith("SELECT id,ticket_no,judul,gedung,ruangan,prioritas,status,assigned_unit_id"):
            if not self.ticket or params[0] != self.ticket["assigned_unit_id"]:
                return Cursor(rows=[])
            row = {key: self.ticket[key] for key in ("id", "ticket_no", "judul", "gedung", "ruangan", "prioritas", "status", "assigned_unit_id", "assigned_officer_id", "created_at")}
            return Cursor(rows=[row])
        if normalized.startswith("SELECT id,status_lama,status_baru,actor_id,catatan,created_at"):
            return Cursor(rows=list(self.history_rows))
        raise AssertionError(f"Unexpected SQL in workflow regression test: {normalized}")


class AssignmentFlowTests(unittest.TestCase):
    def test_dsn_can_create_and_read_only_own_complaints_without_staff_actions(self):
        connection = WorkflowConnection()
        dsn_id = UUID("eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee")
        other_dsn_id = UUID("ffffffff-ffff-4fff-8fff-ffffffffffff")
        with (
            patch.object(repositories.pool, "connection", return_value=connection),
            patch.object(routes, "validate_unit"),
            patch.object(routes, "create_notification"),
        ):
            created = routes.create_ticket(
                TicketCreate(category_id=9, gedung="Demo", judul="Lampu", deskripsi="Lampu mati", prioritas="Normal"),
                (dsn_id, "DSN", None),
            )
            self.assertEqual(connection.ticket["reporter_id"], dsn_id)
            self.assertEqual(routes.ticket_detail(created["id"], (dsn_id, "DSN", None))["id"], created["id"])
            with self.assertRaises(HTTPException) as private_error:
                routes.ticket_detail(created["id"], (other_dsn_id, "DSN", None))
            self.assertEqual(private_error.exception.status_code, 403)
            with self.assertRaises(HTTPException) as queue_error:
                routes.queue(status=None, limit=25, offset=0, user=(dsn_id, "DSN", None))
            self.assertEqual(queue_error.exception.status_code, 403)
            with self.assertRaises(HTTPException) as status_error:
                routes.update_ticket_status(created["id"], StatusUpdate(status="Diproses"), (dsn_id, "DSN", None))
            self.assertEqual(status_error.exception.status_code, 403)
            with self.assertRaises(HTTPException) as assignment_error:
                routes.assign_ticket(created["id"], AssignmentUpdate(assigned_unit_id=UNIT_ID, assigned_officer_id=OFFICER_ID), (dsn_id, "DSN", None))
            self.assertEqual(assignment_error.exception.status_code, 403)

    def test_category_to_unit_queue_assignment_status_and_history(self):
        connection = WorkflowConnection()
        with (
            patch.object(repositories.pool, "connection", return_value=connection),
            patch.object(routes, "validate_unit"),
            patch.object(routes, "validate_officer"),
            patch.object(routes, "assignment_names", return_value=("DEMO - Unit Layanan", "Demo Petugas")),
            patch.object(routes, "create_notification"),
        ):
            created = routes.create_ticket(
                TicketCreate(category_id=9, gedung="Demo", judul="Wi-Fi", deskripsi="Tidak tersambung", prioritas="Normal"),
                (MHS_ID, "MHS", None),
            )
            self.assertEqual(created["assigned_unit_id"], UNIT_ID)
            self.assertEqual(connection.ticket["status"], "Diterima")

            routes.update_ticket_status(TICKET_ID, StatusUpdate(status="Diverifikasi"), (ADM_ID, "ADM", None))
            routes.assign_ticket(TICKET_ID, AssignmentUpdate(assigned_unit_id=UNIT_ID, assigned_officer_id=OFFICER_ID), (ADM_ID, "ADM", None))

            unit_queue = routes.queue(status=None, limit=25, offset=0, user=(OFFICER_ID, "PTG", UNIT_ID))
            other_unit_queue = routes.queue(status=None, limit=25, offset=0, user=(OFFICER_ID, "PTG", OTHER_UNIT_ID))
            self.assertEqual(len(unit_queue), 1)
            self.assertEqual(other_unit_queue, [])

            detail = routes.ticket_detail(TICKET_ID, (OFFICER_ID, "PTG", UNIT_ID))
            self.assertEqual(detail["assigned_unit_nama"], "DEMO - Unit Layanan")
            self.assertEqual(detail["assigned_officer_nama"], "Demo Petugas")
            routes.update_ticket_status(TICKET_ID, StatusUpdate(status="Diproses", catatan="Mulai penanganan"), (OFFICER_ID, "PTG", UNIT_ID))
            self.assertEqual(connection.ticket["status"], "Diproses")

            history = routes.ticket_history(TICKET_ID, (OFFICER_ID, "PTG", UNIT_ID))
        self.assertEqual([entry["status_baru"] for entry in history], ["Diterima", "Diverifikasi", "Ditugaskan", "Diproses"])
        self.assertIn("Demo Petugas", history[2]["catatan"])
        self.assertIn("DEMO - Unit Layanan", history[2]["catatan"])
        self.assertNotIn(str(OFFICER_ID), history[2]["catatan"])

    def test_ptg_from_another_unit_cannot_read_detail(self):
        connection = WorkflowConnection()
        connection.ticket = {
            "id": TICKET_ID, "ticket_no": "ITN-TEST-0001", "tracking_code": "tracking", "reporter_id": MHS_ID,
            "category_id": 9, "gedung": "Demo", "ruangan": None, "judul": "Wi-Fi", "deskripsi": "Issue",
            "prioritas": "Normal", "assigned_unit_id": UNIT_ID, "assigned_officer_id": OFFICER_ID,
            "status": "Ditugaskan", "created_at": datetime.now(timezone.utc), "resolved_at": None,
        }
        with patch.object(repositories.pool, "connection", return_value=connection):
            with self.assertRaises(HTTPException) as raised:
                routes.ticket_detail(TICKET_ID, (PTG_ID, "PTG", OTHER_UNIT_ID))
        self.assertEqual(raised.exception.status_code, 403)

    def test_ptg_in_same_unit_but_not_assigned_cannot_read_detail(self):
        connection = WorkflowConnection()
        connection.ticket = {
            "id": TICKET_ID, "ticket_no": "ITN-TEST-0001", "tracking_code": "tracking", "reporter_id": MHS_ID,
            "category_id": 9, "gedung": "Demo", "ruangan": None, "judul": "Wi-Fi", "deskripsi": "Issue",
            "prioritas": "Normal", "assigned_unit_id": UNIT_ID, "assigned_officer_id": OFFICER_ID,
            "status": "Ditugaskan", "created_at": datetime.now(timezone.utc), "resolved_at": None,
        }
        with patch.object(repositories.pool, "connection", return_value=connection):
            with self.assertRaises(HTTPException) as raised:
                routes.ticket_detail(TICKET_ID, (PTG_ID, "PTG", UNIT_ID))
        self.assertEqual(raised.exception.status_code, 403)

    def test_assignment_history_uses_names_for_adm_and_hides_internal_ids_from_mhs(self):
        connection = WorkflowConnection()
        connection.ticket = {
            "id": TICKET_ID, "ticket_no": "ITN-TEST-0001", "tracking_code": "tracking", "reporter_id": MHS_ID,
            "category_id": 9, "gedung": "Demo", "ruangan": None, "judul": "Wi-Fi", "deskripsi": "Issue",
            "prioritas": "Normal", "assigned_unit_id": UNIT_ID, "assigned_officer_id": OFFICER_ID,
            "status": "Ditugaskan", "created_at": datetime.now(timezone.utc), "resolved_at": None,
        }
        connection.history_rows = [{
            "id": 3, "status_lama": "Diverifikasi", "status_baru": "Ditugaskan", "actor_id": ADM_ID,
            "catatan": f"Petugas {OFFICER_ID} ditugaskan ke unit {UNIT_ID}", "created_at": datetime.now(timezone.utc),
        }]
        with (
            patch.object(repositories.pool, "connection", return_value=connection),
            patch.object(routes, "assignment_names", side_effect=[("Unit Teknik", "Budi Petugas"), (None, None)]),
        ):
            admin_history = routes.ticket_history(TICKET_ID, (ADM_ID, "ADM", None))
            unresolved_history = routes.ticket_history(TICKET_ID, (ADM_ID, "ADM", None))
            reporter_history = routes.ticket_history(TICKET_ID, (MHS_ID, "MHS", None))
        self.assertIn("Budi Petugas", admin_history[0]["catatan"])
        self.assertIn("Unit Teknik", admin_history[0]["catatan"])
        self.assertNotIn("actor_id", admin_history[0])
        self.assertNotIn(str(OFFICER_ID), admin_history[0]["catatan"])
        self.assertNotIn(str(UNIT_ID), admin_history[0]["catatan"])
        self.assertEqual(unresolved_history[0]["catatan"], "Petugas: Petugas terkait · Unit: Unit terkait")
        self.assertNotIn(str(OFFICER_ID), unresolved_history[0]["catatan"])
        self.assertNotIn(str(UNIT_ID), unresolved_history[0]["catatan"])
        self.assertEqual(reporter_history[0]["catatan"], "Tiket diteruskan ke unit penanganan.")
        self.assertNotIn("actor_id", reporter_history[0])

    def test_repository_persists_category_default_in_assigned_unit_column(self):
        connection = CreateConnection()
        body = TicketCreate(category_id=9, gedung="Demo", judul="Wi-Fi", deskripsi="Tidak tersambung", prioritas="Normal")
        with patch.object(repositories.pool, "connection", return_value=connection):
            ticket = repositories.ticket_repository.create(MHS_ID, body, date(2026, 12, 15), UNIT_ID)
        self.assertEqual(connection.insert_params[-1], UNIT_ID)
        self.assertIn("assigned_unit_id", connection.insert_sql)
        self.assertEqual(ticket["assigned_unit_id"], UNIT_ID)
        self.assertEqual(len(connection.history_rows), 1)
        self.assertIn("NULL,'Diterima'", connection.history_sql)
        self.assertEqual(connection.history_rows[0][1], MHS_ID)

    def test_category_default_is_validated_and_copied_to_new_ticket(self):
        ticket = {"id": TICKET_ID, "ticket_no": "ITN-TEST-0001", "tracking_code": "tracking", "status": "Diterima", "assigned_unit_id": UNIT_ID, "created_at": datetime.now(timezone.utc)}
        with (
            patch.object(routes.ticket_repository, "get_category", return_value={"id": 9, "unit_default_id": UNIT_ID}) as get_category,
            patch.object(routes.ticket_repository, "create", return_value=ticket) as create,
            patch.object(routes, "validate_unit") as validate_unit,
            patch.object(routes, "create_notification"),
        ):
            result = routes.create_ticket(
                TicketCreate(category_id=9, gedung=" Demo ", judul="Wi-Fi", deskripsi="Tidak tersambung", prioritas="Normal"),
                (MHS_ID, "MHS", None),
            )
        get_category.assert_called_once_with(9)
        validate_unit.assert_called_once_with(UNIT_ID)
        self.assertEqual(create.call_args.args[3], UNIT_ID)
        self.assertEqual(result["assigned_unit_id"], UNIT_ID)

    def test_missing_category_fails_before_ticket_creation(self):
        with (
            patch.object(routes.ticket_repository, "get_category", return_value=None),
            patch.object(routes.ticket_repository, "create") as create,
        ):
            with self.assertRaises(HTTPException) as raised:
                routes.create_ticket(
                    TicketCreate(category_id=999, gedung="Demo", judul="Wi-Fi", deskripsi="Tidak tersambung", prioritas="Normal"),
                    (MHS_ID, "MHS", None),
                )
        self.assertEqual(raised.exception.status_code, 404)
        create.assert_not_called()

    def test_assignment_endpoint_validates_unit_and_officer_before_saving(self):
        assigned = {"id": TICKET_ID, "status": "Ditugaskan", "assigned_unit_id": UNIT_ID, "assigned_officer_id": OFFICER_ID, "reporter_id": MHS_ID}
        with (
            patch.object(routes.ticket_repository, "get", return_value={"id": TICKET_ID, "assigned_unit_id": UNIT_ID}),
            patch.object(routes, "validate_unit") as validate_unit,
            patch.object(routes, "validate_officer") as validate_officer,
            patch.object(routes, "assignment_names", return_value=("Unit Teknik", "Budi Petugas")),
            patch.object(routes.ticket_repository, "assign", return_value=assigned) as assign,
            patch.object(routes, "create_notification"),
        ):
            result = routes.assign_ticket(TICKET_ID, AssignmentUpdate(assigned_unit_id=UNIT_ID, assigned_officer_id=OFFICER_ID), (ADM_ID, "ADM", None))
        validate_unit.assert_called_once_with(UNIT_ID)
        validate_officer.assert_called_once_with(OFFICER_ID, UNIT_ID)
        assign.assert_called_once()
        self.assertEqual(result["assigned_unit_id"], UNIT_ID)

    def test_adm_can_list_candidates_from_ticket_target_unit(self):
        with (
            patch.object(routes.ticket_repository, "get", return_value={"id": TICKET_ID, "status": "Diverifikasi", "assigned_unit_id": UNIT_ID}),
            patch.object(routes, "list_assignable_officers", return_value=[{"id": OFFICER_ID, "nama": "Petugas", "nim_nip": "DEMO-PTG-001"}]) as list_officers,
        ):
            candidates = routes.assignable_officers(TICKET_ID, (ADM_ID, "ADM", None))
        list_officers.assert_called_once_with(UNIT_ID)
        self.assertEqual(candidates[0]["id"], OFFICER_ID)

    def test_assignment_rejects_unit_override(self):
        with (
            patch.object(routes.ticket_repository, "get", return_value={"id": TICKET_ID, "assigned_unit_id": UNIT_ID}),
            patch.object(routes.ticket_repository, "assign") as assign,
        ):
            with self.assertRaises(HTTPException) as raised:
                routes.assign_ticket(TICKET_ID, AssignmentUpdate(assigned_unit_id=OTHER_UNIT_ID, assigned_officer_id=OFFICER_ID), (ADM_ID, "ADM", None))
        self.assertEqual(raised.exception.status_code, 409)
        assign.assert_not_called()

    def test_assignment_officer_validation_rejects_other_unit_inactive_and_wrong_role(self):
        invalid_users = [
            {"id": str(OFFICER_ID), "role": "PTG", "status": "ACTIVE", "unit_id": str(OTHER_UNIT_ID)},
            {"id": str(OFFICER_ID), "role": "PTG", "status": "INACTIVE", "unit_id": str(UNIT_ID)},
            {"id": str(OFFICER_ID), "role": "MHS", "status": "ACTIVE", "unit_id": str(UNIT_ID)},
        ]
        for user in invalid_users:
            with self.subTest(user=user), patch.object(integrations, "_request", return_value=user):
                with self.assertRaises(HTTPException) as raised:
                    integrations.validate_officer(OFFICER_ID, UNIT_ID)
                self.assertEqual(raised.exception.status_code, 400)

    def test_assignment_officer_validation_accepts_active_ptg_from_target_unit(self):
        user = {"id": str(OFFICER_ID), "role": "PTG", "status": "ACTIVE", "unit_id": str(UNIT_ID)}
        with patch.object(integrations, "_request", return_value=user):
            integrations.validate_officer(OFFICER_ID, UNIT_ID)

    def test_ptg_queue_is_scoped_to_unit_and_optional_status(self):
        connection = AssignmentConnection()
        with patch.object(repositories.pool, "connection", return_value=connection):
            same_unit_and_officer = repositories.ticket_repository.list_queue("PTG", OFFICER_ID, UNIT_ID, "Ditugaskan", 25, 0)
            other_unit = repositories.ticket_repository.list_queue("PTG", OFFICER_ID, OTHER_UNIT_ID, "Ditugaskan", 25, 0)
            same_unit_other_officer = repositories.ticket_repository.list_queue("PTG", PTG_ID, UNIT_ID, "Ditugaskan", 25, 0)
        self.assertEqual(len(same_unit_and_officer), 1)
        self.assertEqual(other_unit, [])
        self.assertEqual(same_unit_other_officer, [])
        sql, params = connection.queries[0]
        self.assertIn("WHERE assigned_unit_id=%s AND assigned_officer_id=%s AND status=%s", sql)
        self.assertEqual(tuple(params), (UNIT_ID, OFFICER_ID, "Ditugaskan", 25, 0))

    def test_ptg_from_other_unit_cannot_transition_ticket_and_same_unit_history_is_written(self):
        connection = AssignmentConnection(status="Ditugaskan")
        with patch.object(repositories.pool, "connection", return_value=connection):
            with self.assertRaises(HTTPException) as denied:
                repositories.ticket_repository.transition(TICKET_ID, "Diproses", PTG_ID, "PTG", OTHER_UNIT_ID, None)
            self.assertEqual(denied.exception.status_code, 403)
            self.assertEqual(connection.history_rows, [])

            with self.assertRaises(HTTPException) as not_assigned:
                repositories.ticket_repository.transition(TICKET_ID, "Diproses", PTG_ID, "PTG", UNIT_ID, None)
            self.assertEqual(not_assigned.exception.status_code, 403)
            updated = repositories.ticket_repository.transition(TICKET_ID, "Diproses", OFFICER_ID, "PTG", UNIT_ID, "Mulai penanganan")
        self.assertEqual(updated["status"], "Diproses")
        self.assertEqual(connection.history_rows[-1][1:4], ("Ditugaskan", "Diproses", OFFICER_ID))


if __name__ == "__main__":
    unittest.main()
