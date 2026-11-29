# ERD ITENAS ONE

Diagram berikut diturunkan dari `*.up.sql` pada migration saat ini dan dicocokkan dengan ERD proposal Bab III Gambar 3.7–3.11 (PDF halaman 21–26). Nama tabel/kolom dan relasi fisik mengikuti migration aktual. ERD proposal tidak menyediakan kamus data tekstual terpisah; tipe/nullability rinci dicatat di [database.md](database.md).

**Batas penting:** relasi antarschema di bawah tidak digambar sebagai FK. Relasi tersebut adalah UUID logical reference yang divalidasi lewat kontrak/komunikasi service. FK hanya menghubungkan entitas dalam schema pemilik.

## Auth — `auth_schema`

```mermaid
erDiagram
  ROLES ||--o{ USERS : role_id
  ROLES {
    integer id PK
    varchar name UK
  }
  USERS {
    uuid id PK
    varchar nim_nip UK
    varchar nama
    varchar email UK
    varchar password_hash
    integer role_id FK
    uuid unit_id logical
    varchar status
    timestamptz created_at
  }
```

`users.unit_id` mengacu logis ke `directory_notification_schema.service_units.id`.

## Complaint — `complaint_schema`

```mermaid
erDiagram
  CATEGORIES ||--o{ TICKETS : category_id
  TICKETS ||--o{ TICKET_HISTORY : ticket_id
  TICKETS ||--o{ TICKET_ATTACHMENTS : ticket_id
  CATEGORIES {
    integer id PK
    varchar nama
    varchar prioritas_default
    uuid unit_default_id logical
  }
  TICKET_COUNTERS {
    date date_key PK
    integer last_seq
  }
  TICKETS {
    uuid id PK
    varchar ticket_no UK
    varchar tracking_code UK
    uuid reporter_id logical
    integer category_id FK
    varchar gedung
    varchar ruangan nullable
    varchar judul
    text deskripsi
    varchar prioritas
    varchar status
    uuid assigned_unit_id logical
    uuid assigned_officer_id logical
    timestamptz created_at
    timestamptz resolved_at nullable
  }
  TICKET_HISTORY {
    bigint id PK
    uuid ticket_id FK
    varchar status_lama nullable
    varchar status_baru
    uuid actor_id logical
    text catatan nullable
    timestamptz created_at
  }
  TICKET_ATTACHMENTS {
    uuid id PK
    uuid ticket_id FK
    varchar file_path
    varchar mime_type
    integer size_bytes
    timestamptz uploaded_at
  }
```

`unit_default_id`, `reporter_id`, `assigned_unit_id`, `assigned_officer_id`, dan `actor_id` adalah referensi logis, bukan FK.

## Lost & Found — `lost_found_schema`

```mermaid
erDiagram
  ITEMS ||--o{ ITEM_HISTORY : item_id
  ITEMS ||--o{ CLAIMS : item_id
  ITEMS ||--o{ ITEM_MATCHES : lost_item_id
  ITEMS ||--o{ ITEM_MATCHES : found_item_id
  ITEM_COUNTERS {
    date date_key PK
    integer last_seq
  }
  ITEMS {
    uuid id PK
    varchar item_no UK
    varchar tracking_code UK
    varchar type
    uuid reporter_id logical
    varchar kategori
    varchar nama_barang
    text deskripsi
    varchar lokasi
    date tanggal_kejadian
    varchar foto_path nullable
    varchar status
    timestamptz created_at
  }
  ITEM_HISTORY {
    bigint id PK
    uuid item_id FK
    varchar status_lama nullable
    varchar status_baru
    uuid actor_id logical
    text catatan nullable
    timestamptz created_at
  }
  CLAIMS {
    uuid id PK
    uuid item_id FK
    uuid claimant_id logical
    text deskripsi_bukti
    varchar bukti_path nullable
    varchar status
    uuid verified_by logical nullable
    timestamptz verified_at nullable
    timestamptz handed_over_at nullable
  }
  ITEM_MATCHES {
    uuid id PK
    uuid lost_item_id FK
    uuid found_item_id FK
    numeric skor
    varchar status
    timestamptz created_at
  }
```

`reporter_id`, `actor_id`, `claimant_id`, dan `verified_by` adalah referensi logis. Validasi bahwa `lost_item_id` menunjuk item `HILANG` dan `found_item_id` menunjuk `TEMUAN` merupakan aturan service, bukan FK/check sederhana.

## Directory & Notification — `directory_notification_schema`

```mermaid
erDiagram
  SERVICE_UNITS ||--o{ FACILITIES : unit_id
  FACILITIES ||--o{ SERVICE_GUIDES : facility_id
  SERVICE_UNITS {
    uuid id PK
    varchar nama
    varchar pic_nama nullable
    varchar kontak_email nullable
    varchar kontak_telp nullable
  }
  FACILITIES {
    uuid id PK
    varchar nama
    varchar jenis
    varchar gedung
    varchar lantai nullable
    text deskripsi_lokasi
    varchar jam_operasional nullable
    uuid unit_id FK
  }
  SERVICE_GUIDES {
    uuid id PK
    uuid facility_id FK
    varchar judul
    text langkah
  }
  NOTIFICATIONS {
    uuid id PK
    uuid recipient_id logical
    varchar tipe
    varchar judul
    text pesan
    varchar ref_type nullable
    uuid ref_id nullable
    boolean is_read
    timestamptz created_at
  }
```

`notifications.recipient_id` dan `ref_id` adalah referensi logis.

## Pemetaan status dan cakupan

Migration berisi empat tabel metadata `schema_migrations` (satu per schema) di luar entitas domain ERD. Tidak ada perubahan skema atau migration pada deliverable M2 ini. Diagram adalah dokumentasi struktur migration sekarang, bukan klaim bahwa semua use case yang memakai tabel tersebut telah tersedia di API.

