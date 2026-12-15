DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM lost_found_schema.claim_messages WHERE author_id IS NULL) THEN
        RAISE EXCEPTION 'Refusing rollback: system-authored claim messages have no user actor';
    END IF;
END $$;
ALTER TABLE lost_found_schema.claim_messages ALTER COLUMN author_id SET NOT NULL;
