DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM lost_found_schema.claim_messages)
       OR EXISTS (SELECT 1 FROM lost_found_schema.claims WHERE ticket_code IS NOT NULL OR pickup_officer_id IS NOT NULL OR (claim_no IS NOT NULL AND claim_no NOT LIKE 'CLM-LEGACY-%'))
       OR EXISTS (SELECT 1 FROM lost_found_schema.items WHERE deposited_at IS NOT NULL OR custody_mode IS NOT NULL) THEN
        RAISE EXCEPTION 'Refusing rollback: new Lost & Found workflow data exists; preserve it and roll forward instead';
    END IF;
END $$;

DROP TABLE lost_found_schema.claim_messages;
DROP INDEX lost_found_schema.pickup_claims_officer_idx;
DROP INDEX lost_found_schema.found_custody_queue_idx;
ALTER TABLE lost_found_schema.claims
    DROP COLUMN rejection_reason,
    DROP COLUMN awaiting_legacy_custody,
    DROP COLUMN identity_verified_at,
    DROP COLUMN handover_by,
    DROP COLUMN ticket_used_at,
    DROP COLUMN ticket_issued_at,
    DROP COLUMN ticket_code,
    DROP COLUMN pickup_officer_id,
    DROP COLUMN pickup_location,
    DROP COLUMN claimant_nim_nip_snapshot,
    DROP COLUMN claimant_name_snapshot,
    DROP COLUMN claim_no;
ALTER TABLE lost_found_schema.items
    DROP CONSTRAINT items_status_check,
    DROP CONSTRAINT items_custody_mode_check,
    DROP COLUMN deposited_at,
    DROP COLUMN deposited_by,
    DROP COLUMN storage_location,
    DROP COLUMN reported_storage_location,
    DROP COLUMN reported_staff_name,
    DROP COLUMN custody_mode,
    DROP COLUMN waktu_penemuan,
    DROP COLUMN kondisi_barang;
UPDATE lost_found_schema.claims SET status=CASE status WHEN 'Disetujui' THEN 'Diverifikasi' WHEN 'Diambil' THEN 'Diserahkan' ELSE status END;
UPDATE lost_found_schema.items SET status=CASE status WHEN 'Menunggu Pengambilan' THEN 'Dilaporkan' WHEN 'Diamankan Pelapor' THEN 'Dilaporkan' WHEN 'Dititipkan' THEN 'Dilaporkan' WHEN 'Perlu Informasi' THEN 'Klaim Diajukan' WHEN 'Disetujui' THEN 'Klaim Diverifikasi' WHEN 'Siap Diambil' THEN 'Klaim Diverifikasi' WHEN 'Diambil' THEN 'Diserahkan' ELSE status END;
ALTER TABLE lost_found_schema.items ADD CONSTRAINT items_status_check CHECK (status IN ('Dilaporkan','Dicocokkan','Klaim Diajukan','Klaim Diverifikasi','Diserahkan','Ditutup'));
