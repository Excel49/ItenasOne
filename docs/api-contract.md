# ITENAS ONE API contract

Base URL `http://localhost:3000/api/v1`. The Gateway verifies JWT and active server-side session before forwarding protected requests. It forwards an internal service key and verified user context. Internal service routes are blocked at the Gateway. JSON errors use `{ "error": { "code": "...", "message": "..." } }`; FastAPI validation uses HTTP 400.

The routes are implemented in source. On 11 Dec 2026 the Gateway and all four downstream readiness checks returned healthy; representative read/write flows, access controls, and notification isolation were verified through the live Gateway. This does not claim every route or valid-file upload was tested. See `qa-report.md` for coverage and remaining checks.

## Auth & User

| Method and path | Access | Request | Response / behavior |
| --- | --- | --- | --- |
| POST `/auth/register` | Public | `{nim_nip,nama,email,password}` | 201 MHS profile and token pair; password length 12–128 |
| POST `/auth/login` | Public | `{nim_nip,password}` | 200 profile and token pair; invalid account returns 401 |
| POST `/auth/refresh` | Public | `{refresh_token}` | 200 rotated pair; prior refresh token becomes invalid |
| POST `/auth/logout` | Any active role | Bearer token | Revokes the token session; subsequent access and refresh are rejected |
| GET `/auth/profile` | Any active role | Bearer token | Current profile |
| PATCH `/auth/profile` | Any active role | `{nama?,email?}` | Updated profile |
| GET `/auth/admin/users` | ADM | `limit?`, `offset?` | `{items,limit,offset}` |
| PATCH `/auth/admin/users/{id}/role` | ADM | `{role:MHS\|DSN\|PTG\|ADM}` | Changes role and revokes prior sessions |
| PATCH `/auth/admin/users/{id}/status` | ADM | `{status:ACTIVE\|INACTIVE}` | Changes account status and revokes prior sessions |
| PATCH `/auth/admin/users/{id}/unit` | ADM | `{unit_id:UUID\|null}` | Validates directory unit by internal REST, updates logical unit association, revokes prior sessions; new endpoint not yet runtime-tested |

Access tokens last 30 minutes; refresh sessions last 7 days. Refresh rotation and revocation are persisted in `auth_schema.sessions` (migration `002_sessions`). Gateway checks session/user/role/unit on protected requests. Internal session validation is not a browser endpoint. Auth also exposes `GET /auth/internal/users/unit/{unit_id}/officers` only on the internal service network with `X-Internal-Key`; it returns active PTG ID, name, and NIM/NIP for that unit. The Gateway blocks this internal route.

## Complaint & Ticket

| Method and path | Access | Request | Response / behavior |
| --- | --- | --- | --- |
| GET `/complaints/categories` | Public | — | Category array |
| POST `/complaints/categories` | ADM | `{nama,prioritas_default,unit_default_id?}` | 201 category |
| PATCH/DELETE `/complaints/categories/{id}` | ADM | Partial category / — | Updated category / 204; deletion conflicts if referenced |
| POST `/complaints` | MHS | `{category_id,gedung,ruangan?,judul,deskripsi,prioritas}` | 201 ticket number, tracking code, initial status/history |
| GET `/complaints/mine` | MHS | `limit?`, `offset?` | Own ticket list |
| GET `/complaints` | ADM/PTG | `status?`, `limit?`, `offset?` | ADM queue; PTG sees only tickets whose `assigned_unit_id` equals the unit in the active Auth session |
| GET `/complaints/track/{tracking_code}` | Public | Tracking code | Privacy-safe status and history projection |
| GET `/complaints/{id}` | Owner/ADM/assigned PTG | UUID | Private ticket detail; PTG must match both assigned unit and assigned officer |
| GET `/complaints/{id}/history` | Owner/ADM/assigned PTG | UUID | Append-only status history; assignment notes use unit/petugas display names (generic for MHS) and omit internal actor IDs |
| PATCH `/complaints/{id}/additional-data` | Owner MHS | `{deskripsi}` | Updates requested additional information |
| PATCH `/complaints/{id}/status` | ADM/assigned PTG | `{status,catatan?}` | PTG must match ticket unit and officer; validates transition and records history |
| GET `/complaints/{id}/assignable-officers` | ADM | UUID | Lists active PTG accounts whose Auth unit matches the ticket's existing target unit; only verified tickets can be assigned |
| PATCH `/complaints/{id}/assignment` | ADM | `{assigned_unit_id,assigned_officer_id}` | Assigns a verified ticket to an active PTG in its existing target unit; assignment is recorded in status history |
| POST `/complaints/{id}/attachments` | Owner MHS | Multipart field `file` (JPEG/PNG, max 5 MB) | 201 private attachment metadata |
| GET `/complaints/statistics` | ADM | `date_from?`, `date_to?` | Status/category counts and mean resolution duration |
| GET `/complaints/statistics/export` | ADM | `format=csv`, date filters | CSV download |

When a ticket is created, Complaint Service reads the selected category's current `unit_default_id`, validates that unit through Directory, and stores the value in `tickets.assigned_unit_id`. The initial status remains `Diterima`; a default unit is the target, not an automatic verification/assignment transition. ADM verifies the ticket and assigns a specific active PTG. Candidate lookup is internal to Auth and restricted to the ticket's target unit; assignment is revalidated by Complaint against Auth and cannot override that unit. PTG queue, detail, history, and status authorization all require both an exact active-session unit match and `assigned_officer_id` equality. PTG can only move their assigned work from `Ditugaskan` to `Diproses` and then `Selesai`.

## Lost & Found

| Method and path | Access | Request | Response / behavior |
| --- | --- | --- | --- |
| GET `/lost-found/items` | Public | `type?`, `category?`, `location?`, date range, paging | Public item list and actual custody status |
| POST `/lost-found/items` | MHS | Multipart report; TEMUAN additionally requires `foto,kondisi_barang,waktu_penemuan,custody_mode`; reported prior handover requires staff/location text | TEMUAN starts as `Menunggu Pengambilan` or `Diamankan Pelapor`; a reported handover remains unconfirmed until PTG acts |
| GET `/lost-found/items/mine` | MHS | Paging | Own reports |
| GET `/lost-found/tasks` | PTG | — | Campus-wide pickup/receipt queue plus assigned pickup tickets |
| POST `/lost-found/items/{id}/custody/confirm` | PTG | `{storage_location,catatan?}` | Confirms receipt; records PTG/time/location and makes the found item claimable |
| GET `/lost-found/items/track/{code}` | Public | Tracking code | Privacy-safe status/time history |
| GET `/lost-found/items/{id}` | Public | UUID | Public item details and custody status |
| GET `/lost-found/items/{id}/history` | Owner/ADM or PTG on an active task | UUID | Private item history |
| GET `/lost-found/items/{id}/photo` | Owner/ADM or PTG on an active task | UUID | Private stored photo |
| POST `/lost-found/items/{id}/claims` | MHS | Multipart `deskripsi_bukti`, optional JPEG/PNG `bukti` ≤5 MB | Only TEMUAN in `Dititipkan`; rejects reporter self-claim and any second active claim |
| GET `/lost-found/claims/mine` | MHS | — | Own claims, messages summary and one-time ticket code when ready |
| GET `/lost-found/claims` | ADM | `status?`, paging | Claim verification queue |
| GET/POST `/lost-found/claims/{id}/messages` | Claimant MHS/ADM | Read; `{message}` to send | Private conversation; MHS reply reopens `Perlu Informasi` for ADM review |
| PATCH `/lost-found/claims/{id}/decision` | ADM | `NEED_INFO`/`REJECTED` with reason; `VERIFIED` with pickup location and active PTG ID | Records decision/history; denial reason is mandatory; approval issues claim number and unique ticket code |
| POST `/lost-found/claims/validate-ticket` | Assigned PTG | `{ticket_code}` | Validates active ticket and returns owner/item/pickup details for identity check |
| POST `/lost-found/claims/confirm-handover` | Assigned PTG | `{ticket_code,identity_verified:true}` | Records PTG/time/identity attestation; consumes ticket once and sets claim/item to `Diambil` |
| GET `/lost-found/claims/{id}/history` | Claimant/item reporter/ADM | UUID | Claim-related item history |
| GET `/lost-found/claims/{id}/evidence` | Claimant/ADM | UUID | Private claim evidence, if supplied |
| GET `/lost-found/statistics` | ADM | Date range | Item counts and actual handover duration |

Statuses: `Dilaporkan` (lost reports), `Menunggu Pengambilan`, `Diamankan Pelapor`, `Dititipkan`, `Klaim Diajukan`, `Perlu Informasi`, `Disetujui`, `Ditolak` (claim decision), `Siap Diambil`, and `Diambil`. Legacy found reports migrate to a PTG receipt queue; migration does not assume they are already stored. PTG custody queue is campus-wide because no Lost & Found unit-assignment policy exists. DSN and anonymous reporting remain disabled.

## Directory & Notification

| Method and path | Access | Request | Response / behavior |
| --- | --- | --- | --- |
| GET `/directory/units` | Public | paging | Active unit list; inactive legacy units can only be requested by ADM |
| GET/POST `/directory/units/{id}` / `/directory/units` | Public GET / ADM write | UUID / `{nama,pic_nama?,kontak_email?,kontak_telp?}` | Unit detail / 201 |
| PATCH/DELETE `/directory/units/{id}` | ADM | Partial unit / — | Updated / 204 |
| GET `/directory/facilities` | Public | `q?`, `category?`, `faculty_id?`, `program_id?`, `building_id?`, `unit_id?`, paging | Active search results with related building/faculty/program, source, contact, photo URL and verification state |
| GET `/directory/facilities/{id}` | Public | UUID | Detail plus guides |
| POST `/directory/facilities` | ADM | `{nama,jenis,gedung,lantai?,deskripsi_lokasi,jam_operasional?,unit_id?,building_id?,faculty_id?,study_program_id?,foto_url?,kontak?,source_url?,verification_status?,latitude?,longitude?}` | 201 facility |
| PATCH/DELETE `/directory/facilities/{id}` | ADM | Partial facility / — | Updated / 204 |
| GET/POST `/directory/facilities/{id}/guides` | Public GET / ADM write | UUID / `{judul,langkah}` | Guide list / 201 |
| GET `/directory/buildings`, `/directory/faculties`, `/directory/programs`, `/directory/laboratories` | Public | `include_inactive?` (ADM only); programs support `faculty_id`; laboratories support `program_id`/`building_id` | Active campus catalog and its logical relationships |
| GET/POST `/directory/{buildings,faculties,programs,laboratories}` | Public GET / ADM write | Resource-specific validated fields including `source_url`, `foto_url`, and `verification_status` | Catalog list / 201 |
| GET/PATCH/DELETE `/directory/{buildings,faculties,programs,laboratories}/{id}` | Public GET / ADM write | UUID / partial resource | Detail / updated / 204; deletion returns 409 when referenced |

Directory master data is imported by `infra/postgres/seed_directory.py` after migration `002_campus_directory`. The seed inserts missing entries only; it never deletes or overwrites edited official rows. Existing `DEMO*` facility/unit records are retained as inactive archive rows. Public MHS/DSN/PTG reads are limited to active entries; only ADM can request inactive catalog entries. Coordinates and image URLs are optional and remain unset unless sourced or entered by ADM. Values with incomplete location or older service details are marked `NEEDS_REVIEW`.
| GET `/notifications` | MHS/PTG/ADM; DSN pending | `limit?`, `offset?` | Current user's notifications |
| PATCH `/notifications/{id}/read` | MHS/PTG/ADM; DSN pending | UUID | Marks only recipient's notification read |

Service-to-service notification creation and directory unit validation use `/internal/*` paths with `X-Internal-Key`; the Gateway rejects these routes from browsers.

## Status and remaining verification

- Frontend production build, Nest Auth/Gateway builds, Python syntax, and Compose configuration passed locally.
- Live E2E coverage verified the Auth session lifecycle and role/status revocation; user profile and admin role/status operations; representative Complaint, Lost & Found, directory, and notification flows; and cross-schema runtime-role isolation. Storage unit tests cover valid PNG/JPEG signatures, MIME/extension mismatch, empty files, and size boundaries. Authenticated upload persistence, all individual endpoints/edge cases, and browser automation remain to be verified.
- No seed account, facility, category, or report is inserted by default. ADM can create the directory/category records needed to exercise flows.
