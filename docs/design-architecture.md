# Desain Arsitektur ITENAS ONE

Status dokumen: **In Progress — rancangan prototipe terdokumentasi; verifikasi runtime dan sign-off M2 belum tersedia.**

## Acuan dan keputusan

Rancangan mengikuti proposal B1, khususnya Bab II–III (ruang lingkup, FR/NFR, alur, ERD, arsitektur, sequence/state, API, RBAC, sitemap) dan Bab V (WBS serta M2). Empat layanan bisnis adalah Auth & User, Complaint & Ticket, Lost & Found, dan Directory & Notification; API Gateway merupakan komponen kelima. Dashboard admin/petugas adalah bagian frontend, bukan service.

Proposal menyebut Node.js **Express atau NestJS** sebagai alternatif Gateway. Blueprint/container serta tabel tanggung jawab yang lebih rinci menggunakan Express. Keputusan implementasi yang sudah tercatat di `requirements-analysis.md` memilih **NestJS** agar konsisten dengan Auth & User Service NestJS dan pola validasi/guard. Ini adalah pemilihan salah satu alternatif proposal; perbedaan terhadap blueprint rinci Express dinyatakan di sini secara eksplisit.

| Komponen | Teknologi rancangan/implementasi | Kepemilikan data |
| --- | --- | --- |
| Web frontend | React JS (JavaScript), belum tersedia di `apps/web/` | Tidak ada akses DB |
| API Gateway | Node.js + NestJS, `services/api-gateway`, port internal 3000 | Tidak ada schema |
| Auth & User | Node.js + NestJS, port internal 3001 | `auth_schema` melalui `auth_app` |
| Complaint & Ticket | Python + FastAPI, port internal 8001 | `complaint_schema` melalui `complaint_app` |
| Lost & Found | Python + FastAPI, port internal 8002 | `lost_found_schema` melalui `lost_found_app` |
| Directory & Notification | Node.js + Express, port internal 3002 | `directory_notification_schema` melalui `directory_app` |
| Database | PostgreSQL 17, satu database dan empat schema | Per-service migrator/runtime role |
| Edge/deployment | Docker Compose tersedia; Nginx, frontend container, file volume terpisah, backup job belum ada di Compose saat ini | — |

## Context dan container saat ini

```mermaid
flowchart LR
  PUB[Pengunjung publik]
  USER[MHS / DSN]
  OPS[PTG / ADM]
  BROWSER[Browser]
  WEB[React SPA\nBelum tersedia]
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
  NGINX[Nginx TLS/static\nproposal; belum di Compose]

  PUB --> BROWSER
  USER --> BROWSER
  OPS --> BROWSER
  BROWSER -. UI belum diimplementasi .-> WEB
  WEB -. HTTPS melalui edge pada deployment .-> NGINX
  BROWSER -->|lokal saat ini: 127.0.0.1:3000/api/v1| GW
  NGINX -. deployment target .-> GW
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
  COMP -. notifikasi dan validasi unit: target proposal; belum terintegrasi .-> DIR
  LF -. notifikasi: target proposal; belum terintegrasi .-> DIR
```

Compose saat ini mempublikasikan Gateway pada loopback `127.0.0.1:${GATEWAY_PORT:-3000}` dan PostgreSQL pada loopback `127.0.0.1:${POSTGRES_PORT:-5433}` untuk pengembangan/HeidiSQL. Service backend tidak memiliki port host. Produksi proposal menempatkan Nginx sebagai satu-satunya ingress publik; kondisi tersebut belum menjadi konfigurasi Compose aktual.

## Batas komunikasi dan keamanan

- Browser hanya ditujukan ke Gateway untuk API; service melakukan verifikasi `X-Internal-Key` pada request yang diteruskan. Gateway memvalidasi JWT access token HS256 dan meneruskan identitas terverifikasi sebagai header internal.
- Setiap business service memakai runtime database role sendiri dan schema sendiri. ID `user`, `unit`, dan referensi objek lintas service adalah logical reference; tidak ada foreign key lintas schema.
- History status bersifat append-only pada izin database. Proyeksi tracking publik dirancang hanya mengembalikan status/waktu, tanpa identitas pelapor.
- Proposal menetapkan bcrypt cost 12, JWT access 30 menit dan refresh 7 hari, JPG/PNG maksimal 5 MB, UUID filename, dan rate limit endpoint publik 30 request/menit/IP. Kontrak implementasi/operasional semuanya belum diverifikasi runtime dalam audit ini.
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

Setiap transisi menyimpan history append-only dan menurut proposal menghasilkan notifikasi dalam aplikasi. Source saat ini baru menyediakan kategori, pembuatan pengaduan MHS, daftar milik MHS, dan pelacakan status publik; operasi review, transisi, assignment, attachment, history/detail, statistics/export belum diimplementasikan.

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

Pencocokan berbasis aturan tercantum eksplisit di proposal; ini berbeda dari AI. Listing, detail, dan tracking publik tersedia di source; membuat laporan, mengelola pencocokan, klaim, verifikasi, serah-terima, dan history belum tersedia. Kebijakan autentikasi/anonimitas pelaporan perlu dikonfirmasi sebelum alur tulis dibuka.

## Ketergantungan rancangan

| Hubungan | Bentuk | Kondisi |
| --- | --- | --- |
| React → Gateway | REST/JSON | Belum ada frontend |
| Gateway → empat service | REST/JSON pada nama DNS Compose | Route proxy tersedia dalam source; runtime belum dapat diperiksa |
| Complaint → Directory/Notification | REST internal: validasi unit dan notifikasi | Belum dibuat |
| Lost & Found → Directory/Notification | REST internal: notifikasi status | Belum dibuat |
| Service → PostgreSQL | akun runtime, satu schema/service | Migration dan role tersedia; saat audit Docker Engine menolak akses verifikasi container |

## Artefak rancangan terkait

- [ERD turunan migration aktual](erd.md)
- [Kontrak API/OpenAPI](api-contract.md) dan [OpenAPI YAML](openapi.yaml)
- [Matriks RBAC](rbac-matrix.md)
- [Wireframe dan spesifikasi mockup](ui-ux-design.md)
- [Audit baseline dan progres November](november-audit.md), [status milestone](november-progress.md)

