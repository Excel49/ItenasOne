ALTER TABLE lost_found_schema.claim_messages ALTER COLUMN author_id DROP NOT NULL;
UPDATE lost_found_schema.claim_messages
SET author_id=NULL
WHERE author_role='ADM' AND author_name='ITENAS ONE'
  AND message='Verifikasi lama perlu dilanjutkan melalui alur penitipan resmi. Petugas harus mengonfirmasi barang sudah diterima sebelum klaim dapat disetujui.';
