# Desain Arsitektur ITENAS ONE

Status dokumen: **In Progress — source, local Compose runtime, readiness, and representative API flows verified 11 December 2026; browser and full endpoint coverage remain.**

## Acuan dan keputusan

Rancangan mengikuti proposal B1, khususnya Bab IIâ€“III (ruang lingkup, FR/NFR, alur, ERD, arsitektur, sequence/state, API, RBAC, sitemap) dan Bab V (WBS serta M2). Empat layanan bisnis adalah Auth & User, Complaint & Ticket, Lost & Found, dan Directory & Notification; API Gateway merupakan komponen kelima. Dashboard admin/petugas adalah bagian frontend, bukan service.

Proposal menyebut Node.js **Express atau NestJS** sebagai alternatif Gateway. Blueprint/container serta tabel tanggung jawab yang lebih rinci menggunakan Express. Keputusan implementasi yang sudah tercatat di `requirements-analysis.md` memilih **NestJS** agar konsisten dengan Auth & User Service NestJS dan pola validasi/guard. Ini adalah pemilihan salah satu alternatif proposal; perbedaan terhadap blueprint rinci Express dinyatakan di sini secara eksplisit.

| Komponen | Teknologi rancangan/implementasi | Kepemilikan data |
| --- | --- | --- |
| Web frontend | React 18 + Vite + JavaScript, `apps/web/`; Docker image Nginx | Tidak ada akses DB |
| API Gateway | Node.js + NestJS, `services/api-gateway`, port internal 3000 | Tidak ada schema |
| Auth & User | Node.js + NestJS, port internal 3001 | `auth_schema` melalui `auth_app` |
| Complaint & Ticket | Python + FastAPI, port internal 8001 | `complaint_schema` melalui `complaint_app` |
| Lost & Found | Python + FastAPI, port internal 8002 | `lost_found_schema` melalui `lost_found_app` |
| Directory & Notification | Node.js + Express, port internal 3002 | `directory_notification_schema` melalui `directory_app` |
| Database | PostgreSQL 17, satu database dan empat schema | Per-service migrator/runtime role |
| Edge/deployment | Docker Compose menyediakan web image Nginx dan volume upload terpisah; backup job belum ada | — |

## Context dan container saat ini

```mermaid
flowchart LR
  PUB[Pengunjung publik]
  USER[MHS / DSN]
  OPS[PTG / ADM]
  BROWSER[Browser]
  WEB[React SPA\nNginx :5173]
  GW[API Gateway\nNestJS :3000]
  AUTH[Auth & User\nNestJS :3001]
  COMP[Complaint & Ticket\nFastAPI :8001]
  LF[Lost & Found\nFastAPI :8002]
  DIR[Directory & Notification\nNode.js :3002]
  DB[(PostgreSQL 17\nitenas_one)]
  A[(auth_schema)]
  C[(complaint_schema)]
  L[(lost_found_schema)]
  D[(directory_notification_schema)]

  PUB --> BROWSER
  USER --> BROWSER
  OPS --> BROWSER
  BROWSER -->|web :5173| WEB
  WEB -->|API URL di browser| GW
  BROWSER -->|lokal saat ini: 127.0.0.1:3000/api/v1| GW
  GW -->|REST + X-Internal-Key; JWT diverifikasi di Gateway| AUTH
  GW --> COMP
  GW --> LF
  GW --> DIR
  AUTH --> A
  COMP --> C
  LF --> L
  DIR --> D
  A --- DB
  C --- DB
  L --- DB
  D --- DB
  COMP -. REST: validasi unit, petugas, notifikasi .-> DIR
  LF -. REST: notifikasi .-> DIR
  AUTH -. REST internal: validasi unit saat ADM menetapkan keanggotaan petugas .-> DIR
```

Compose mempublikasikan web pada loopback `127.0.0.1:${WEB_PORT:-5173}`, Gateway pada `127.0.0.1:${GATEWAY_PORT:-3000}`, dan PostgreSQL pada `127.0.0.1:${POSTGRES_PORT:-5433}`. Auth dan backend business service tidak dipublikasikan ke host; komunikasi layanan berjalan pada network Compose. Pada 11 Desember 2026 tujuh container berstatus healthy.

## Batas komunikasi dan keamanan

- Browser menggunakan Gateway untuk API; service memverifikasi `X-Internal-Key`. Gateway memvalidasi JWT access HS256, memeriksa sesi aktif ke Auth Service, lalu meneruskan identitas terverifikasi sebagai header internal.
- Setiap business service memakai runtime database role sendiri dan schema sendiri. ID `user`, `unit`, dan referensi objek lintas service adalah logical reference; tidak ada foreign key lintas schema. Saat ADM menetapkan unit untuk akun petugas, Auth memvalidasi UUID unit melalui endpoint internal Directory dengan `X-Internal-Key`; Auth tetap hanya mengakses `auth_schema`.
- History status bersifat append-only pada izin database. Proyeksi tracking publik dirancang hanya mengembalikan status/waktu, tanpa identitas pelapor.
- Auth memakai bcrypt cost 12, access 30 menit, refresh 7 hari, rotasi refresh, dan pencabutan sesi di database. Endpoint internal validasi sesi dan lookup user dilindungi `X-Internal-Key`, diuji menolak key hilang/tidak cocok, serta fail closed bila key tidak dikonfigurasi. Upload JPG/PNG dibatasi 5 MB; unit test storage memeriksa signature valid, konsistensi MIME/ekstensi, dan batas ukuran. Endpoint upload terautentikasi belum diuji end-to-end pada pass ini.
- Proposal menyebut email sebagai layanan opsional; notifikasi versi awal adalah notifikasi dalam aplikasi. Email tidak masuk batas implementasi ini.

## Alur domain dan state

### Pengaduan fasilitas

```mermaid
stateDiagram-v2
  [*] --> Diterima
  Diterima --> Ditolak: admin menolak
  Diterima --> DataTambahan: admin meminta kelengkapan
  DataTambahan --> Diterima: pelapor melengkapi
  Diterima --> Diverifikasi: admin memverifikasi
  Diverifikasi --> Ditugaskan: unit/petugas ditetapkan
  Ditugaskan --> Diproses: tindak lanjut dimulai
  Diproses --> Selesai: tindak lanjut selesai
```

Setiap transisi menyimpan history append-only dan menghasilkan notifikasi dalam aplikasi secara best-effort. Source menyediakan pengelolaan kategori, pembuatan dan tracking pengaduan, detail/history, tambahan data, status/assignment, upload, serta statistics/export.

### Barang hilang/temuan

```mermaid
stateDiagram-v2
  [*] --> Dilaporkan
  Dilaporkan --> Dicocokkan: aturan kategori, lokasi, tanggal, kata kunci
  Dicocokkan --> KlaimDiajukan: klaim diajukan
  KlaimDiajukan --> Dicocokkan: klaim ditolak
  KlaimDiajukan --> KlaimDiverifikasi: bukti klaim sah
  KlaimDiverifikasi --> Diserahkan: serah-terima tatap muka dicatat
  Diserahkan --> Ditutup
```

Pencocokan berbasis aturan kategori/lokasi/tanggal/kata kunci tercantum di proposal; tidak menggunakan AI. Source menyediakan listing, detail, tracking, laporan MHS, history privat, upload, klaim, verifikasi ADM, serah-terima, close, dan statistik. Pelaporan anonim tidak dibuka karena schema mensyaratkan pemilik; kebijakan DSN/PTG tetap perlu konfirmasi.

## Ketergantungan rancangan

| Hubungan | Bentuk | Kondisi |
| --- | --- | --- |
| React → Gateway | REST/JSON | Implemented in source; web production build lulus |
| Gateway → empat service | REST/JSON pada nama DNS Compose | Gateway readiness serta route read/write representative lulus |
| Complaint → Directory/Notification/Auth | REST internal: validasi unit/petugas dan notifikasi | Assignment PTG dan operasi ticket diuji; tidak setiap edge case |
| Lost & Found → Directory/Notification | REST internal: notifikasi | Matching, claim, handover dan notification service diuji secara representatif |
| Service → PostgreSQL | akun runtime, satu schema/service | Keempat role terhubung ke schema miliknya dan ditolak pada query lintas-schema |

## Artefak rancangan terkait

- [ERD turunan migration aktual](erd.md)
- [Kontrak API/OpenAPI](api-contract.md) dan [OpenAPI YAML](openapi.yaml)
- [Matriks RBAC](rbac-matrix.md)
- [Wireframe dan spesifikasi mockup](ui-ux-design.md)
- [Audit baseline dan progres November](november-audit.md), [status milestone](november-progress.md)

