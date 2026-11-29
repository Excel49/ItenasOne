# Kontrak API ITENAS ONE

Versi rancangan: `v1`. Dokumen ini menurunkan kontrak kelompok endpoint proposal Bab III §3.6.3 ke path yang konsisten dengan Gateway source yang tersedia. Proposal tidak menetapkan seluruh URL/payload secara literal; path dan skema yang ditandai **rancangan** perlu review lintas tim. OpenAPI machine-readable ada di [openapi.yaml](openapi.yaml).

**Status per 29 Nov 2026:** `Implemented in source` berarti route terlihat pada kode; tidak berarti runtime/integrasi telah lulus. Docker runtime belum dapat diverifikasi (Docker Engine permission denied pada audit; build sebelumnya mengalami npm ETIMEDOUT). `Designed / pending implementation` berarti kontrak target untuk FR proposal, belum tersedia sebagai route.

Migration saat ini tidak memasukkan data contoh kategori, unit, fasilitas, atau laporan. Karena itu, endpoint kategori dapat mengembalikan daftar kosong dan pembuatan pengaduan membutuhkan administrator mengelola kategori melalui kanal pengelolaan data yang belum tersedia; jangan menganggap alur submit siap dipakai end-to-end.

## Konvensi

- Base URL lokal Gateway: `http://localhost:3000/api/v1`; pada deployment target akses lewat HTTPS/Nginx.
- JSON UTF-8; waktu ISO-8601 UTC. UUID untuk entity ID.
- Token: `Authorization: Bearer <access_token>`, access 30 menit dan refresh token 7 hari menurut proposal; refresh/logout revocation belum memiliki persistent token store dan perlu keputusan.
- Kesalahan rancangan: `{ "error": { "code": "...", "message": "..." } }`, status utama 400/401/403/404/409/429, serta 502/504 saat upstream gagal. FastAPI validation/detail dan error format antarservice masih perlu diseragamkan.
- Semua route melalui Gateway kecuali `/health/*`, OpenAPI/Swagger service, dan route `/internal/*`; route internal tidak diekspos ke browser.
- `PUB` dapat mengakses operasi yang secara eksplisit publik. Role lain mengikuti `rbac-matrix.md`; `?` di matriks adalah keputusan belum final.

## Auth & User Service

| Method | URL | Tujuan | Role | Request/parameter | Response utama | Error | Status |
| --- | --- | --- | --- | --- | --- | --- | --- |
| POST | `/auth/register` | Registrasi akun default MHS | PUB | `{nim_nip,nama,email,password}`; password 12–128 char | 201 `{user,access_token,refresh_token}` | 400, 409 | Implemented in source |
| POST | `/auth/login` | Login NIM/NIP | PUB | `{nim_nip,password}` | 200 `{user,access_token,refresh_token}` | 400, 401 | Implemented in source |
| POST | `/auth/refresh` | Tukar refresh token untuk pasangan token baru | PUB | `{refresh_token}` | 200 token pair | 400, 401 | Implemented in source; stateless |
| POST | `/auth/logout` | Mengakhiri sesi di sisi client | MHS/DSN/PTG/ADM (token valid) | Bearer token | 200 `{message}` | 401 | Implemented in source; tidak mencabut JWT yang sudah terbit |
| GET | `/auth/profile` | Baca profil sendiri | MHS/DSN/PTG/ADM | Bearer token | 200 public user | 401, 403, 404 | Implemented in source |
| PATCH | `/auth/profile` | Ubah nama/email sendiri | MHS/DSN/PTG/ADM | `{nama?,email?}` minimal satu field | 200 public user | 400, 401, 409 | Implemented in source |
| GET | `/auth/admin/users` | Daftar pengguna | ADM | `limit?`, `offset?` | 200 list | 401, 403 | Implemented in source |
| PATCH | `/auth/admin/users/{id}/role` | Ubah role | ADM | `{role:MHS\|DSN\|PTG\|ADM}` | 200 user | 400, 401, 403, 404 | Implemented in source |
| PATCH | `/auth/admin/users/{id}/status` | Aktif/nonaktif akun | ADM | `{status:ACTIVE\|INACTIVE}` | 200 user | 400, 401, 403, 404 | Implemented in source |

## Complaint & Ticket Service

| Method | URL | Tujuan | Role | Request/parameter | Response utama | Error | Status |
| --- | --- | --- | --- | --- | --- | --- | --- |
| GET | `/complaints/categories` | Daftar kategori | PUB | — | 200 array `{id,nama,prioritas_default,unit_default_id}` | 502/504 | Implemented in source |
| POST | `/complaints` | Buat pengaduan, nomor tiket/kode lacak atomik | MHS (source saat ini) | `{category_id,gedung,ruangan?,judul,deskripsi,prioritas}`; lampiran belum diterima | 201 `{id,ticket_no,tracking_code,status,created_at}` | 400, 401, 403, 404, 409 | Implemented in source; attachment pending |
| GET | `/complaints/mine` | Daftar pengaduan sendiri | MHS (source saat ini) | Bearer token | 200 array ringkasan tiket | 401, 403 | Implemented in source |
| GET | `/complaints/track/{tracking_code}` | Pelacakan publik privat-safe | PUB | Kode 16–128 karakter | 200 `{ticket_no,status,created_at,history:[{status,occurred_at}]}` | 404, 429 | Implemented in source |
| GET | `/complaints` | Antrean semua laporan untuk pengelola | ADM; PTG sesuai penugasan setelah policy | Filter status/unit/page | 200 paginated list | 401, 403, 400 | Designed / pending implementation |
| GET | `/complaints/{ticket_id}` | Detail tiket berizin | Owner / ADM / PTG assigned; DSN pending | UUID | 200 detail, tanpa expose lintas kepemilikan | 401, 403, 404 | Designed / pending implementation |
| GET | `/complaints/{ticket_id}/history` | Timeline detail | Owner / ADM / PTG assigned; DSN pending | UUID | 200 history; publik hanya lewat route tracking terbatas | 401, 403, 404 | Designed / pending implementation |
| PATCH | `/complaints/{ticket_id}/status` | Verifikasi/tolak/minta data/update tindak lanjut | ADM; PTG assigned untuk transisi yang disetujui | `{status,catatan?}` | 200 current status | 400, 401, 403, 404, 409 | Designed / pending implementation |
| PATCH | `/complaints/{ticket_id}/assignment` | Menetapkan unit/petugas | ADM | `{assigned_unit_id,assigned_officer_id?}` | 200 assignment | 400, 401, 403, 404, 409 | Designed / pending implementation |
| POST | `/complaints/{ticket_id}/attachments` | Upload bukti JPG/PNG ≤5 MB | Owner saat submit; pengelola sesuai policy | `multipart/form-data`, field `file` | 201 metadata file | 400, 401, 403, 404, 413, 415 | Designed / pending implementation |
| GET | `/complaints/statistics` | Statistik kategori/status/waktu aktual | ADM; akses role lain pending | Filter rentang tanggal | 200 aggregate | 401, 403, 400 | Designed / pending implementation |
| GET | `/complaints/statistics/export` | Ekspor data evaluasi dasar | ADM; role lain pending | `format=csv`, date filters | CSV download | 401, 403, 400 | Designed / pending implementation |

## Lost & Found Service

| Method | URL | Tujuan | Role | Request/parameter | Response utama | Error | Status |
| --- | --- | --- | --- | --- | --- | --- | --- |
| GET | `/lost-found/items` | Cari/filter listing publik | PUB | `type?`, `category?`, `location?`, `date_from?`, `date_to?`, `limit`, `offset` | 200 array item publik | 400, 429 | Implemented in source |
| GET | `/lost-found/items/{item_id}` | Detail barang publik | PUB | UUID | 200 item publik | 404, 429 | Implemented in source |
| GET | `/lost-found/items/track/{tracking_code}` | Status dan timeline minimum | PUB | Kode 16–128 karakter | 200 `{item_no,status,created_at,history}` | 404, 429 | Implemented in source |
| POST | `/lost-found/items` | Buat laporan HILANG/TEMUAN | PUB/MHS/DSN **belum diputuskan** | `{type,kategori,nama_barang,deskripsi,lokasi,tanggal_kejadian,foto?}` | 201 item + tracking | 400, 401, 403, 409, 413, 415 | Designed / pending implementation |
| GET | `/lost-found/items/{item_id}/history` | Riwayat item berizin | Owner/ADM/PTG?; DSN pending | UUID | 200 history | 401, 403, 404 | Designed / pending implementation |
| PATCH | `/lost-found/items/{item_id}/status` | Transisi status item sesuai state machine | ADM; PTG scope pending | `{status,catatan?}` | 200 item + appended history | 400, 401, 403, 404, 409 | Designed / pending implementation |
| POST | `/lost-found/items/{item_id}/claims` | Ajukan klaim dan bukti | Pemilik akun?; role/login pending | `multipart/form-data`: `deskripsi_bukti`, `bukti?` JPG/PNG ≤5 MB | 201 claim | 400, 401, 403, 404, 409, 413, 415 | Designed / pending implementation |
| GET | `/lost-found/claims/mine` | Daftar klaim sendiri | MHS; DSN pending | Bearer token | 200 claims | 401, 403 | Designed / pending implementation |
| GET | `/lost-found/claims` | Antrean verifikasi klaim | ADM; PTG scope pending | Filter status/page | 200 claims queue | 401, 403 | Designed / pending implementation |
| PATCH | `/lost-found/claims/{claim_id}/decision` | Verifikasi/tolak klaim | ADM; PTG scope pending | `{decision:VERIFIED\|REJECTED,catatan?}` | 200 claim/item state | 400, 401, 403, 404, 409 | Designed / pending implementation |
| POST | `/lost-found/claims/{claim_id}/handover` | Catat serah-terima tatap muka | ADM; PTG scope pending | `{handed_over_at?}` | 200 claim/item state | 401, 403, 404, 409 | Designed / pending implementation |
| GET | `/lost-found/statistics` | Statistik barang/klaim dan waktu aktual | ADM; role lain pending | Rentang tanggal | 200 aggregate | 401, 403, 400 | Designed / pending implementation |

Aturan matching kategori/lokasi/tanggal/kata kunci merupakan Should dalam proposal. Detail ranking/notifikasi dan kondisi pemicu harus ditinjau sebelum implementasi; jangan menggantinya dengan AI atau menganggap klaim anonim.

## Directory & Notification Service

| Method | URL | Tujuan | Role | Request/parameter | Response utama | Error | Status |
| --- | --- | --- | --- | --- | --- | --- | --- |
| GET | `/directory/units` | Daftar unit | PUB | Filter query opsional | 200 array unit | 400, 429 | Implemented in source |
| GET | `/directory/units/{id}` | Detail unit | PUB (route source; Gateway policy perlu memastikan) | UUID | 200 unit | 404 | Implemented in source |
| POST/PATCH/DELETE | `/directory/units[/{id}]` | CRUD unit | ADM | Field unit schema | 201/200/204 | 400, 401, 403, 404, 409 | Implemented in source |
| GET | `/directory/facilities` | Cari daftar fasilitas | PUB | Filter query opsional | 200 array fasilitas | 400, 429 | Implemented in source |
| GET | `/directory/facilities/{id}` | Detail fasilitas | PUB | UUID | 200 detail | 404 | Implemented in source |
| POST/PATCH/DELETE | `/directory/facilities[/{id}]` | CRUD fasilitas | ADM | `{nama,jenis,gedung,lantai?,deskripsi_lokasi,jam_operasional?,unit_id}` | 201/200/204 | 400, 401, 403, 404, 409 | Implemented in source |
| GET/POST | `/directory/facilities/{id}/guides` | Lihat/tambah panduan | PUB untuk GET; ADM untuk POST | POST `{judul,langkah}` | 200/201 | 400, 401, 403, 404 | Implemented in source |
| GET | `/notifications` | Daftar notifikasi sendiri | MHS/PTG/ADM; DSN pending | pagination/filter | 200 notification list | 401, 403 | Implemented in source |
| PATCH | `/notifications/{id}/read` | Tandai notifikasi sendiri dibaca | MHS/PTG/ADM; DSN pending | UUID | 200 updated | 401, 403, 404 | Implemented in source |
| POST | `/internal/notifications` | Membuat notifikasi dari service internal | Service-to-service, X-Internal-Key; tidak untuk browser | schema notification | 201 notification | 400, 401, 409 | Implemented in source, Gateway blocks external path |

## Alur utama yang harus dijaga kontrak

1. Submit pengaduan → simpan tiket, nomor, tracking dan initial history dalam transaksi → notifikasi; notifikasi gagal tidak membatalkan laporan menurut proposal.
2. Perubahan status → validasi state/role/assignment → append history → update current status → notifikasi.
3. Publik mengirim kode lacak → hanya proyeksi status/waktu, tanpa PII/catatan internal/lampiran.
4. Laporan Lost & Found → rules matching → claim → verifikasi → serah-terima tatap muka → status akhir. Operasi mutasi tetap pending sampai kebijakan autentikasi dan role ditentukan.

