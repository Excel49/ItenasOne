CREATE TABLE directory_notification_schema.service_units (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    nama varchar(160) NOT NULL,
    pic_nama varchar(160),
    kontak_email varchar(254),
    kontak_telp varchar(40)
);

CREATE TABLE directory_notification_schema.facilities (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    nama varchar(180) NOT NULL,
    jenis varchar(120) NOT NULL,
    gedung varchar(120) NOT NULL,
    lantai varchar(40),
    deskripsi_lokasi text NOT NULL,
    jam_operasional varchar(240),
    unit_id uuid NOT NULL REFERENCES directory_notification_schema.service_units(id) ON UPDATE RESTRICT ON DELETE RESTRICT
);

CREATE TABLE directory_notification_schema.service_guides (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    facility_id uuid NOT NULL REFERENCES directory_notification_schema.facilities(id) ON UPDATE RESTRICT ON DELETE RESTRICT,
    judul varchar(200) NOT NULL,
    langkah text NOT NULL
);

CREATE TABLE directory_notification_schema.notifications (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    recipient_id uuid NOT NULL,
    tipe varchar(80) NOT NULL,
    judul varchar(200) NOT NULL,
    pesan text NOT NULL,
    ref_type varchar(80),
    ref_id uuid,
    is_read boolean NOT NULL DEFAULT false,
    created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX facilities_unit_idx ON directory_notification_schema.facilities(unit_id);
CREATE INDEX service_guides_facility_idx ON directory_notification_schema.service_guides(facility_id);
CREATE INDEX notifications_recipient_created_idx ON directory_notification_schema.notifications(recipient_id, created_at DESC);
CREATE INDEX notifications_unread_idx ON directory_notification_schema.notifications(recipient_id, created_at DESC) WHERE is_read = false;

