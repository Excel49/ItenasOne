# Rancangan UI/UX ITENAS ONE — Wireframe dan Spesifikasi Mockup

Status: **Wireframe dan spesifikasi mockup low-fidelity tersedia di dokumen ini. File Figma tidak tersedia dan tidak dibuat pada sesi ini.** Spesifikasi disusun agar dapat dipindahkan ke frame Figma setelah ada review visual. Sitemap mengikuti proposal Bab III §3.7; flow dashboard admin/petugas mengikuti scope yang sama.

## Prinsip dan design tokens awal

Tokens berikut adalah baseline prototipe, bukan klaim warna resmi/brand guideline Itenas. Konfirmasi brand, logo, dan font dengan pemilik sebelum produksi.

| Token | Nilai awal | Penggunaan |
| --- | --- | --- |
| `color.brand.900` | `#17324D` | Header/sidebar, teks utama di panel gelap |
| `color.brand.700` | `#245B83` | Tombol utama, link aktif |
| `color.accent.500` | `#E6A23C` | CTA sekunder, indikator perhatian |
| `color.surface` | `#FFFFFF` | Kartu dan form |
| `color.canvas` | `#F4F7FA` | Latar halaman |
| `color.text` | `#1F2937` | Body text |
| `color.muted` | `#64748B` | Label/helper |
| `color.success / warning / danger` | `#16845B / #A66300 / #B42318` | Status dan validasi; selalu disertai teks/icon |
| Font | Inter (fallback: system sans-serif) | Judul dan body |
| Grid/spacer | 8 px base; content max-width 1200 px | Spacing konsisten |
| Radius | 8 px input, 12 px card | Bentuk komponen |

## Sitemap rancangan

```mermaid
flowchart TD
  Home[Beranda] --> Login[Login / Registrasi]
  Home --> Directory[Direktori layanan & fasilitas]
  Home --> Track[Pelacakan publik]
  Home --> Lost[Lost & Found]
  Login --> UserDash[Dashboard pengguna]
  UserDash --> Complaint[Pengaduan]
  Complaint --> NewComplaint[Form pengaduan]
  Complaint --> TicketDetail[Detail / timeline tiket]
  UserDash --> Claims[Klaim saya]
  Lost --> ItemDetail[Detail barang]
  ItemDetail --> Claim[Form klaim]
  UserDash --> Notifications[Notifikasi]
  UserDash --> Profile[Profil]
  Login --> StaffDash[Dashboard ADM / PTG]
  StaffDash --> Queue[Antrean pengaduan]
  StaffDash --> LFManage[Pengelolaan Lost & Found]
  StaffDash --> DirectoryManage[Kelola direktori]
  StaffDash --> UserManage[Kelola akun & peran ADM]
  StaffDash --> Stats[Statistik / ekspor]
```

## Wireframe low-fidelity

### 1. Beranda

```text
┌──────────────────────────────────────────────────────────────────────┐
│ ITENAS ONE       Beranda  Layanan⌄  Direktori  Lacak      Masuk     │
├──────────────────────────────────────────────────────────────────────┤
│ Layanan nonakademik kampus dalam satu tempat                         │
│ [ Buat pengaduan ]  [ Cari barang ]  [ Jelajahi direktori ]          │
│                                                                      │
│ Lacak laporan: [ nomor/kode pelacakan________________ ] [ Lacak ]   │
│                                                                      │
│ Layanan utama                 Informasi fasilitas                    │
│ [ Pengaduan fasilitas ]       [ Cari fasilitas/unit____________ ]   │
│ [ Barang hilang/temuan ]      [ Direktori ]                          │
└──────────────────────────────────────────────────────────────────────┘
```

Alur utama: pilih layanan atau masukkan kode lacak. Pada layar kecil navigasi menjadi menu ringkas, CTA bertumpuk vertikal, dan pencarian selebar viewport.

### 2. Login / registrasi

```text
┌───────────────────────────────┬──────────────────────────────────────┐
│ ITENAS ONE                    │ Masuk ke layanan                     │
│ Portal layanan nonakademik    │ NIM/NIP [________________________]   │
│                               │ Kata sandi [____________________] 👁 │
│                               │ [ Masuk ]                            │
│                               │ Belum punya akun? [Registrasi]       │
│                               │ Bantuan/error tampil dekat field     │
└───────────────────────────────┴──────────────────────────────────────┘
```

Registrasi mengikuti field yang tersedia pada Auth source: NIM/NIP, nama, email, kata sandi. Role default MHS ditampilkan sebagai keterangan; user tidak memilih role. Registrasi mandiri DSN belum diputuskan.

### 3. Direktori layanan/fasilitas

```text
┌──────────────────────────────────────────────────────────────────────┐
│ Header + breadcrumbs: Beranda / Direktori                            │
│ Direktori fasilitas [Cari nama, gedung, unit____________________]    │
│ Filter jenis [Semua⌄]  gedung [Semua⌄]  unit [Semua⌄]               │
│ ┌──────────────────────────┐  ┌──────────────────────────┐         │
│ │ Nama fasilitas            │  │ Nama fasilitas            │         │
│ │ Jenis · Gedung · Lantai   │  │ Jenis · Gedung · Lantai   │         │
│ │ Ringkasan lokasi          │  │ Ringkasan lokasi          │         │
│ │ [Detail & panduan]        │  │ [Detail & panduan]        │         │
│ └──────────────────────────┘  └──────────────────────────┘         │
└──────────────────────────────────────────────────────────────────────┘
```

### 4. Pengaduan fasilitas

```text
┌───────────────────────┬──────────────────────────────────────────────┐
│ Dashboard pengguna    │ Pengaduan fasilitas                          │
│ Ringkasan             │ [Buat pengaduan] [Laporan saya]               │
│ Pengaduan             │ Filter status [Semua⌄]                       │
│ Lost & Found          │ ┌No. tiket──Masalah──Lokasi──Status──Waktu┐  │
│ Notifikasi            │ │ ITN-…      …         …        …       … │  │
│ Profil                │ └─────────────────────────────────────────┘  │
└───────────────────────┴──────────────────────────────────────────────┘
```

Daftar hanya milik pengguna. DSN menggunakan layout setelah matriks peran disetujui; saat ini jangan tampilkan menu yang belum diizinkan.

### 5. Form pengaduan

```text
┌──────────────────────────────────────────────────────────────────────┐
│ Breadcrumb / Pengaduan baru                 Langkah 1 dari 1          │
│ Kategori [Pilih kategori⌄]    Prioritas [ditetapkan/ditinjau]        │
│ Judul [__________________________________________________________]   │
│ Gedung [________________]       Ruangan (opsional) [_____________]  │
│ Deskripsi [______________________________________________________]  │
│            [_____________________________________________________]  │
│ Foto JPG/PNG maksimal 5 MB [Pilih file]                              │
│ [Kembali]                                               [Kirim laporan]│
└──────────────────────────────────────────────────────────────────────┘
```

Field mengikuti schema service/migration. Upload belum tersedia di API aktual; wireframe memperlihatkan kebutuhan proposal, bukan fitur yang sudah berjalan. Prioritas serta pilihan kategori harus berasal dari data service, bukan asumsi di UI.

### 6. Lost & Found

```text
┌──────────────────────────────────────────────────────────────────────┐
│ Lost & Found        [Cari barang___________________] [Lapor barang]*│
│ [Hilang] [Temuan]  Kategori⌄  Lokasi⌄  Tanggal dari—sampai           │
│ ┌──────────────┐ ┌──────────────┐ ┌──────────────┐                  │
│ │ Foto         │ │ Foto         │ │ Foto         │                  │
│ │ Nama barang  │ │ Nama barang  │ │ Nama barang  │                  │
│ │ Hilang/Temuan│ │ Hilang/Temuan│ │ Hilang/Temuan│                  │
│ │ Lokasi/tgl   │ │ Lokasi/tgl   │ │ Lokasi/tgl   │                  │
│ │ [Lihat detail]││ [Lihat detail]││ [Lihat detail]│                  │
│ └──────────────┘ └──────────────┘ └──────────────┘                  │
└──────────────────────────────────────────────────────────────────────┘
```

`*` CTA pelaporan dan klaim ditampilkan hanya setelah keputusan kebijakan anonim/auth selesai. Source saat ini hanya mendukung pencarian dan detail.

### 7. Detail dan pelacakan laporan

```text
┌──────────────────────────────────────────────────────────────────────┐
│ Pelacakan laporan                   Tiket ITN-… / status: Diproses   │
│ Lokasi/jenis ringkas yang aman untuk publik (tanpa identitas)         │
│ Timeline                                                              │
│ ● Diterima       27 Nov, 10:15                                        │
│ │ Catatan publik bila tersedia                                        │
│ ● Diverifikasi   27 Nov, 13:40                                        │
│ ● Diproses       28 Nov, 08:20                                        │
│ [Masukkan kode lain]                                                  │
└──────────────────────────────────────────────────────────────────────┘
```

Pelacakan publik menyembunyikan NIM/NIP, kontak, bukti/lampiran, catatan internal, dan identitas petugas sesuai prinsip privasi proposal.

### 8. Dashboard admin/petugas

```text
┌───────────────────────┬──────────────────────────────────────────────┐
│ ITENAS ONE            │ Dashboard pengelola                          │
│ Ringkasan             │ [Baru] [Menunggu] [Diproses] [Selesai]       │
│ Antrean pengaduan     │ Laporan terbaru / tindakan yang perlu        │
│ Lost & Found          │ ┌ID────Jenis────Status────Unit────Aksi─────┐ │
│ Direktori (ADM)       │ │ …                                          │ │
│ Pengguna (ADM)        │ └───────────────────────────────────────────┘ │
│ Statistik             │ Grafik kategori/status (ADM; akses lain TBD) │
└───────────────────────┴──────────────────────────────────────────────┘
```

Navigasi role-aware: PTG hanya melihat assigned queue setelah unit policy dikonfirmasi; pengelolaan akun/direktori hanya ADM sesuai rancangan saat ini.

### 9. Pengelolaan pengaduan dan Lost & Found

```text
┌───────────────────────┬──────────────────────────────────────────────┐
│ Antrean / filter      │ Detail laporan                               │
│ Status⌄ Unit⌄ Tanggal │ Ringkasan · kategori · lokasi                │
│ ┌ID────Masalah──────┐ │ Lampiran privat [pratinjau terbatas]         │
│ │ ITN-… …           │ │ Timeline append-only                          │
│ │ ITN-… …           │ │ Status [Verifikasi⌄] Catatan [___________]  │
│ └───────────────────┘ │ Unit [Pilih⌄] Petugas [Pilih⌄] [Simpan]     │
│ Tab: Pengaduan | Barang│ Klaim: bukti / keputusan / waktu serah-terima│
└───────────────────────┴──────────────────────────────────────────────┘
```

Kelola pengaduan mengikuti state proposal (verifikasi, tolak, data tambahan, penugasan, update, selesai). Kelola Lost & Found menampilkan laporan, kecocokan aturan, klaim, verifikasi, dan serah-terima. Komponen admin ini adalah rancangan; endpoint mutasi saat ini belum tersedia.

## Spesifikasi mockup untuk dipindahkan ke Figma

- Buat page `01 Foundations`, `02 Public`, `03 User`, `04 Staff`, `05 Components`.
- Frames desktop `1440×1024` dan mobile `390×844`; validasi tambahan minimum 360 px sesuai NFR proposal. Grid desktop 12 kolom (gutter 24 px), mobile 4 kolom (gutter 16 px), margin 24/16 px.
- Komponen reusable: header, responsive nav/drawer, sidebar, breadcrumb, button (primary/secondary/quiet/destructive), input/select/textarea, upload state, filter chip, data table/card, status badge, timeline, toast, empty/loading/error state, pagination.
- Status selalu menyertakan label teks; warna tidak menjadi satu-satunya pembeda. Lampiran menunjukkan nama/ukuran dan status validasi; jangan tampilkan URL storage privat.
- Breakpoint awal: 768 px untuk sidebar menjadi drawer dan tabel menjadi cards; 1024 px untuk grid dashboard. Validasi akhir terhadap browser/viewport pada tahap frontend.
- Prototype flow: Beranda → Login → Dashboard pengguna → Form pengaduan → Konfirmasi nomor/kode lacak → Timeline; Beranda → Lost & Found → Detail → klaim (menunggu auth policy); Admin → antrean → detail → verifikasi/assignment/status; Petugas → assigned item → update tindak lanjut.
- Sebelum menyatakan Figma deliverable: buat frame aktual, tautkan prototype flow, lampirkan tautan file dan versi, kemudian lakukan review oleh stakeholder. Tidak ada akses/artefak Figma yang diverifikasi di audit ini.

## Batasan dan keputusan tertunda

- Palet/logo resmi, font/brand guideline, data foto/fasilitas/unit resmi, copywriting final menunggu validasi.
- Form Lost & Found, data privasi listing, dan tombol klaim menunggu keputusan anonim/autentikasi dan akses DSN.
- Penanganan lampiran bukti internal vs halaman publik wajib ditinjau bersama role/policy sebelum implementasi UI.
- Statistik tidak menampilkan target SLA resmi karena proposal tidak menetapkan nilai SLA kampus.

