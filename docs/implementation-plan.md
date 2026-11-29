# Rencana Implementasi ITENAS ONE

Rencana ini menerjemahkan proposal B1 ke urutan kerja bertahap. Status setiap tahap dicatat supaya fitur tidak dinyatakan selesai sebelum artefak dan pemeriksaan yang diminta tersedia.

| Tahap | Hasil kerja | Kriteria keluar | Status |
| --- | --- | --- | --- |
| 1. Analisis dan persiapan | Analisis FR/NFR, pemetaan rancangan, keputusan teknologi, struktur repo, strategi environment dan Compose | Ruang lingkup dan keputusan awal tercatat; isu desain terbuka ditandai | Selesai |
| 2. Infrastruktur dan data | Git, Compose, Nginx, PostgreSQL, empat schema, migrasi, file volume, backup | Service sehat; tiap service hanya dapat mengakses skemanya | Fondasi DB/schema/migration dan isolasi runtime dicatat selesai pada `database.md`; audit 29 Nov tidak dapat mengulang pemeriksaan Docker karena akses Engine ditolak. Nginx, upload volume, backup job masih tersisa |
| 3. Backend | Auth, Gateway, Complaint, Lost & Found, Directory/Notification, OpenAPI | Kontrak konsisten; alur status dan RBAC terimplementasi | **In Progress.** Source lima komponen tersedia; pemeriksaan static terbatas lulus. Build container gagal sebelumnya karena `npm ETIMEDOUT`; runtime seluruh service belum terverifikasi. API contract desain ada di `api-contract.md` |
| 4. Frontend | React responsive, sitemap, form dan dashboard peran | Route sesuai sitemap dan memanggil API nyata | **Pending.** `apps/web/` kosong; belum ada implementasi frontend |
| 5. Integrasi | Gateway, internal REST, notifikasi, autentikasi lintas layanan | Alur pengaduan dan klaim ujung ke ujung berjalan | **Pending.** Belum ada verifikasi alur ujung-ke-ujung; komunikasi status/notifikasi internal belum selesai |
| 6. Pengujian | Fungsional, akses, upload, integrasi, beban sederhana, usability | Hasil nyata terdokumentasi; isu kritis diperbaiki atau dicatat | **Pending.** Pemeriksaan syntax bukan pengganti uji fungsional/runtime |
| 7. Dokumentasi dan deployment | README, environment guide, API, database, Compose/deployment | Instruksi cocok dengan aplikasi yang telah dijalankan | **In Progress.** Dokumen Stage 1/2 dan dokumen desain November tersedia; panduan runtime/deployment final menunggu Compose terverifikasi |

## Struktur repository

```text
apps/web/                         React JavaScript
services/api-gateway/             NestJS, port internal 3000
services/auth-user/               NestJS, port internal 3001
services/complaint-ticket/         FastAPI, port internal 8001
services/lost-found/               FastAPI, port internal 8002
services/directory-notification/   Node.js, port internal 3002
infra/nginx/                       reverse proxy dan konfigurasi TLS
infra/postgres/                    bootstrap lokal dan backup/restore
docs/                              requirements, decisions, API, runbook
docker-compose.yml                 local deployment
.github/workflows/                 CI sederhana
```

Setiap service memiliki dependensi, konfigurasi, migrasi, health endpoint, dan kredensial database sendiri. PostgreSQL menggunakan satu database/server dengan empat schema: `auth_schema`, `complaint_schema`, `lost_found_schema`, `directory_notification_schema`. Kredensial tiap service dibatasi ke schema miliknya. Tidak ada foreign key lintas schema; komunikasi dilakukan lewat REST dan ID logis. Browser hanya mengakses Nginx; port service/database tetap di jaringan Compose.

## Milestone M2 — desain selesai (target proposal: 27 Nov 2026)

M2 meminta mockup, arsitektur, ERD, kontrak API tersedia dan ditinjau silang untuk sign-off dosen. Per 29 Nov 2026, dokumen berikut telah disediakan di repository: `docs/design-architecture.md`, `docs/erd.md`, `docs/api-contract.md`/`docs/openapi.yaml`, `docs/rbac-matrix.md`, dan `docs/ui-ux-design.md`. Wireframe dan spesifikasi mockup dapat dipindahkan ke Figma, tetapi file Figma aktual tidak ditemukan/dibuat. Sign-off formal belum terbukti. Status M2: **In Progress — artefak desain baseline tersedia; Figma/sign-off tertunda**. Detail bukti ada di `docs/november-audit.md` dan `docs/november-progress.md`.

## Environment dan konfigurasi

Konfigurasi lokal dicontohkan dalam `.env.example`, sedangkan `.env` dikecualikan Git. Nama yang direncanakan: `POSTGRES_DB`, `POSTGRES_USER`, `POSTGRES_PASSWORD`, `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`, `INTERNAL_SERVICE_KEY`, `WEB_ORIGIN`, `UPLOAD_MAX_BYTES`, `PUBLIC_RATE_LIMIT`, serta URL koneksi khusus per service. Nilai rahasia contoh harus placeholder dan diganti lokal. Untuk memenuhi isolasi DB, satu role pemilik/migrasi per schema dan satu role runtime terbatas per service dibuat pada tahap database.

Compose akan memuat Nginx, web, gateway, empat service, PostgreSQL, volume persisten untuk DB dan upload, health checks, dan jaringan internal. Port host yang dipublikasikan hanya Nginx. Backup harian `pg_dump` adalah job terpisah yang menulis ke lokasi backup terkonfigurasi. CI tahap awal menjalankan lint/build dan pemeriksaan backend; workflow tidak membutuhkan secret deployment untuk pull request.

## Urutan implementasi backend

1. Skema/migrasi dan kontrak OpenAPI berdasarkan ERD, FR, state, serta matriks peran.
2. Auth: registrasi/login/refresh/logout/profil/akun-peran, bcrypt cost 12.
3. Gateway NestJS: routing, validasi JWT, role guard, rate limit endpoint publik, CORS, normalisasi error.
4. Complaint: create atomik, nomor/kode lacak, lampiran, transition guard, append-only history, assignment, stats.
5. Lost & Found: laporan, pencocokan aturan, klaim, verifikasi, serah-terima dan history.
6. Directory/Notification: baca publik, pengelolaan admin, notifikasi dalam aplikasi, tandai dibaca; pemanggilan notifikasi tidak membatalkan transaksi utama bila service notifikasi gagal.
7. Integrasi internal memakai `X-Internal-Key`; validasi unit dan pembuatan notifikasi melalui REST.

## Aturan implementasi

- Service tidak membaca schema service lain. Data pemilik lintas layanan menyimpan ID logis.
- Upload hanya JPG/PNG sampai 5 MB, UUID filename, validasi MIME/content dan penyimpanan volume; jangan menyajikan file privat tanpa pemeriksaan.
- Log status bersifat append-only; endpoint publik mengembalikan proyeksi data minimum.
- Error API memakai bentuk `{ "error": { "code": "...", "message": "..." } }`; gunakan 400/401/403/404/409/429 sesuai makna.
- Tidak menggunakan data dummy di UI sebagai pengganti API; seed hanya untuk data uji yang dinyatakan.
- Fitur berprioritas Should (assignment, search filter, matching, statistics/export, history) tetap dipetakan karena diperlukan scope proposal; Could (email) tidak masuk versi awal.

