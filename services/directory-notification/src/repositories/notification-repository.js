import { pool } from '../db/pool.js';

export const notificationRepository = {
  async list(recipientId, limit, offset) {
    const result = await pool.query(
      `SELECT id, recipient_id, tipe, judul, pesan, ref_type, ref_id, is_read, created_at
       FROM directory_notification_schema.notifications WHERE recipient_id=$1 ORDER BY created_at DESC LIMIT $2 OFFSET $3`,
      [recipientId, limit, offset],
    );
    return result.rows;
  },
  async markRead(id, recipientId) {
    const result = await pool.query(
      `UPDATE directory_notification_schema.notifications SET is_read=true WHERE id=$1 AND recipient_id=$2
       RETURNING id, recipient_id, tipe, judul, pesan, ref_type, ref_id, is_read, created_at`,
      [id, recipientId],
    );
    return result.rows[0] ?? null;
  },
  async create(body) {
    const result = await pool.query(
      `INSERT INTO directory_notification_schema.notifications(recipient_id,tipe,judul,pesan,ref_type,ref_id)
       VALUES($1,$2,$3,$4,$5,$6) RETURNING id,recipient_id,tipe,judul,pesan,ref_type,ref_id,is_read,created_at`,
      [body.recipient_id, body.tipe, body.judul, body.pesan, body.ref_type ?? null, body.ref_id ?? null],
    );
    return result.rows[0];
  },
};
