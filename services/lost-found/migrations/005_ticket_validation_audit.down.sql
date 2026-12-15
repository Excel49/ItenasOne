DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM lost_found_schema.claims WHERE ticket_validated_at IS NOT NULL OR ticket_validated_by IS NOT NULL) THEN
        RAISE EXCEPTION 'Refusing rollback: ticket validation audit exists';
    END IF;
END $$;
ALTER TABLE lost_found_schema.claims DROP COLUMN ticket_validated_by,DROP COLUMN ticket_validated_at;
