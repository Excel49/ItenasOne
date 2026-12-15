CREATE TABLE IF NOT EXISTS directory_notification_schema.campus_buildings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  nama varchar(180) NOT NULL UNIQUE,
  nomor varchar(40) UNIQUE,
  deskripsi text,
  kontak varchar(500),
  foto_url text,
  source_url text,
  verification_status varchar(24) NOT NULL DEFAULT 'NEEDS_REVIEW' CHECK (verification_status IN ('VERIFIED','NEEDS_REVIEW')),
  latitude numeric(10,7),
  longitude numeric(10,7),
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK ((latitude IS NULL) = (longitude IS NULL)),
  CHECK (latitude IS NULL OR (latitude BETWEEN -90 AND 90 AND longitude BETWEEN -180 AND 180))
);

CREATE TABLE IF NOT EXISTS directory_notification_schema.faculties (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  kode varchar(20) NOT NULL UNIQUE,
  nama varchar(180) NOT NULL UNIQUE,
  deskripsi text,
  kontak varchar(500),
  foto_url text,
  source_url text,
  verification_status varchar(24) NOT NULL DEFAULT 'NEEDS_REVIEW' CHECK (verification_status IN ('VERIFIED','NEEDS_REVIEW')),
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS directory_notification_schema.study_programs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  faculty_id uuid NOT NULL REFERENCES directory_notification_schema.faculties(id) ON UPDATE RESTRICT ON DELETE RESTRICT,
  building_id uuid REFERENCES directory_notification_schema.campus_buildings(id) ON UPDATE RESTRICT ON DELETE RESTRICT,
  nama varchar(180) NOT NULL,
  jenjang varchar(20) NOT NULL CHECK (jenjang IN ('S1','S2','S3','OTHER')),
  deskripsi text,
  kontak varchar(500),
  foto_url text,
  source_url text,
  verification_status varchar(24) NOT NULL DEFAULT 'NEEDS_REVIEW' CHECK (verification_status IN ('VERIFIED','NEEDS_REVIEW')),
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(faculty_id, nama, jenjang)
);

CREATE TABLE IF NOT EXISTS directory_notification_schema.laboratories (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  study_program_id uuid REFERENCES directory_notification_schema.study_programs(id) ON UPDATE RESTRICT ON DELETE RESTRICT,
  building_id uuid REFERENCES directory_notification_schema.campus_buildings(id) ON UPDATE RESTRICT ON DELETE RESTRICT,
  nama varchar(200) NOT NULL,
  jenis varchar(24) NOT NULL CHECK (jenis IN ('LABORATORIUM','STUDIO','WORKSHOP','LAINNYA')),
  deskripsi text,
  kontak varchar(500),
  foto_url text,
  source_url text,
  verification_status varchar(24) NOT NULL DEFAULT 'NEEDS_REVIEW' CHECK (verification_status IN ('VERIFIED','NEEDS_REVIEW')),
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(study_program_id, nama)
);

ALTER TABLE directory_notification_schema.facilities
  ALTER COLUMN unit_id DROP NOT NULL,
  ADD COLUMN IF NOT EXISTS building_id uuid REFERENCES directory_notification_schema.campus_buildings(id) ON UPDATE RESTRICT ON DELETE RESTRICT,
  ADD COLUMN IF NOT EXISTS faculty_id uuid REFERENCES directory_notification_schema.faculties(id) ON UPDATE RESTRICT ON DELETE RESTRICT,
  ADD COLUMN IF NOT EXISTS study_program_id uuid REFERENCES directory_notification_schema.study_programs(id) ON UPDATE RESTRICT ON DELETE RESTRICT,
  ADD COLUMN IF NOT EXISTS foto_url text,
  ADD COLUMN IF NOT EXISTS kontak varchar(500),
  ADD COLUMN IF NOT EXISTS source_url text,
  ADD COLUMN IF NOT EXISTS verification_status varchar(24) NOT NULL DEFAULT 'NEEDS_REVIEW' CHECK (verification_status IN ('VERIFIED','NEEDS_REVIEW')),
  ADD COLUMN IF NOT EXISTS is_active boolean NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS latitude numeric(10,7),
  ADD COLUMN IF NOT EXISTS longitude numeric(10,7),
  ADD COLUMN IF NOT EXISTS updated_at timestamptz NOT NULL DEFAULT now();

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conrelid='directory_notification_schema.facilities'::regclass AND conname='facilities_coordinates_check') THEN
    ALTER TABLE directory_notification_schema.facilities ADD CONSTRAINT facilities_coordinates_check CHECK ((latitude IS NULL) = (longitude IS NULL) AND (latitude IS NULL OR (latitude BETWEEN -90 AND 90 AND longitude BETWEEN -180 AND 180)));
  END IF;
END $$;

ALTER TABLE directory_notification_schema.service_units ADD COLUMN IF NOT EXISTS is_active boolean NOT NULL DEFAULT true;

CREATE INDEX IF NOT EXISTS study_programs_faculty_idx ON directory_notification_schema.study_programs(faculty_id,nama);
CREATE INDEX IF NOT EXISTS study_programs_building_idx ON directory_notification_schema.study_programs(building_id) WHERE building_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS laboratories_program_idx ON directory_notification_schema.laboratories(study_program_id) WHERE study_program_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS laboratories_building_idx ON directory_notification_schema.laboratories(building_id) WHERE building_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS facilities_building_idx ON directory_notification_schema.facilities(building_id) WHERE building_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS facilities_faculty_idx ON directory_notification_schema.facilities(faculty_id) WHERE faculty_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS facilities_program_idx ON directory_notification_schema.facilities(study_program_id) WHERE study_program_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS facilities_active_name_idx ON directory_notification_schema.facilities(nama) WHERE is_active;

-- Existing demo rows remain in place but disappear from public reads after official data is seeded.
UPDATE directory_notification_schema.facilities SET is_active=false WHERE nama ILIKE 'DEMO%';
UPDATE directory_notification_schema.service_units SET is_active=false WHERE nama ILIKE 'DEMO%';

