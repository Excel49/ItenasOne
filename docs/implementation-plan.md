# Rencana dan progres implementasi ITENAS ONE

Status di bawah diperbarui 11 Desember 2026 dari source dan pemeriksaan aktual. `Completed` menunjukkan hasil yang diperiksa; `Pending` menunjukkan pekerjaan yang belum dapat diverifikasi atau masih menunggu keputusan.

| Tahap | Hasil | Status | Bukti / sisa |
| --- | --- | --- | --- |
| 1. Analisis | FR/NFR, peran, keputusan arsitektur dan milestone | Completed | `requirements-analysis.md`, `design-architecture.md`, dokumen desain November |
| 2. Database | PostgreSQL 17, empat schema, service roles, migration runner | Completed untuk fondasi lokal | Auth readiness mengonfirmasi tabel sesi tersedia. Keempat runtime role berhasil terhubung ke schema masing-masing dan ditolak saat membaca schema service lain. Volume dipertahankan. |
| 3. Backend | Gateway NestJS dan 4 business service | In Progress | Keenam image aplikasi berhasil dibangun; container sehat. Alur tulis, sesi, role, history, klaim, dan notifikasi diuji melalui Gateway. Belum seluruh endpoint dan kondisi upload diverifikasi. |
| 4. Frontend | React/Vite, dashboard peran dan API integration | In Progress | Production build lulus; Nginx web merespons 200 dan source menggunakan Gateway. Browser automation untuk setiap dashboard/form belum dijalankan. |
| 5. Integrasi | Gateway, auth, komunikasi internal, upload, notifikasi | In Progress | Auth, Complaint, Lost & Found, Directory, dan Notification diuji live; 37 path OpenAPI tersedia dari Swagger Gateway. Upload gambar valid dan seluruh route belum dites satu per satu. |
| 6. QA | Syntax, build, Compose, endpoint dan role tests | In Progress | Auth 4/4, Gateway 4/4, Python compile 22 file, frontend build lulus. API E2E mencakup alur utama MHS/ADM/PTG dan batasan DSN; browser E2E serta seluruh edge cases masih pending. |
| 7. Dokumentasi/deployment | README, API, database, run guide | In Progress | README, API contract, arsitektur dan laporan QA diperbarui. HTTPS, production hardening, CI, backup dan deployment belum selesai. |

## Komponen

```text
apps/web/                         React + Vite, Docker image Nginx
services/api-gateway/             NestJS, port host 3000
services/auth-user/               NestJS, auth_schema
services/complaint-ticket/        FastAPI, complaint_schema
services/lost-found/              FastAPI, lost_found_schema
services/directory-notification/  Node.js, directory_notification_schema
infra/postgres/                   schema/bootstrap dan migration runner
docs/                             kebutuhan, ERD, kontrak, RBAC, UI/UX
docker-compose.yml                local stack
```

PostgreSQL menggunakan satu database dan empat schema. Runtime credentials terpisah tiap service. Docker Compose menyediakan health check, network internal, host Gateway, web dan DB; backend internal lain tidak dipublikasikan. Working tree saat ini memuat perubahan lokal yang memetakan Auth ke port host 3001; tinjau/hapus pemetaan itu sebelum deployment.

## Jalur kerja selanjutnya

1. Jalankan browser E2E untuk tiap role menggunakan akun development lokal.
2. Uji upload JPEG/PNG valid, batas 5 MiB, dan kompensasi saat record creation gagal.
3. Tambahkan automated integration tests untuk FastAPI dan Directory; API E2E yang dijalankan saat ini menggunakan fixture sementara yang dibersihkan.
4. Review dan putuskan scope DSN, PTG non-assigned, serta kontrol produksi sebelum membuka akses tambahan.
5. Lengkapi HTTPS, CI, backup, observability, dan deployment hardening sebelum penggunaan produksi.

## Milestone desain November 2026

Dokumen arsitektur, ERD, OpenAPI/API contract, RBAC, wireframe dan spesifikasi mockup tersedia. Dokumen tersebut tidak membuktikan file Figma atau sign-off formal. Lihat `november-audit.md` dan `november-progress.md` untuk snapshot saat milestone.
