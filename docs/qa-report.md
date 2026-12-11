# ITENAS ONE Final Verification & QA

Date: 11 December 2026 (Asia/Jakarta)

## Summary

The local Compose stack is healthy after rebuilding the Complaint, Lost & Found, and API Gateway images. The previous representative end-to-end workflows remain documented below. This QA pass closes a verified upload-validation gap and brings the Gateway OpenAPI contract in line with the non-internal operations currently exposed by the services. This is prototype QA, not production certification.

## Current verification results

| Area | Status | Evidence |
| --- | --- | --- |
| Docker Compose config | PASS | `docker compose config --quiet` completed successfully. |
| Container health | PASS | `postgres`, `auth-user`, `api-gateway`, `complaint-ticket`, `lost-found`, `directory-notification`, and `web` all reported `running / healthy`. |
| Gateway readiness | PASS | `/health/ready` returned `ok` for Auth, Complaint, Lost & Found, and Directory/Notification dependencies. |
| Database | PASS (current health) | PostgreSQL container healthy and service readiness checks pass. Earlier QA verified runtime schema isolation and foreign-schema access denial. No database or volume reset was performed. |
| API contract parity | PASS | Compared service OpenAPI operations with the Gateway document: 53/53 non-internal operations represented; internal operations and service health routes remain excluded. Gateway document has 43 paths. |
| Public API smoke | PASS | Gateway GET for complaint categories, Lost & Found items, directory units, and facilities returned 200. |
| Authentication boundary smoke | PASS | Unauthenticated management queue, own Lost & Found items, and notifications returned 401; internal session validation through Gateway returned 404. |
| Auth & Gateway tests | PASS | Auth `npm.cmd test`: 4/4; Gateway `npm.cmd test`: 4/4, including revoked-session and RBAC checks. |
| File upload unit tests | PASS | Complaint and Lost & Found each ran 3 standard-library `unittest` cases successfully inside their containers. Matrix covers valid PNG with a special-character/traversal-like filename, MIME/extension mismatch, exact 5 MiB, 5 MiB + 1 byte, and empty file. |
| Gateway build | PASS | `docker compose up -d --build api-gateway` built the image and returned the recreated Gateway to healthy state. |
| Complaint/Lost & Found builds | PASS | Both images rebuilt and containers returned healthy. |
| Web production build | PASS | `npm.cmd run build` completed; Vite emitted production assets successfully. |
| Browser role flows and responsive layouts | BLOCKED | Chrome exists locally, but this environment rejected launching a browser process under its process policy. No browser-driven test or screenshot is claimed. |

The Gateway image is a production runtime image without `package.json`; running `npm test` inside that container returned `ENOENT`. The correct test command was then run against the checked-out source with `npm.cmd test` and passed. This was a test-command context issue, not a build defect.

## Endpoint verification coverage

| Endpoint group | Status | Coverage |
| --- | --- | --- |
| Auth register/login/profile/refresh/logout/session revocation | PASS | Prior live integration verified registration, login, profile, refresh rotation and replay rejection, logout, revoked token rejection, and inactive account rejection. Unit tests also pass in this QA pass. |
| Complaint create/track/history/additional data/status/assignment/statistics | PASS (representative flow) | Prior live integration verified user submission, public tracking, status history, additional data, admin assignment, assigned PTG processing, and statistics. |
| Complaint category create/update/delete | NOT TESTED live | Routes are present in service OpenAPI and Gateway OpenAPI parity is verified; mutating endpoint checks were not repeated. |
| Complaint attachment upload | PARTIAL | Prior invalid image content received 415. Current upload storage unit tests cover accepted/rejected file metadata and byte boundaries. Authenticated endpoint persistence and stored attachment metadata were not repeated in this pass. |
| Lost & Found item report/search/detail/tracking/status/history | PASS (representative flow) | Prior live integration covered report, search/detail, tracking, status/history through the claim and handover lifecycle. |
| Lost & Found claims/decision/handover | PASS (representative flow) | Prior live integration covered claim submission, admin verification, handover, and closure. |
| Lost & Found photo/evidence retrieval and ownership denial | NOT TESTED live | Routes appear in service and Gateway contracts. User-specific file retrieval and foreign-user denial were not repeated during this pass. |
| Directory units/facilities/guides | PASS (representative flow) | Prior live integration covered admin creation and public reads; current public list smoke also passed. |
| Notifications list/read and recipient isolation | PASS (representative flow) | Prior live integration covered recipient listing, mark-read, other-user isolation, and foreign-user read denial. |
| Every route's success and error boundaries | NOT TESTED exhaustively | Contract parity and representative flows are verified; this report does not claim every route was called with valid and invalid payloads. |

## Defects corrected

The Complaint and Lost & Found file-storage functions previously trusted image signatures alone and ignored the upload filename extension and declared MIME type. Both now reject a MIME type or extension inconsistent with the detected JPEG/PNG bytes. Valid filenames are never used as storage paths; generated UUID names remain in use. Added regression tests under each service's `tests/` folder.

The Gateway contract omitted operations already implemented by the business services. `docs/openapi.yaml` now includes complaint category create/update/delete and additional-data submission, along with Lost & Found own-item listing, photo retrieval, item claim listing, claim history, and evidence retrieval. `services/api-gateway/src/openapi.document.ts` was regenerated from the YAML. A live comparison against the four service OpenAPI documents now reports 53/53 externally exposed operations represented; internal and health operations are intentionally not gateway API operations.

## Pending decisions and limitations

- DSN permissions remain pending per `docs/rbac-matrix.md`; this QA pass does not grant new access.
- Browser-driven testing across MHS, DSN, PTG, ADM, and responsive viewports is blocked by the local process policy.
- Full authenticated endpoint regression, particularly all file retrieval and file-backed metadata paths, still needs a browser/API test harness.
- Prior temporary integration fixtures were cleaned by the previous QA pass. Daily ticket/item counters may retain gaps from those test records; they were not reset. This pass created no database fixtures and did not remove files or data.
- Production TLS, backup/restore, monitoring, and deployment checks are outside this local verification run.

## Commands used in this pass

```powershell
docker compose config --quiet
docker compose up -d --build complaint-ticket lost-found
docker compose up -d --build api-gateway
docker compose ps
docker compose cp services/complaint-ticket/tests/test_file_storage.py complaint-ticket:/tmp/test_file_storage.py
docker compose cp services/lost-found/tests/test_file_storage.py lost-found:/tmp/test_file_storage.py
docker compose exec -T -e PYTHONPATH=/app complaint-ticket python /tmp/test_file_storage.py
docker compose exec -T -e PYTHONPATH=/app lost-found python /tmp/test_file_storage.py
```

The test files are in `services/complaint-ticket/tests/` and `services/lost-found/tests/`; the `/tmp` copies are disposable test runners copied into running containers, not production image content.
