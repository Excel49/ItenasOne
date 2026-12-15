ALTER TABLE lost_found_schema.claims
    ADD COLUMN ticket_validated_at timestamptz,
    ADD COLUMN ticket_validated_by uuid;
