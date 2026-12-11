# Analisis Proposal ITENAS ONE

## Basis dan ruang lingkup

Analisis ini bersumber pada proposal *ITENAS ONE: Pengembangan Sistem Layanan Nonakademik Terpadu Berbasis Web di Lingkungan Institut Teknologi Nasional Bandung* (Kelompok B1, 2026), 69 halaman. Teks seluruh halaman diekstrak untuk ditelaah; diagram dipetakan dari uraian dan label yang tersedia pada proposal. Proyek adalah prototipe akademik, bukan persetujuan operasional Itenas. Data uji harus simulasi atau telah memperoleh izin.

Tujuan inti: portal nonakademik untuk pengaduan fasilitas, barang hilang/temuan, direktori fasilitas dan layanan, pelacakan tiket, notifikasi dalam aplikasi, serta dashboard admin/petugas dan statistik dasar.

## Kebutuhan fungsional proposal

| ID | Kebutuhan | Komponen utama | Prioritas proposal |
| --- | --- | --- | --- |
| FR-01 | Registrasi, login, logout | Auth | Must |
| FR-02 | Admin mengelola akun dan peran | Auth | Must |
| FR-03 | Membuat pengaduan dengan kategori, lokasi, deskripsi, foto | Complaint | Must |
| FR-04 | Nomor tiket dan kode lacak otomatis | Complaint | Must |
| FR-05 | Admin memverifikasi, menolak, atau meminta data tambahan | Complaint | Must |
| FR-06 | Menugaskan laporan ke unit/petugas | Complaint | Should |
| FR-07 | Memperbarui status dan menyimpan riwayat append-only | Complaint | Must |
| FR-08 | Melaporkan barang hilang atau temuan | Lost & Found | Must |
| FR-09 | Mencari/filter barang berdasarkan kategori, lokasi, tanggal | Lost & Found | Should |
| FR-10 | Pencocokan aturan kategori, lokasi, tanggal, kata kunci | Lost & Found | Should |
| FR-11 | Mengajukan klaim kepemilikan | Lost & Found | Must |
| FR-12 | Verifikasi klaim dan pencatatan serah-terima | Lost & Found | Must |
| FR-13 | Melihat direktori fasilitas dan layanan | Directory | Must |
| FR-14 | Pelacakan publik via kode tanpa login, tanpa data pribadi | Complaint + Lost & Found | Must |
| FR-15 | Notifikasi setiap perubahan status | Notification | Must |
| FR-16 | Statistik dan ekspor laporan dasar | Complaint + Lost & Found | Should |
| FR-17 | Riwayat laporan pengguna | Complaint + Lost & Found | Should |

Notifikasi surel berprioritas Could; versi awal cukup notifikasi dalam aplikasi. Dasbor pengguna mencakup ringkasan laporan, aktivitas, profil, klaim, dan notifikasi sebagaimana sitemap.

## Alur bisnis dan state

- **Pengaduan:** Diterima → (Ditolak atau Data Tambahan → Diterima setelah dilengkapi) → Diverifikasi → Ditugaskan → Diproses → Selesai. Admin meninjau bukti, memilih unit, petugas memperbarui tindak lanjut. Setiap perubahan dicatat permanen dan memicu notifikasi.
- **Barang:** Dilaporkan → Dicocokkan → Klaim Diajukan → Klaim Diverifikasi → Diserahkan → Ditutup. Klaim tidak sah ditolak dan barang kembali ke Dicocokkan. Serah-terima dicatat setelah pertemuan tatap muka.
- Timeline berisi status, waktu, petugas, dan catatan. Halaman pelacakan publik hanya membuka status/waktu, bukan identitas atau data pribadi.
- Nomor tiket `ITN-yymmdd-NNNN`, nomor barang `BRG-yymmdd-NNNN`, kode lacak acak. Counter dan penciptaan tiket harus atomik.

## Aktor dan akses

Proposal menetapkan PUB (publik), MHS (mahasiswa), DSN (dosen/tenaga kependidikan), PTG (petugas unit), ADM (administrator). Publik membaca direktori dan melacak kode; pengguna terdaftar membuat laporan/klaim serta melihat miliknya; petugas menangani penugasan unit; admin mengelola antrean, verifikasi, penugasan, direktori, akun/peran, statistik dan ekspor. Pemeriksaan kepemilikan data dilakukan di service, selain otorisasi gateway.

Matriks granular per operasi tidak tersedia sebagai teks kontrak yang dapat langsung diimplementasikan. Sebelum endpoint final, rincian PUB/MHS/DSN/PTG/ADM harus ditulis pada matriks RBAC machine-readable, khususnya apakah DSN memiliki alur sama dengan MHS dan batas penugasan PTG per unit.

## Pemetaan komponen rancangan → implementasi

| Rancangan proposal | Implementasi yang direncanakan |
| --- | --- |
| Use case, activity, DFD level 0/1 | Daftar aktor dan alur bisnis di atas; endpoint dan UI mengikuti proses tersebut |
| ERD Auth: Roles, Users | `auth_schema`; Auth Service pemilik tunggal |
| ERD Complaint: Categories, Tickets, Ticket History, Attachments, Ticket Counters | `complaint_schema`; Complaint Service pemilik tunggal |
| ERD Lost & Found: Items, Item History, Matches, Claims, Item Counters | `lost_found_schema`; Lost & Found Service pemilik tunggal |
| ERD Directory/Notification: Service Units, Facilities, Service Guides, Notifications | `directory_notification_schema`; Directory & Notification Service pemilik tunggal |
| Logical IDs antarskema tanpa foreign key silang | UUID/ID logis; validasi unit melalui REST internal |
| Sequence login, pengaduan, tracking publik, klaim | Kontrak OpenAPI terpisah per service dan smoke/integration scenarios |
| State machine tiket dan barang | Validasi transisi eksplisit dalam domain service dan append-only history |
| Sitemap: beranda, dashboard pengguna, admin/petugas | Route React dijaga berdasarkan peran; halaman mengikuti sitemap proposal |
| Context/container/deployment; Nginx, satu host, Compose, volume, pg_dump | Satu deployment Compose; hanya Nginx publik, data dan upload pada volume |

## Kebutuhan nonfungsional

| ID | Target proposal | Rencana pemenuhan |
| --- | --- | --- |
| NFR-01 | 95% request <2 detik pada 20 pengguna serentak | Uji beban sederhana dan pencatatan hasil |
| NFR-02 | bcrypt cost 12, JWT, RBAC, validasi input/file | Hash password, guard gateway dan ownership check service, validasi DTO/Pydantic |
| NFR-03 | ≥80% tugas berhasil oleh ≥10 responden | Usability test; laporkan hasil aktual |
| NFR-04 | Chrome/Edge/Firefox terbaru; responsif mulai 360 px | Uji lintas browser dan viewport |
| NFR-05 | History immutable; ticket counter atomik | DB privileges append-only dan transaksi counter |
| NFR-06 | Satu perintah Compose; OpenAPI | Dokumentasi dan uji pemasangan lokal |
| NFR-07 | Endpoint publik tanpa data pribadi | DTO respons publik terbatas dan uji privasi |
| NFR-08 | Backup database harian | Job `pg_dump` dan prosedur uji restore |

Keamanan detail proposal: access JWT 30 menit, refresh token 7 hari; file JPG/PNG maksimal 5 MB dan nama UUID; endpoint publik rate limit 30 req/menit/IP; komunikasi internal memakai `X-Internal-Key`; CORS hanya domain frontend; hanya Nginx membuka port eksternal; rahasia tidak masuk repositori. HTTPS berlaku pada deployment ber-domain; untuk lokal pengembangan, TLS terminasi menjadi tanggung jawab Nginx saat domain tersedia.

## Keputusan Gateway

Proposal mengizinkan Express atau NestJS, tetapi blueprint container, tabel tanggung jawab (port 3000), dan WBS secara spesifik menuliskan Express. Permintaan implementasi meminta teknologi konsisten dengan Auth Service NestJS. Keputusan implementasi: **NestJS untuk API Gateway**. Ini memakai runtime Node yang sama dan menyelaraskan framework, validasi, struktur modul, serta pola guard dengan Auth Service; jumlah service, kontrak REST, port 3000, dan tanggung jawab gateway tetap. Ini adalah pilihan dari alternatif yang proposal izinkan, dengan penyimpangan dari blueprint rinci Express yang dicatat terang-terangan.

## Batasan dan hal yang perlu diselesaikan saat kontrak desain

1. Proposal menyebut endpoint per kelompok, bukan path, skema payload, pagination, dan status kode per operasi; OpenAPI lengkap harus diturunkan dari FR/state sebelum frontend dibangun.
2. Registrasi terbuka versus verifikasi email/NIM/NIP tidak ditentukan. Jangan menganggap integrasi SSO atau direktori akademik; itu di luar ruang lingkup.
3. **Keputusan implementasi 11 Desember 2026:** refresh token dirotasi per pemakaian; satu baris sesi per login disimpan di `auth_schema.sessions`; logout dan perubahan role/status mencabut sesi; Gateway memvalidasi sesi serta role/unit terhadap Auth Service pada setiap request terautentikasi. Access token 30 menit dan refresh 7 hari. Tabel sesi tersedia; lifecycle refresh/logout/revocation diuji melalui API Gateway.
4. Kategori, prioritas, lokasi gedung/ruangan, jam kerja, unit resmi, dan SLA nyata perlu data validasi; prototipe dapat memakai seed simulasi yang jelas diberi label.
5. Proposal menyebut kode lacak tanpa login tetapi mewajibkan autentikasi pada activity pembuatan pengaduan; laporan barang tidak ditetapkan tegas apakah memerlukan login. Implementasi mengikuti flow pengaduan terautentikasi dan mengharuskan akun untuk klaim; kebijakan pelaporan barang anonim perlu ditetapkan sebelum kontrak final.
6. Statistik menyebut rata-rata waktu penyelesaian/SLA dan ekspor, tetapi sumber nilai SLA dan format ekspor tidak ditentukan. Gunakan durasi aktual antara cap waktu status dan ekspor CSV sederhana setelah kontrak disepakati; jangan klaim SLA kampus resmi.
7. Ada jadwal proposal 2 Nov 2026–22 Jan 2027. Per tanggal audit 29 Nov 2026, milestone awal M1 (13 Nov) dan M2 (27 Nov) telah lewat pada baseline; status deliverable aktual dicatat di `november-audit.md` dan `november-progress.md`.

## Di luar ruang lingkup

Sistem akademik (KRS/KHS/e-learning/presensi), integrasi sistem internal kampus tanpa akses resmi, aplikasi mobile native, IoT/perangkat keras, penanganan fisik oleh tim pengembang, pembayaran/keuangan, operasional resmi tanpa persetujuan, serta AI tingkat lanjut tidak dibangun.

## Dokumen desain dan keterlacakan

Deliverable desain November dipisah agar dapat ditinjau dan diteruskan ke implementasi: [arsitektur dan alur](design-architecture.md), [ERD migration aktual](erd.md), [kontrak API](api-contract.md)/[OpenAPI](openapi.yaml), [RBAC](rbac-matrix.md), serta [sitemap, wireframe, dan spesifikasi mockup](ui-ux-design.md). Status aktual dan keputusan tertunda ada di [audit November](november-audit.md) dan [progres November](november-progress.md). Path API, design tokens, dan akses role yang tidak ditetapkan eksplisit oleh proposal ditandai sebagai rancangan atau pending, bukan keputusan operasional.

