# ITENAS ONE

Prototype portal layanan nonakademik kampus. Repository mempertahankan React/Vite, NestJS API Gateway dan Auth, FastAPI Complaint/Lost & Found, Node.js Directory/Notification, serta PostgreSQL 17 dengan empat schema.

## Status implementasi

- Frontend React tersedia di `apps/web`; login/registrasi, ringkasan per role, pengaduan dan tracking, Lost & Found, direktori, notifikasi, profil, serta pengelolaan user memanggil API Gateway nyata. ADM dapat mengelola asosiasi unit untuk akun PTG agar assignment mematuhi validasi unit.
- Backend berisi kelima service bisnis/gateway. Auth memakai session store PostgreSQL, rotasi refresh token, dan Gateway memvalidasi sesi aktif pada request terautentikasi.
- Upload disimpan di volume terpisah untuk Complaint dan Lost & Found.
- Baseline QA 11 Desember 2026: keenam image aplikasi berhasil dibangun; tujuh container Compose sehat. Follow-up saat ini menambah pengelolaan asosiasi unit akun PTG; Docker engine tidak tersedia pada sesi follow-up ini sehingga perubahan terbaru belum dibangun di Compose.
- Runtime database menggunakan `auth_app`, `complaint_app`, `lost_found_app`, dan `directory_app`; koneksi tiap service ke schema miliknya berhasil dan query lintas-schema ditolak. Migration sesi Auth ada dan readiness Auth berhasil.
- Vite production build lulus. UI menyediakan detail Lost & Found beserta histori/foto privat bagi pelapor/ADM dan pengelolaan ADM untuk unit, fasilitas, serta panduan. Browser automation belum dijalankan; endpoint upload terautentikasi dan semua endpoint belum seluruhnya diuji end-to-end.
- Swagger Gateway source menyajikan kontrak teragregasi sebanyak 44 path/57 operasi non-internal di `/api-docs`. Baseline QA sebelumnya memeriksa 53 operasi; parity untuk kontrak terbaru perlu diverifikasi kembali.
- Untuk memperbarui dokumen yang dibundel Gateway setelah mengubah `docs/openapi.yaml`, jalankan `python infra/openapi/generate_gateway_spec.py` (memerlukan PyYAML), lalu build ulang Gateway.
- Hasil verifikasi dan sisa cakupan QA dirangkum di [docs/qa-report.md](docs/qa-report.md).
- Akun ADM tidak dibuat dengan kredensial default. Registrasi publik membuat MHS; administrator lokal opsional dapat disiapkan melalui empat variabel `BOOTSTRAP_ADMIN_*`.
- Database kosong tidak diisi data kampus contoh. ADM perlu menambahkan unit/fasilitas dan kategori pengaduan yang sesuai sebelum alur tersebut dipakai.
- Seed lokal idempotent tersedia di `scripts/seed-demo.ps1` dan `scripts/seed-demo.mjs`; seed menggunakan password yang dimasukkan secara interaktif, tidak membaca `.env`, dan tidak mereset data. Jalankan `./scripts/seed-demo.ps1 -Mhs2Only` untuk menambahkan/verifikasi akun Lost & Found MHS kedua tanpa memproses akun demo atau data direktori lain.

## Menjalankan dengan Docker Compose

Salin `.env.example` menjadi `.env`, lalu ganti semua placeholder secret dengan nilai lokal yang kuat dan berbeda. Jangan commit `.env`.

```powershell
Copy-Item .env.example .env
docker compose up -d postgres
python infra/postgres/migrate.py apply
python infra/postgres/seed_directory.py
docker compose up -d --build
docker compose ps
```

Migration dijalankan sebelum service Auth versi session dimulai karena readiness memeriksa `auth_schema.sessions`. Perintah di atas menggunakan volume PostgreSQL yang telah dikonfigurasi; hindari `docker compose down -v` agar data tidak terhapus.

- Web: `http://localhost:5173`
- API Gateway: `http://localhost:3000/api/v1`
- Swagger Gateway: `http://localhost:3000/api-docs`
- PostgreSQL/HeidiSQL: `127.0.0.1:5433`

Untuk membuat akun ADM lokal, isi keempat `BOOTSTRAP_ADMIN_NIM_NIP`, `BOOTSTRAP_ADMIN_NAME`, `BOOTSTRAP_ADMIN_EMAIL`, dan `BOOTSTRAP_ADMIN_PASSWORD` bersama-sama (minimal 16 karakter), lalu buat ulang Auth Service. Jangan pakai password contoh pada environment bersama/produksi.

Auth dan business service hanya dapat dicapai melalui network Compose; Gateway adalah satu-satunya entry point API yang dipublikasikan.

## Menjalankan web secara lokal

Dengan backend sudah berjalan dan migration sudah diterapkan:

```powershell
cd apps/web
npm ci
npm run dev
```

Base URL default adalah `http://localhost:3000/api/v1`. Override lokal memakai `apps/web/.env` berdasarkan `.env.example` di folder tersebut.

Lihat [panduan demo](docs/demo-guide.md) untuk akun, skenario, data lokal, dan troubleshooting.

## Struktur

```text
apps/web/                         React + Vite frontend
services/api-gateway/             NestJS, public entry point
services/auth-user/               NestJS, auth_schema
services/complaint-ticket/        FastAPI, complaint_schema
services/lost-found/              FastAPI, lost_found_schema
services/directory-notification/  Node.js, directory_notification_schema
infra/postgres/                   schema/bootstrap dan migration runner
docs/                             kebutuhan, ERD, kontrak, RBAC, desain
docker-compose.yml                local stack
```

## Catatan ruang lingkup dan pengujian

Hak akses DSN pada operasi tertentu dan kebijakan produksi masih menunggu keputusan pemilik kebutuhan. Seed akun uji tidak disediakan. Seed direktori kampus berjalan terpisah dan idempotent dengan `python infra/postgres/seed_directory.py`; migration direktori mengarsipkan entri DEMO sebagai nonaktif tanpa menghapusnya. Rincian sumber, status verifikasi, dan keputusan data direktori ada di [docs/directory-data-sources.md](docs/directory-data-sources.md). Lihat [kontrak API](docs/api-contract.md), [matriks RBAC](docs/rbac-matrix.md), dan [progres November](docs/november-progress.md) untuk keputusan tertunda dan hasil yang telah diverifikasi.
