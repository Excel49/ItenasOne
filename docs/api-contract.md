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

Access tokens last 30 minutes; refresh sessions last 7 days. Refresh rotation and revocation are persisted in `auth_schema.sessions` (migration `002_sessions`). Gateway checks session/user/role/unit on protected requests. Internal session validation is not a browser endpoint.

## Complaint & Ticket

| Method and path | Access | Request | Response / behavior |
| --- | --- | --- | --- |
| GET `/complaints/categories` | Public | — | Category array |
| POST `/complaints/categories` | ADM | `{nama,prioritas_default,unit_default_id?}` | 201 category |
| PATCH/DELETE `/complaints/categories/{id}` | ADM | Partial category / — | Updated category / 204; deletion conflicts if referenced |
| POST `/complaints` | MHS | `{category_id,gedung,ruangan?,judul,deskripsi,prioritas}` | 201 ticket number, tracking code, initial status/history |
| GET `/complaints/mine` | MHS | `limit?`, `offset?` | Own ticket list |
| GET `/complaints` | ADM/PTG | `status?`, `limit?`, `offset?` | ADM queue; PTG sees assigned unit/officer tickets |
| GET `/complaints/track/{tracking_code}` | Public | Tracking code | Privacy-safe status and history projection |
| GET `/complaints/{id}` | Owner/ADM/assigned PTG | UUID | Private ticket detail |
| GET `/complaints/{id}/history` | Owner/ADM/assigned PTG | UUID | Append-only status history |
| PATCH `/complaints/{id}/additional-data` | Owner MHS | `{deskripsi}` | Updates requested additional information |
| PATCH `/complaints/{id}/status` | ADM/PTG assigned | `{status,catatan?}` | Validates state transition and records history |
| PATCH `/complaints/{id}/assignment` | ADM | `{assigned_unit_id,assigned_officer_id?}` | Assigns verified ticket to unit/officer |
| POST `/complaints/{id}/attachments` | Owner MHS | Multipart field `file` (JPEG/PNG, max 5 MB) | 201 private attachment metadata |
| GET `/complaints/statistics` | ADM | `date_from?`, `date_to?` | Status/category counts and mean resolution duration |
| GET `/complaints/statistics/export` | ADM | `format=csv`, date filters | CSV download |

Allowed status transitions are enforced in the service. PTG can only move assigned work from `Ditugaskan` to `Diproses` and then `Selesai`; assignment is performed by ADM.

## Lost & Found

| Method and path | Access | Request | Response / behavior |
| --- | --- | --- | --- |
| GET `/lost-found/items` | Public | `type?`, `category?`, `location?`, date range, paging | Public item list |
| POST `/lost-found/items` | MHS | Multipart: `type,kategori,nama_barang,deskripsi,lokasi,tanggal_kejadian,foto?` | 201 item and tracking code |
| GET `/lost-found/items/mine` | MHS | Paging | Own reports |
| GET `/lost-found/items/track/{code}` | Public | Tracking code | Privacy-safe status history |
| GET `/lost-found/items/{id}` | Public | UUID | Public item detail |
| GET `/lost-found/items/{id}/history` | Owner/ADM | UUID | Private item history |
| GET `/lost-found/items/{id}/photo` | Owner/ADM | UUID | Private photo, if supplied |
| POST `/lost-found/items/{id}/claims` | MHS | Multipart `deskripsi_bukti`, optional JPEG/PNG `bukti` ≤5 MB | 201 claim; only eligible matched items |
| GET `/lost-found/items/{id}/claims` | Claimant MHS/ADM | UUID | Claims for the item visible to that caller |
| GET `/lost-found/claims/mine` | MHS | — | Own claims |
| GET `/lost-found/claims` | ADM | `status?`, paging | Claim verification queue |
| GET `/lost-found/claims/{id}/history` | Claimant/item reporter/ADM | UUID | Claim-related history |
| GET `/lost-found/claims/{id}/evidence` | Claimant/ADM | UUID | Private claim evidence, if supplied |
| PATCH `/lost-found/claims/{id}/decision` | ADM | `{decision:VERIFIED\|REJECTED,catatan?}` | Records decision and status history |
| POST `/lost-found/claims/{id}/handover` | ADM | — | Records in-person handover |
| PATCH `/lost-found/items/{id}/status` | ADM | `{status:"Ditutup",catatan?}` | Closes a handed-over item |
| GET `/lost-found/statistics` | ADM | Date range | Item counts and return-duration aggregate |

Write access is limited to MHS for reports/claims because the ERD requires reporter/claimant IDs. ADM manages verification; PTG access remains pending policy clarification. DSN and anonymous reporting are not enabled. Matching follows the proposal’s category/location/date/keyword rule; it does not use AI.

## Directory & Notification

| Method and path | Access | Request | Response / behavior |
| --- | --- | --- | --- |
| GET `/directory/units` | Public | paging | Unit list |
| GET/POST `/directory/units/{id}` / `/directory/units` | Public GET / ADM write | UUID / `{nama,pic_nama?,kontak_email?,kontak_telp?}` | Unit detail / 201 |
| PATCH/DELETE `/directory/units/{id}` | ADM | Partial unit / — | Updated / 204 |
| GET `/directory/facilities` | Public | `q?`, `unitId?`, paging | Search results |
| GET `/directory/facilities/{id}` | Public | UUID | Detail plus guides |
| POST `/directory/facilities` | ADM | `{nama,jenis,gedung,lantai?,deskripsi_lokasi,jam_operasional?,unit_id}` | 201 facility |
| PATCH/DELETE `/directory/facilities/{id}` | ADM | Partial facility / — | Updated / 204 |
| GET/POST `/directory/facilities/{id}/guides` | Public GET / ADM write | UUID / `{judul,langkah}` | Guide list / 201 |
| GET `/notifications` | MHS/PTG/ADM; DSN pending | `limit?`, `offset?` | Current user's notifications |
| PATCH `/notifications/{id}/read` | MHS/PTG/ADM; DSN pending | UUID | Marks only recipient's notification read |

Service-to-service notification creation and directory unit validation use `/internal/*` paths with `X-Internal-Key`; the Gateway rejects these routes from browsers.

## Status and remaining verification

- Frontend production build, Nest Auth/Gateway builds, Python syntax, and Compose configuration passed locally.
- Live E2E coverage verified the Auth session lifecycle and role/status revocation; user profile and admin role/status operations; representative Complaint, Lost & Found, directory, and notification flows; and cross-schema runtime-role isolation. Remaining checks include valid-image upload, all individual endpoints/edge cases, and browser automation.
- No seed account, facility, category, or report is inserted by default. ADM can create the directory/category records needed to exercise flows.
