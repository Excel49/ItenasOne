# ITENAS ONE

Prototipe portal web layanan nonakademik terpadu Itenas. Ruang lingkup dan alur bersumber pada proposal B1 2026. Proyek masih dalam tahap desain/backend foundation; aplikasi belum siap dijalankan penuh dan bukan deployment operasional kampus. Gunakan data simulasi atau data yang telah memperoleh izin.

## Status terkini

- Analisis kebutuhan dan rencana kerja: [requirements](docs/requirements-analysis.md), [implementation plan](docs/implementation-plan.md).
- Fondasi PostgreSQL: satu database, empat schema, role per service, dan migration. Ringkasan serta hasil Stage 2 yang tercatat ada di [database.md](docs/database.md); audit terbaru tidak dapat mengakses Docker Engine untuk mengulang verifikasinya.
- Backend: source API Gateway NestJS serta empat service (Auth/NestJS, Complaint/FastAPI, Lost & Found/FastAPI, Directory & Notification/Node.js) tersedia. Pemeriksaan static Python berhasil; build container pernah terhenti pada timeout unduhan npm dan runtime belum diverifikasi.
- Frontend: `apps/web/` masih kosong.
- M2: dokumen [arsitektur](docs/design-architecture.md), [ERD](docs/erd.md), [API contract](docs/api-contract.md)/[OpenAPI](docs/openapi.yaml), [RBAC](docs/rbac-matrix.md), dan [wireframe/mockup specification](docs/ui-ux-design.md) tersedia. File Figma dan sign-off M2 belum ada.
- Audit kondisi dan progres: [November audit](docs/november-audit.md), [November progress](docs/november-progress.md).

## Struktur proyek

```text
apps/web/                         ruang frontend React (belum diimplementasikan)
services/api-gateway/             NestJS, port container 3000
services/auth-user/               NestJS, port container 3001
services/complaint-ticket/        FastAPI, port container 8001
services/lost-found/              FastAPI, port container 8002
services/directory-notification/  Node.js, port container 3002
infra/postgres/                   bootstrap role/schema dan runner migration
docs/                             analisis, database, arsitektur, ERD, API, RBAC, UI/UX
docker-compose.yml                PostgreSQL dan backend service definitions
```

## Konfigurasi lokal database

`.env` bersifat lokal dan tidak boleh dimasukkan ke Git. Buat dari template dan ganti seluruh placeholder dengan secret acak yang berbeda:

```powershell
Copy-Item .env.example .env
```

Kemudian, jika Docker Desktop/Engine tersedia:

```powershell
docker compose up -d postgres
docker compose ps
python infra/postgres/migrate.py apply
```

Perintah tersebut menyalakan PostgreSQL dan menerapkan migration; tidak menghapus volume. Jangan gunakan `docker compose down -v` jika ingin mempertahankan data lokal. Detail peran, schema, HeidiSQL, migrasi, dan pemeriksaan constraint ada di [database.md](docs/database.md).

PostgreSQL dipetakan ke `127.0.0.1:5433` secara default untuk HeidiSQL. Gateway lokal dirancang pada `127.0.0.1:3000`. Docker daemon pada audit terakhir menolak koneksi (`permission denied`), dan image build sebelumnya gagal mengunduh dependency npm karena `ETIMEDOUT`; oleh sebab itu perintah menjalankan backend belum dinyatakan berhasil.

## API dan dokumentasi

- Rancangan gateway API: [OpenAPI YAML](docs/openapi.yaml) dan [kontrak naratif](docs/api-contract.md). Setiap operasi menandai apakah source ada atau masih rancangan.
- Auth dan Gateway memakai Swagger setup pada `/api-docs`; FastAPI menyiapkan OpenAPI/Swagger otomatis; Directory & Notification menyediakan `/openapi.json` dan `/api-docs`. Akses runtime ke URL tersebut menunggu service dapat dijalankan.
- Matriks akses dan pertanyaan yang harus diputuskan: [RBAC](docs/rbac-matrix.md).
- Tidak ada policy DSN atau anonimitas Lost & Found yang diasumsikan final.

## Batas pengembangan

Arsitektur tetap 4 business service dan satu API Gateway dengan REST serta PostgreSQL empat schema. Nginx, frontend, upload storage, backup job, integrasi notifikasi lintas service, dan CI workflow belum terverifikasi/tersedia sebagai implementasi aktif. Jangan mengisi database dengan data kampus riil tanpa izin.

