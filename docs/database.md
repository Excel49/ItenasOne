# Database ITENAS ONE

Status: Tahap 2 database foundation. The schema is derived from proposal section 3.4 and ERD figures 3.8–3.11 (PDF pages 22–26). The proposal describes types and most attributes inside the ERD images; it does not provide a separate textual data dictionary. Logical cross-service references deliberately have no PostgreSQL foreign keys, as required by the proposal.

Diagram ERD yang diturunkan dari migration aktual tersedia di [erd.md](erd.md). Tidak ada perubahan tabel atau migration pada pekerjaan desain November.

## PostgreSQL and access isolation

- One PostgreSQL 17 instance and database `itenas_one`.
- Schemas: `auth_schema`, `complaint_schema`, `lost_found_schema`, `directory_notification_schema`.
- The Compose port is loopback only: `127.0.0.1:5433` → container `5432` (override with `POSTGRES_PORT`). Service traffic uses an `internal: true` network. A second bridge attaches only to PostgreSQL so a loopback-only published port remains available to host tools; application services will not join that bridge.
- Each schema has a migration owner and a restricted runtime role: `auth_migrator`/`auth_app`, `complaint_migrator`/`complaint_app`, `lost_found_migrator`/`lost_found_app`, `directory_migrator`/`directory_app`.
- Runtime roles receive USAGE only on their own schema and CRUD grants on tables created there. They have no grants on other service schemas. History tables deny UPDATE, DELETE, and TRUNCATE to runtime roles. Migration owners are distinct from runtime users.
- `schema_migrations` is infrastructure metadata in each schema, not a domain entity from the ERD. It records service-specific migration versions.
- Demo account seeds remain separate. Migration 002 provides a separate idempotent official campus directory seed; it preserves and deactivates DEMO facility/unit rows rather than deleting them.

## Tables and relationships

### `auth_schema`

| Table | Attributes and constraints |
| --- | --- |
| `roles` | `id` integer PK identity; `name` varchar(40) NOT NULL UNIQUE. |
| `users` | `id` UUID PK; `nim_nip` varchar(30) NOT NULL UNIQUE; `nama` varchar(160) NOT NULL; `email` varchar(254) NOT NULL UNIQUE; `password_hash` varchar(255) NOT NULL; `role_id` integer NOT NULL FK → `roles.id`; `unit_id` UUID logical reference to `directory_notification_schema.service_units.id`; `status` varchar(30) NOT NULL default `ACTIVE`; `created_at` timestamptz NOT NULL default now(). |

One role has many users. `unit_id` intentionally has no cross-schema FK.

### `complaint_schema`

| Table | Attributes and constraints |
| --- | --- |
| `categories` | `id` integer PK identity; `nama` varchar(120) NOT NULL; `prioritas_default` varchar(30) NOT NULL; `unit_default_id` UUID logical reference to service units. |
| `tickets` | `id` UUID PK; `ticket_no` varchar(32) NOT NULL UNIQUE; `tracking_code` varchar(128) NOT NULL UNIQUE; `reporter_id` UUID logical reference to users; `category_id` integer NOT NULL FK → `categories.id`; `gedung` varchar(120) NOT NULL; `ruangan` varchar(120) nullable; `judul` varchar(200) NOT NULL; `deskripsi` text NOT NULL; `prioritas` varchar(30) NOT NULL; `status` varchar(40) NOT NULL default `Diterima`; `assigned_unit_id` and `assigned_officer_id` UUID logical references; `created_at` timestamptz NOT NULL default now(); `resolved_at` nullable timestamptz. Status is checked against the proposal ticket state list. |
| `ticket_history` | `id` bigint PK identity; `ticket_id` UUID NOT NULL FK → `tickets.id`; `status_lama` varchar(40) nullable for initial state; `status_baru` varchar(40) NOT NULL; `actor_id` UUID logical user reference; `catatan` text nullable; `created_at` timestamptz NOT NULL default now(). Runtime cannot update/delete/truncate. |
| `ticket_attachments` | `id` UUID PK; `ticket_id` UUID NOT NULL FK → `tickets.id`; `file_path` varchar(500) NOT NULL; `mime_type` varchar(100) NOT NULL; `size_bytes` integer NOT NULL and positive; `uploaded_at` timestamptz NOT NULL default now(). |
| `ticket_counters` | `date_key` date PK; `last_seq` integer NOT NULL default 0, range 0–9999. |

One category has many tickets; one ticket has many history rows and attachments. Reporter, assignee unit, and officer are logical cross-schema references. Ticket creation and counter update must share a transaction in Complaint Service.

### `lost_found_schema`

Migration 003 extends the report and claim entities for confirmed custody, messages, and one-time pickup tickets; migrations 004/005 correct system-message actors and record the PTG ticket-validation event. Legacy TEMUAN items enter the receipt queue during migration and are never assumed to be stored already. Reports become claimable only after PTG records official custody.

| Table | Attributes and constraints |
| --- | --- |
| `items` | `id` UUID PK; `item_no` varchar(32) NOT NULL UNIQUE; `tracking_code` varchar(128) NOT NULL UNIQUE; `type` varchar(20) NOT NULL (`HILANG`/`TEMUAN`); `reporter_id` UUID logical user reference; `kategori` varchar(120) NOT NULL; `nama_barang` varchar(200) NOT NULL; `deskripsi` text NOT NULL; `lokasi` varchar(240) NOT NULL; `tanggal_kejadian` date NOT NULL; `foto_path` varchar(500) nullable; `status` varchar(40) NOT NULL default `Dilaporkan` and constrained to proposal item states; `created_at` timestamptz NOT NULL default now(). |
| `item_history` | `id` bigint PK identity; `item_id` UUID NOT NULL FK → `items.id`; `status_lama` varchar(40) nullable; `status_baru` varchar(40) NOT NULL; `actor_id` UUID logical user reference; `catatan` text nullable; `created_at` timestamptz NOT NULL default now(). Runtime cannot update/delete/truncate. |
| `claims` | `id` UUID PK; `item_id` UUID NOT NULL FK → `items.id`; `claimant_id` UUID logical user reference; `deskripsi_bukti` text NOT NULL; `bukti_path` varchar(500) nullable; `status` varchar(40) NOT NULL default `Diajukan`; `verified_by` UUID logical user reference nullable; `verified_at` and `handed_over_at` nullable timestamptz. |
| `item_matches` | `id` UUID PK; `lost_item_id` UUID NOT NULL FK → `items.id`; `found_item_id` UUID NOT NULL FK → `items.id`; `skor` numeric(6,2) NOT NULL; `status` varchar(40) NOT NULL; `created_at` timestamptz NOT NULL default now(); distinct-item and pair-unique constraints. |
| `item_counters` | `date_key` date PK; `last_seq` integer NOT NULL default 0, range 0–9999. |

One item has many history rows and claims. Each match row references two `items` rows. Service logic must ensure `lost_item_id` points to a `HILANG` item and `found_item_id` to a `TEMUAN` item; PostgreSQL cannot express that cross-row rule as a simple FK/check.

### `directory_notification_schema`

| Table | Attributes and constraints |
| --- | --- |
| `service_units` | `id` UUID PK; `nama` varchar(160) NOT NULL; `pic_nama` varchar(160) nullable; `kontak_email` varchar(254) nullable; `kontak_telp` varchar(40) nullable; `is_active` boolean NOT NULL default true. |
| `campus_buildings` | `id` UUID PK; unique `nama` and nullable unique `nomor`; optional description/contact/photo/source; verification state; optional coordinate pair; active flag. |
| `faculties` | `id` UUID PK; unique `kode` and `nama`; optional description/contact/photo/source; verification state and active flag. |
| `study_programs` | `id` UUID PK; `faculty_id` FK; optional `building_id` FK; `nama`; constrained `jenjang`; optional description/contact/photo/source; verification state and active flag; unique faculty/name/level. |
| `laboratories` | `id` UUID PK; optional `study_program_id` and `building_id` FKs; `nama`; constrained `jenis` (LABORATORIUM/STUDIO/WORKSHOP/LAINNYA); optional description/contact/photo/source; verification state and active flag. |
| `facilities` | Existing ID/name/type/location/description/hours plus nullable `unit_id`, `building_id`, `faculty_id`, and `study_program_id` references; optional contact/photo/source/coordinates; verification and active state. Coordinates must be a valid pair. |
| `service_guides` | `id` UUID PK; `facility_id` UUID NOT NULL FK → `facilities.id`; `judul` varchar(200) NOT NULL; `langkah` text NOT NULL. |
| `notifications` | `id` UUID PK; `recipient_id` UUID logical user reference; `tipe` varchar(80) NOT NULL; `judul` varchar(200) NOT NULL; `pesan` text NOT NULL; `ref_type` varchar(80) nullable; `ref_id` UUID nullable; `is_read` boolean NOT NULL default false; `created_at` timestamptz NOT NULL default now(). |

One unit manages many facilities; one facility has many guides. Notification recipient and reference IDs are logical cross-service IDs, not foreign keys.

Migration `services/directory-notification/migrations/002_campus_directory` adds normalized campus records and safe relations. ADM catalog CRUD is available through the Directory API; MHS/DSN/PTG reads are limited to active entries. Data source and verification caveats are documented in `docs/directory-data-sources.md`. Apply the migration before running `python infra/postgres/seed_directory.py`.

## Decisions for unspecified database details

1. **Names:** SQL identifiers use the proposal's ERD names, lower-case snake case. The ERD labels `items.type`; SQL quotes that identifier because `TYPE` is used in PostgreSQL syntax.
2. **Types:** UUID fields use PostgreSQL `uuid` and `gen_random_uuid()` (available in PostgreSQL 17). ERD `int`, `bigint`, `varchar`, `text`, `date`, `numeric`, `boolean`, and `timestamp` are mapped directly to integer/identity, bigint/identity, varchar with practical limits, text, date, numeric(6,2), boolean, and `timestamptz`. `timestamptz` is selected for unambiguous event times.
3. **Nullability:** ERD does not mark optional attributes. Required workflow values are NOT NULL; `ruangan`, contact details, `lantai`, operating hours, item photo, tracking references, resolution/verification/hand-over times, prior status, and notes remain nullable when they may be unknown or not yet applicable. `unit_default_id`, assignee IDs, and `verified_by` are nullable because assignment/verification happens after record creation.
4. **Defaults:** UUIDs use generated UUIDs; created/uploaded times default to `now()`; initial complaint/item statuses follow the proposal; unread notifications default false; counters default zero. User status defaults to `ACTIVE` as an implementation choice. Role IDs are generated; roles use proposal codes.
5. **Lengths and indexes:** VARCHAR lengths are practical validation caps because the ERD only says `varchar`. Indexes support user lookups, ticket/item queues, timeline, category/location/date filters, claim review, notification inbox, and FK columns.
6. **Data not in the ERD:** No refresh-token table, email log, separate location/category lookup table, or cross-service FK is added. Status/category/reference value catalogues beyond the proposal are not seeded.

## Run PostgreSQL and migrations

From the repository root, make a private local `.env` from the template, set distinct strong values for every placeholder, then:

```powershell
docker compose config
docker compose up -d postgres
docker compose ps
python infra/postgres/migrate.py apply
```

Migrations are split by service in `services/<service>/migrations/`. The runner tracks versions in each owning schema, applies each SQL migration and its version row in one transaction, skips already applied versions, and supports rolling back the latest migration for one service. Migrations 002 enforce the proposal's ticket/item number formats:

```powershell
python infra/postgres/migrate.py rollback complaint-ticket
```

Rollback removes only that service's latest migration objects; it does not delete the database or volume. Never use `docker compose down -v` if local database data must be retained.

## HeidiSQL

Create a PostgreSQL session with:

| Setting | Value |
| --- | --- |
| Network type | TCP/IP |
| Hostname / IP | `127.0.0.1` |
| Port | `5433` (or `POSTGRES_PORT` in `.env`) |
| User | `POSTGRES_USER` from `.env` (`itenas_one_admin` by default) |
| Password | `POSTGRES_PASSWORD` from `.env` |
| Database | `POSTGRES_DB` from `.env` (`itenas_one` by default) |

Connect with the database administrator role to inspect all schemas. The runtime service credentials are intentionally limited to one schema each. In HeidiSQL's database tree, expand the database and its **Schemas** node to view the four schemas and migrated tables. The database listener is bound to loopback, not exposed to the LAN.

## Verification commands

```powershell
docker compose exec postgres pg_isready -U itenas_one_admin -d itenas_one
docker compose exec postgres psql -U itenas_one_admin -d itenas_one -c "SELECT schema_name FROM information_schema.schemata WHERE schema_name LIKE '%_schema' ORDER BY 1;"
docker compose exec postgres psql -U itenas_one_admin -d itenas_one -c "SELECT schemaname, tablename FROM pg_tables WHERE schemaname IN ('auth_schema','complaint_schema','lost_found_schema','directory_notification_schema') ORDER BY 1, 2;"
docker compose exec postgres psql -U itenas_one_admin -d itenas_one -c "SELECT table_schema, table_name, constraint_name, constraint_type FROM information_schema.table_constraints WHERE table_schema IN ('auth_schema','complaint_schema','lost_found_schema','directory_notification_schema') ORDER BY 1, 2, 4;"
```

## Hasil verifikasi Tahap 2 yang tercatat

- `docker compose config --quiet`: passed.
- PostgreSQL image `postgres:17-alpine` started successfully; running server reports PostgreSQL 17.12 and Compose health is `healthy`.
- Database `itenas_one` accepts host TCP connections on `127.0.0.1:5433` using the configured administrator credentials. Host-side PostgreSQL protocol authentication was checked with psycopg; HeidiSQL is installed and can use the same verified host/port and credentials from the table above.
- All four requested schemas exist. There are 16 domain tables plus four migration metadata tables, each with a primary key; 10 foreign keys implement only within-service relations.
- Applied migration versions: auth `001_initial`; complaint `001_initial`, `002_ticket_number_format`; Lost & Found `001_initial`, `002_item_number_format`; directory/notification `001_initial`.
- Running migration `apply` a second time completed with no new changes. A fresh empty Docker volume initialized all schemas and migrations; no sample users or operational report rows were created.
- Each runtime role authenticated over TCP, read its own schema's domain table, and had no USAGE privilege on the other three service schemas.
- Complaint and item history roles have SELECT/INSERT but no UPDATE/DELETE/TRUNCATE; detailed privilege checks are included in the final stage report.
- The PostgreSQL container was restarted without removing its volume. After restart the health check passed and all 20 tables and six migration records remained.

The HeidiSQL desktop session itself was not automated; actual host-side PostgreSQL login and query succeeded using the exact TCP endpoint HeidiSQL will use. The GUI fields are listed above. Daily scheduled backup is not part of this database-container increment; it remains listed for the infrastructure work package.

Catatan audit 29 November 2026: bagian ini merekam hasil verifikasi Tahap 2 sebelumnya. Verifikasi ulang container tidak dapat dilakukan pada audit ini karena Docker CLI menerima `permission denied` dari Docker Engine. Tidak ada perubahan database, konfigurasi schema, migration, atau volume pada pekerjaan desain November.

