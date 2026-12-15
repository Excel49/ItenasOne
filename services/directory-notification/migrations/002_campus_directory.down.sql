DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM directory_notification_schema.campus_buildings)
    OR EXISTS (SELECT 1 FROM directory_notification_schema.faculties)
    OR EXISTS (SELECT 1 FROM directory_notification_schema.study_programs)
    OR EXISTS (SELECT 1 FROM directory_notification_schema.laboratories)
    OR EXISTS (SELECT 1 FROM directory_notification_schema.facilities WHERE is_active=false)
    OR EXISTS (SELECT 1 FROM directory_notification_schema.service_units WHERE is_active=false)
    OR EXISTS (SELECT 1 FROM directory_notification_schema.facilities WHERE building_id IS NOT NULL OR faculty_id IS NOT NULL OR study_program_id IS NOT NULL OR foto_url IS NOT NULL OR kontak IS NOT NULL OR source_url IS NOT NULL OR latitude IS NOT NULL OR longitude IS NOT NULL)
  THEN RAISE EXCEPTION 'Cannot roll back campus directory migration while directory data is present'; END IF;
END $$;
ALTER TABLE directory_notification_schema.facilities DROP CONSTRAINT IF EXISTS facilities_coordinates_check;
DROP INDEX IF EXISTS directory_notification_schema.facilities_active_name_idx;
DROP INDEX IF EXISTS directory_notification_schema.facilities_program_idx;
DROP INDEX IF EXISTS directory_notification_schema.facilities_faculty_idx;
DROP INDEX IF EXISTS directory_notification_schema.facilities_building_idx;
DROP INDEX IF EXISTS directory_notification_schema.laboratories_building_idx;
DROP INDEX IF EXISTS directory_notification_schema.laboratories_program_idx;
DROP INDEX IF EXISTS directory_notification_schema.study_programs_building_idx;
DROP INDEX IF EXISTS directory_notification_schema.study_programs_faculty_idx;
ALTER TABLE directory_notification_schema.facilities DROP COLUMN building_id, DROP COLUMN faculty_id, DROP COLUMN study_program_id, DROP COLUMN foto_url, DROP COLUMN kontak, DROP COLUMN source_url, DROP COLUMN verification_status, DROP COLUMN is_active, DROP COLUMN latitude, DROP COLUMN longitude, DROP COLUMN updated_at;
ALTER TABLE directory_notification_schema.service_units DROP COLUMN is_active;
DROP TABLE directory_notification_schema.laboratories;
DROP TABLE directory_notification_schema.study_programs;
DROP TABLE directory_notification_schema.faculties;
DROP TABLE directory_notification_schema.campus_buildings;
