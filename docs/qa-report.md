# ITENAS ONE Final Verification & QA

Date: 11 December 2026 (Asia/Jakarta)

Assignment-flow follow-up: 15 December 2026 (Asia/Jakarta)

## Summary

This report includes the previous baseline and a 15 December 2026 assignment follow-up. In the latest follow-up, all six application images built, all seven Compose services reported healthy, Gateway readiness passed, and the new Auth internal candidate endpoint returned HTTP 200 with one active PTG for the demo unit. The assignment write itself was not performed against existing demo data; route/repository regression coverage is used for that path. This is prototype QA, not production certification.

## Current verification results

| Area | Status | Evidence |
| --- | --- | --- |
| Docker Compose config | PASS | `docker compose config --quiet` completed successfully. |
| Container health | PASS | `postgres`, `auth-user`, `api-gateway`, `complaint-ticket`, `lost-found`, `directory-notification`, and `web` all reported `running / healthy`. |
| Gateway readiness | PASS | `/health/ready` returned `ok` for Auth, Complaint, Lost & Found, and Directory/Notification dependencies. |
| Database | PASS (current health) | PostgreSQL container healthy and service readiness checks pass. Earlier QA verified runtime schema isolation and foreign-schema access denial. No database or volume reset was performed. |
| API contract parity | PARTIAL | Gateway OpenAPI regenerated to 45 paths and its source test confirms the candidate lookup path is present; complete downstream operation parity was not rerun in this follow-up. |
| Public API smoke | PASS | Gateway GET for complaint categories, Lost & Found items, directory units, and facilities returned 200. |
| Authentication boundary smoke | PASS | Unauthenticated management queue, own Lost & Found items, and notifications returned 401; internal session validation through Gateway returned 404. |
| Auth & Gateway tests | PASS | Auth `npm.cmd test`: 6/6 including internal-key authorization and fail-closed configuration; Gateway `npm.cmd test`: 4/4 including revoked-session and RBAC checks. |
| File upload unit tests | PASS | Complaint and Lost & Found each ran 3 standard-library `unittest` cases successfully inside their containers. Matrix covers valid PNG with a special-character/traversal-like filename, MIME/extension mismatch, exact 5 MiB, 5 MiB + 1 byte, and empty file. |
| Gateway build | PASS | `docker compose up -d --build api-gateway` built the image and returned the recreated Gateway to healthy state. |
| Complaint/Lost & Found builds | PASS | Both images rebuilt and containers returned healthy. |
| Web production build | PASS | `npm.cmd run build` passed after current UI changes; updated web Docker image built and its container returned healthy. |
| Auth internal boundary | PASS | Auth host port mapping removed; Compose config valid. Gateway-to-Auth internal validation without `X-Internal-Key` returned 401; direct host port 3001 is not published. |
| Public smoke and protected routes | PASS | Web, Gateway readiness, Swagger, complaint categories, and directory facilities returned 200; unauthenticated `/complaints/mine` returned 401. |
| Complete local Compose image build | PASS | `docker compose up -d --build` built all six application images and brought all seven containers to healthy, including the existing PostgreSQL container. |
| Current follow-up Compose runtime/build | PASS | `docker compose up -d --build auth-user api-gateway complaint-ticket web` built all six application images and brought the changed services up; all seven services reported healthy. The existing PostgreSQL volume was preserved. |
| Current Compose static configuration | PASS | `docker compose config --quiet` succeeded after adding Auth's Directory URL and healthy-service dependency. |
| Current Auth unit tests | PASS | `npm.cmd test`: 11/11, including active-PTG candidate query filters, internal-key protection, and unit association behavior. |
| Current seed helper syntax | PASS | Node syntax and PowerShell parse checks passed; execution requires a local stack and locally entered credentials. |
| Current endpoint matrix | PASS (artifact) | `docs/qa-endpoint-matrix.md` inventories all 57 OpenAPI operations. PASS/PARTIAL statuses identify prior representative evidence; other routes are explicitly NOT TESTED. This document is not an endpoint test. |
| Browser role flows and responsive layouts | BLOCKED | Chrome exists locally, but this environment rejected launching a browser process under its process policy. No browser-driven test or screenshot is claimed. |
| Complaint assignment regression suite | PASS | 16/16 Complaint service unit tests pass, including candidate lookup, assignment validation, cross-unit/inactive/non-PTG rejection, PTG same-unit-but-not-assigned denial, queue scoping, and history. |
| Current Gateway source build/tests | PASS | `npm.cmd test` built the NestJS Gateway and passed 5/5 tests, including ADM-only candidate lookup guard and OpenAPI path coverage. |
| Current Directory route syntax | PASS | `node --check src/routes/notification.routes.js` passed. |
| Current Python syntax | PASS | `python -m compileall -q app tests` passed for Complaint service source/tests. |
| Current Compose static validation | PASS | `docker compose config --quiet` passed; it does not start containers. |
| Current frontend production build | PASS | `npm.cmd run build` passed after assignment detail UI updates. |
| Current live Auth candidate lookup | PASS | Internal Auth endpoint returned HTTP 200 and one candidate for the existing demo unit. Output was limited to response status/count. |
| Current Docker/database runtime | PASS (health/readiness) | Gateway `/health/ready` reported Auth, Complaint, Lost & Found, and Directory dependencies `ok`; Compose listed PostgreSQL and all services healthy. No ticket data was changed. |

The Gateway image is a production runtime image without `package.json`; running `npm test` inside that container returned `ENOENT`. The correct test command was then run against the checked-out source with `npm.cmd test` and passed. This was a test-command context issue, not a build defect.

## Endpoint verification coverage

The per-operation matrix is maintained in [`qa-endpoint-matrix.md`](qa-endpoint-matrix.md). Its PASS statuses refer to earlier representative live tests; it marks uncalled endpoints NOT TESTED. OpenAPI parity is not treated as proof of runtime behavior.

| Endpoint group | Status | Coverage |
| --- | --- | --- |
| Auth register/login/profile/refresh/logout/session revocation | PASS | Prior live integration verified registration, login, profile, refresh rotation and replay rejection, logout, revoked token rejection, and inactive account rejection. Unit tests also pass in this QA pass. |
| Complaint create/track/history/additional data/status/assignment/statistics | PASS (representative flow) | Prior live integration verified user submission, public tracking, status history, additional data, admin assignment, assigned PTG processing, and statistics. |
| Complaint category create/update/delete | NOT TESTED live | Routes are present in service OpenAPI and Gateway OpenAPI parity is verified; mutating endpoint checks were not repeated. |
| Complaint attachment upload | PARTIAL | Prior invalid image content received 415. Current upload storage unit tests cover accepted/rejected file metadata and byte boundaries. Authenticated endpoint persistence and stored attachment metadata were not repeated in this pass. |
| Lost & Found item report/search/detail/tracking/status/history | PASS (representative flow) | Prior live integration covered report, search/detail, tracking, status/history through the claim and handover lifecycle. |
| Lost & Found claims/decision/handover | PASS (representative flow) | Prior live integration covered claim submission, admin verification, handover, and closure. |
| Lost & Found photo/evidence retrieval and ownership denial | NOT TESTED live | Routes appear in service and Gateway contracts. New UI loads detail and attempts private history/photo only for MHS/ADM; actual ownership and file responses were not exercised in this pass. |
| Directory units/facilities/guides | PASS (representative flow) | Prior live integration covered admin creation and public reads; current public list smoke also passed. |
| Notifications list/read and recipient isolation | PASS (representative flow) | Prior live integration covered recipient listing, mark-read, other-user isolation, and foreign-user read denial. |
| Every route's success and error boundaries | NOT TESTED exhaustively | Contract parity and representative flows are verified; this report does not claim every route was called with valid and invalid payloads. |

## Defects corrected

Auth's internal user lookup and session validation endpoints were previously callable without the service key, and Auth was published on a host port. Added a fail-closed, timing-safe `InternalServiceGuard` to both internal controllers and removed the Auth host port mapping. The guard has positive, negative, and missing-configuration unit coverage; a live internal request without the key returned 401. The Auth container remains available only on the Compose network.

The web client now opens item detail from the Lost & Found list, displays item history and photo only through authenticated private endpoints, shows claimant claim history/status and authorized claim evidence, and gives ADM working edit/delete controls for directory units/facilities plus guide creation. Submission forms reset only after successful writes, and failed role changes retain the server's current role.

The Complaint and Lost & Found file-storage functions previously trusted image signatures alone and ignored the upload filename extension and declared MIME type. Both now reject a MIME type or extension inconsistent with the detected JPEG/PNG bytes. Valid filenames are never used as storage paths; generated UUID names remain in use. Added regression tests under each service's `tests/` folder.

Complaint assignment regression: ticket creation reads the selected category's `unit_default_id`, validates that unit through Directory, and persists it in `tickets.assigned_unit_id`. Auth now provides an internal-key-protected lookup of active PTG accounts for a unit. ADM candidate lookup is ticket-scoped; assignment revalidates role, active status, unit, and the ticket's unchanged target unit. The PTG queue, detail, history, and status transition require an exact match for both active-session unit and `assigned_officer_id`. Assignment identity is recorded in the existing status-history note. ADM/PTG detail resolves unit and assignee names when internal lookups are available. No schema change or migration was required. Existing tickets were not backfilled or changed.

The Gateway contract omitted operations already implemented by the business services. `docs/openapi.yaml` now includes complaint category create/update/delete and additional-data submission, along with Lost & Found own-item listing, photo retrieval, item claim listing, claim history, and evidence retrieval. `services/api-gateway/src/openapi.document.ts` was regenerated from the YAML. A live comparison against the four service OpenAPI documents now reports 53/53 externally exposed operations represented; internal and health operations are intentionally not gateway API operations.

## Pending decisions and limitations

- DSN permissions remain pending per `docs/rbac-matrix.md`; this QA pass does not grant new access.
- Browser-driven testing across MHS, DSN, PTG, ADM, and responsive viewports is blocked by the local process policy.
- Full authenticated endpoint regression, particularly all file retrieval and file-backed metadata paths, still needs a browser/API test harness.
- Browser automation could not be run due the local process policy; inspect each role and responsive layout manually using `docs/demo-guide.md`.
- Prior temporary integration fixtures were cleaned by the previous QA pass. Daily ticket/item counters may retain gaps from those test records; they were not reset. This pass created no database fixtures and did not remove files or data.
- Production TLS, backup/restore, monitoring, and deployment checks are outside this local verification run.
- The demo seed was not executed because Docker is unavailable and credentials are intentionally collected interactively. This pass created no users or database records.
- The reported existing demo ticket was not read or updated because the Docker/database runtime was unavailable. New-ticket assignment behavior is covered by route/repository regression tests, but live behavior against the demo records remains to be verified after Docker is available.

## ADM-to-PTG assignment follow-up — 15 December 2026

The regression suite covers active same-unit PTG assignment, rejection of a unit override, inactive accounts, non-PTG roles, PTG from another unit, and PTG in the same unit who is not the assigned officer. Complaint tests passed 16/16, Auth 11/11, Gateway 5/5, and web production build passed. All application images built, Compose health/readiness passed, and the internal Auth candidate endpoint returned one active PTG for the demo unit. A live assignment write was intentionally not performed on existing demo data. Migration is not required because existing assignment columns and ticket history are sufficient.

## Commands used in this pass

```powershell
docker compose config --quiet
python -m unittest discover -s tests -v  # in services/complaint-ticket (set test-only env vars)
python infra/openapi/generate_gateway_spec.py
 npm.cmd test  # in services/api-gateway
docker compose up -d --build complaint-ticket lost-found
docker compose up -d --build api-gateway
docker compose ps
docker compose cp services/complaint-ticket/tests/test_file_storage.py complaint-ticket:/tmp/test_file_storage.py
docker compose cp services/lost-found/tests/test_file_storage.py lost-found:/tmp/test_file_storage.py
docker compose exec -T -e PYTHONPATH=/app complaint-ticket python /tmp/test_file_storage.py
docker compose exec -T -e PYTHONPATH=/app lost-found python /tmp/test_file_storage.py
```

The test files are in `services/complaint-ticket/tests/` and `services/lost-found/tests/`; the `/tmp` copies are disposable test runners copied into running containers, not production image content.

## Campus Directory follow-up — 15 December 2026

- Added migration `services/directory-notification/migrations/002_campus_directory` for campus buildings, faculties, study programs, laboratories/studios/workshops, facility metadata, source verification, and optional coordinates. Existing DEMO rows are retained and marked inactive; no database reset or volume operation was performed.
- Added idempotent seed `infra/postgres/seeds/directory-campus.sql` and runner `python infra/postgres/seed_directory.py`. The source data includes current faculty/program names, official campus/library facilities and library service floors, and Rekinas lab/studio names. Official image URLs are included where the facilities page provided them. Unknown building placements, dated library service details, and the required Gedung 2/4 mappings are marked `NEEDS_REVIEW`; Gedung 2 is linked only to Informatika and Gedung 4 only to Sistem Informasi.
- Added ADM create/update/delete APIs and UI management for buildings, faculties, programs, laboratories, and facilities. Public MHS/DSN/PTG views are read-only. Facility search filters category/faculty/program/building; details show related entities, official source, photo placeholder/image, contact, verification state, and map link only when coordinates exist. Directory API contract and bundled Gateway OpenAPI were updated.
- Directory service tests passed 5/5 for validation, relation enforcement, active catalog visibility and ADM-only writes. Gateway tests passed 7/7 including public catalog reads and ADM-only catalog writes. Frontend production build passed; OpenAPI YAML parsed (56 paths), Compose static validation passed, and directory JavaScript syntax checks passed.
- **Live database migration, seed execution, CRUD integration, and API-role checks remain BLOCKED:** Docker Desktop's Linux engine pipe was unavailable (`dockerDesktopLinuxEngine` not found). Migration 002 was not applied and seed was not run; existing demo rows in the live database therefore have not been changed. These checks must be rerun after PostgreSQL/Docker is available. No live DB result is claimed.
- The supplied Sustainability Report 2023 PDF could not be retrieved during source review, so no data is attributed to it. See `docs/directory-data-sources.md` for source links and pending verification.

## UI detail and assignment-history follow-up — 15 December 2026

- Dashboard `Detail` previously loaded the ticket but left the current page at `Ringkasan`; the detail panel is only rendered on `Pengaduan`. The selection handler now navigates to `Pengaduan` before loading the selected ticket.
- Assignment history is formatted by Complaint Service: ADM/PTG receive unit and officer display names, while MHS sees a generic assignment note. Internal `actor_id` is omitted from the user history response. New assignment notes persist display names rather than UUIDs; legacy assignment notes are replaced on read.
- Complaint regression suite: 17/17 passed. Gateway regression suite: 5/5 passed. Frontend production build passed. Complaint and web images were rebuilt and those containers recreated; all seven Compose services are healthy, Gateway readiness is `ok`, and web returns HTTP 200 serving the rebuilt asset. Compose static validation and `git diff --check` passed. No migration or database/volume write was needed for verification.
- Browser-driven click testing was not run; perform the manual Detail click check with MHS, ADM, and PTG sessions to confirm each role still opens only tickets allowed by its backend RBAC.

## Directory schema recovery follow-up — 15 December 2026

- Live inspection found only migration `001_initial` recorded. `facilities` and `service_units` had the original columns; `campus_buildings`, `faculties`, `study_programs`, and `laboratories` were absent, matching the Docker errors.
- Updated migration `002_campus_directory.up.sql` to use idempotent table/column/index creation and guarded coordinate constraint creation. Applied through `python infra/postgres/migrate.py apply --service directory-notification`; then executed the migration SQL a second time directly. Both completed without dropping or rebuilding any object. The existing PostgreSQL volume was preserved.
- Applied `python infra/postgres/seed_directory.py` twice. Counts remained stable: 3 buildings, 3 faculties, 17 study programs, 66 laboratories/studios, and 50 facility rows (49 active). Building relationships were verified: Gedung 2 → Informatika S1 only; Gedung 4 → Sistem Informasi S1 only. Nine foreign keys were present across the directory schema.
- Fixed the seed runner to send UTF-8 to `psql`; the prior Windows locale encoded en dashes as invalid PostgreSQL input. Seed repeat completed with no duplicate records.
- Directory container was rebuilt and is healthy. Live Gateway reads for units, facilities, buildings, faculties, programs, and laboratories all returned HTTP 200; unauthenticated catalog creation returned HTTP 401. Live Directory HTTP CRUD for a temporary building returned ADM create/update/delete success and MHS create denial (403). Runtime `directory_app` repository CRUD for a temporary unit and facility also passed. All temporary QA rows were removed.
- Regression checks: Directory 5/5, Gateway 7/7, frontend production build passed. No Complaint or Lost & Found source, data, schema, or volume was changed.
