# Audit Kondisi ITENAS ONE — 29 November 2026

Audit ini dilakukan sebelum perubahan deliverable M2. Acuan yang dibaca: `README.md`, seluruh tiga dokumen di `docs/`, `docker-compose.yml`, `.env.example`, struktur `apps/`, `infra/`, dan `services/`, migration SQL, source route/service, serta proposal `D:\Kuliah\Manajemen Proyek\Proposal-B1-IFB401-BB-152024056.pdf` (69 halaman).

## Ringkasan aktual

| Area | Kondisi terverifikasi | Status |
| --- | --- | --- |
| Analisis kebutuhan | FR-01–FR-17, NFR dan pemetaan awal tersedia di `requirements-analysis.md`; keputusan akses DSN dan pelaporan Lost & Found masih terbuka. | Completed (dokumen tersedia); validasi stakeholder belum ada di repository |
| Database | Satu PostgreSQL, empat schema, migration per layanan dan kamus data ada di source/docs. ERD editable terpisah tidak ada. | Completed untuk fondasi menurut catatan Stage 2; diagram ERD perlu artefak terbaca di repo |
| Arsitektur | Proposal menetapkan 4 business service + API Gateway, React, satu PostgreSQL empat schema, REST, Docker Compose/Nginx. Compose saat ini sudah mendefinisikan PostgreSQL, gateway, dan 4 service; belum mendefinisikan React atau Nginx. | In Progress |
| Backend source | Ada source Auth/NestJS, Gateway/NestJS, Complaint/FastAPI, Lost & Found/FastAPI, Directory & Notification/Express. | In Progress; source ada, runtime seluruh service belum diverifikasi |
| Frontend | `apps/web/` ada tetapi kosong; tidak ditemukan source React. | Pending |
| Wireframe/mockup | Tidak ditemukan file desain atau ekspor Figma di repository. Proposal menyebut Figma; lampiran PDF yang dibaca menyebut Lampiran 1 slide presentasi Canva, bukan file Figma yang dapat diedit. | Pending |
| Kontrak API | Auth dan Gateway memakai Swagger setup; FastAPI menyediakan OpenAPI otomatis; Directory memiliki OpenAPI tetapi hanya sebagian route. Tidak ada agregat OpenAPI final untuk semua service. | In Progress |
| RBAC | Kode role MHS/DSN/PTG/ADM ada; source menerapkan beberapa guard MHS/ADM, tetapi kontrak granuler proposal tidak lengkap. | In Progress; DSN dan batas PTG perlu konfirmasi |
| Docker runtime | `docker compose ps` tidak dapat memeriksa container karena koneksi Docker Engine mengembalikan `permission denied`; build sebelumnya berhenti karena `npm ETIMEDOUT` pada dependency Auth runtime. | Blocked untuk verifikasi runtime pada audit ini |

## Temuan repository dan Git

- Root berisi `apps/`, `services/`, `infra/`, `docs/`, `.github/`, `docker-compose.yml`, `.env.example`, `.gitignore`, dan `README.md`.
- `apps/web/` serta `.github/workflows/` kosong. Tidak ditemukan wireframe, mockup, berkas ERD editable, sequence/activity/state diagram mandiri, atau OpenAPI agregat.
- `services/` berisi lima komponen backend sesuai pembagian; migration SQL tersedia di empat business service.
- `infra/` berisi runner migration dan skrip bootstrap schema/role PostgreSQL.
- Git melaporkan `No commits yet on master` dan semua berkas proyek sebagai untracked. `.env` ada secara lokal tetapi tidak muncul di status karena diabaikan `.gitignore`; nilai rahasia tidak dibaca ke laporan.
- README bertentangan dengan keadaan source: README mengatakan backend dan frontend belum diimplementasikan, padahal source backend sudah tersedia. Frontend memang belum tersedia.

## Pemeriksaan statis dan batas verifikasi

- Parser Python memeriksa 18 berkas `.py` tanpa syntax error.
- `node --check` berhasil untuk seluruh 13 file JavaScript di service (tanpa folder dependency/build); pemeriksaan ini hanya syntax.
- Pada sesi implementasi sebelumnya, Auth dan Gateway berhasil dikompilasi; Docker build keseluruhan kemudian gagal saat `npm ci --omit=dev` pada Auth karena `ETIMEDOUT`. Ini bukan verifikasi bahwa container berjalan.
- Pada audit sekarang, Docker CLI melaporkan akses ke Docker Engine ditolak. Tidak ada perubahan container, database, volume, atau konfigurasi database yang dilakukan.
- Tidak ada uji Figma, integrasi runtime, atau persetujuan/sign-off M2 yang dapat dibuktikan dari berkas yang ada.

## Kesesuaian dengan proposal dan Milestone M2

Proposal menetapkan M2 “Desain selesai” pada 27 November 2026 dengan indikator mockup, arsitektur, ERD, dan kontrak API tersedia serta sign-off dosen. Proposal menggambarkan empat schema (`auth`, `complaint`, `lostfound`, `dirnotif`); nama implementasi yang lebih eksplisit adalah `auth_schema`, `complaint_schema`, `lost_found_schema`, dan `directory_notification_schema`. Proposal menyebut Express atau NestJS untuk Gateway, tetapi blueprint/container dan tabel tanggung jawabnya memilih Express. Keputusan proyek yang telah dicatat memilih NestJS agar konsisten dengan Auth dan karena proposal membuka kedua opsi; keputusan ini adalah pilihan implementasi yang berbeda dari blueprint rinci, bukan perubahan kebutuhan layanan.

Sebelum deliverable dalam audit lanjutan dibuat, keadaan M2 belum memenuhi bukti repository untuk mockup/wireframe, ERD visual, kontrak OpenAPI lengkap, atau sign-off. Implementasi backend tidak dihitung sebagai pengganti artefak desain. M2 tetap harus dilaporkan dengan pemisahan antara deliverable desain yang disediakan di repository, file Figma yang belum ada, dan persetujuan formal yang belum terbukti.

