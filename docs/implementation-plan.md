# Rencana dan progres implementasi ITENAS ONE

Status di bawah diperbarui 15 Desember 2026 dari source dan pemeriksaan aktual. `Completed` menunjukkan hasil yang diperiksa; `Pending` menunjukkan pekerjaan yang belum dapat diverifikasi atau masih menunggu keputusan.

| Tahap | Hasil | Status | Bukti / sisa |
| --- | --- | --- | --- |
| 1. Analisis | FR/NFR, peran, keputusan arsitektur dan milestone | Completed | `requirements-analysis.md`, `design-architecture.md`, dokumen desain November |
| 2. Database | PostgreSQL 17, empat schema, service roles, migration runner | Completed untuk fondasi lokal | Auth readiness mengonfirmasi tabel sesi tersedia. Keempat runtime role berhasil terhubung ke schema masing-masing dan ditolak saat membaca schema service lain. Volume dipertahankan. |
| 3. Backend | Gateway NestJS dan 4 business service | In Progress | Assignment complaint menyediakan kandidat PTG aktif per unit melalui Auth internal, memvalidasi assignment dan mengikat antrean/detail/history/status PTG ke unit serta petugas. Complaint 16/16, Auth 11/11, dan Gateway 5/5 lulus; seluruh image dibangun dan stack sehat. |
| 4. Frontend | React/Vite, dashboard peran dan API integration | In Progress | Production build lulus; UI menyediakan detail/history Lost & Found dan kontrol ADM untuk direktori. Browser automation belum dijalankan. |
| 5. Integrasi | Gateway, auth, komunikasi internal, upload, notifikasi | In Progress | OpenAPI Gateway diregenerasi (45 path); Gateway tests 5/5 lulus. Health/readiness live lulus dan Auth candidate endpoint mengembalikan satu PTG demo; assignment write belum dijalankan pada data demo. |
| 6. QA | Syntax, build, Compose, endpoint dan role tests | In Progress | Complaint 16/16, Auth 11/11, Gateway 5/5, web production build, Python compile, Directory syntax, Compose validation, image build, dan service health/readiness lulus. Browser E2E serta alur write live masih perlu uji manual. |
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

PostgreSQL menggunakan satu database dan empat schema. Runtime credentials terpisah tiap service. Docker Compose menyediakan health check dan network internal; hanya Gateway, web, dan DB yang dipublikasikan ke loopback. Auth dan business service hanya bisa dijangkau melalui network Compose.

## Jalur kerja selanjutnya

1. Jalankan browser E2E untuk tiap role menggunakan akun development lokal.
2. Uji upload JPEG/PNG valid, batas 5 MiB, dan kompensasi saat record creation gagal melalui endpoint terautentikasi.
3. Tambahkan automated integration tests untuk FastAPI dan Directory; API E2E yang dijalankan saat ini menggunakan fixture sementara yang dibersihkan.
4. Review dan putuskan scope DSN, PTG non-assigned, serta kontrol produksi sebelum membuka akses tambahan.
5. Lengkapi HTTPS, CI, backup, observability, dan deployment hardening sebelum penggunaan produksi.

## Milestone desain November 2026

Dokumen arsitektur, ERD, OpenAPI/API contract, RBAC, wireframe dan spesifikasi mockup tersedia. Dokumen tersebut tidak membuktikan file Figma atau sign-off formal. Lihat `november-audit.md` dan `november-progress.md` untuk snapshot saat milestone.
