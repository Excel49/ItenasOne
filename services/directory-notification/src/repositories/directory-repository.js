import { pool } from '../db/pool.js';

const unitColumns = 'id, nama, pic_nama, kontak_email, kontak_telp';
const facilityColumns = 'id, nama, jenis, gedung, lantai, deskripsi_lokasi, jam_operasional, unit_id';

export const directoryRepository = {
  async listUnits({ limit, offset }) {
    const result = await pool.query(`SELECT ${unitColumns} FROM directory_notification_schema.service_units ORDER BY nama, id LIMIT $1 OFFSET $2`, [limit, offset]);
    return result.rows;
  },
  async getUnit(id) {
    const result = await pool.query(`SELECT ${unitColumns} FROM directory_notification_schema.service_units WHERE id=$1`, [id]);
    return result.rows[0] ?? null;
  },
  async unitExists(id) {
    const result = await pool.query('SELECT 1 FROM directory_notification_schema.service_units WHERE id=$1', [id]);
    return result.rowCount === 1;
  },
  async createUnit(body) {
    const result = await pool.query(
      `INSERT INTO directory_notification_schema.service_units(nama,pic_nama,kontak_email,kontak_telp) VALUES($1,$2,$3,$4) RETURNING ${unitColumns}`,
      [body.nama, body.pic_nama ?? null, body.kontak_email || null, body.kontak_telp ?? null],
    );
    return result.rows[0];
  },
  async updateUnit(id, body) {
    const fields = ['nama', 'pic_nama', 'kontak_email', 'kontak_telp'].filter((key) => body[key] !== undefined);
    if (!fields.length) return this.getUnit(id);
    const values = fields.map((key) => key === 'kontak_email' && body[key] === '' ? null : body[key]);
    values.push(id);
    const assignments = fields.map((key, index) => `${key}=$${index + 1}`).join(',');
    const result = await pool.query(`UPDATE directory_notification_schema.service_units SET ${assignments} WHERE id=$${values.length} RETURNING ${unitColumns}`, values);
    return result.rows[0] ?? null;
  },
  async deleteUnit(id) {
    const result = await pool.query('DELETE FROM directory_notification_schema.service_units WHERE id=$1 RETURNING id', [id]);
    return Boolean(result.rowCount);
  },
  async listFacilities({ q, unitId, limit, offset }) {
    const clauses = [];
    const values = [];
    if (q) {
      values.push(`%${q}%`);
      clauses.push(`(f.nama ILIKE $${values.length} OR f.jenis ILIKE $${values.length} OR f.gedung ILIKE $${values.length})`);
    }
    if (unitId) {
      values.push(unitId);
      clauses.push(`f.unit_id=$${values.length}`);
    }
    values.push(limit, offset);
    const where = clauses.length ? `WHERE ${clauses.join(' AND ')}` : '';
    const result = await pool.query(
      `SELECT f.${facilityColumns.split(', ').join(', f.')}, u.nama AS unit_nama
       FROM directory_notification_schema.facilities f
       JOIN directory_notification_schema.service_units u ON u.id=f.unit_id
       ${where} ORDER BY f.nama, f.id LIMIT $${values.length - 1} OFFSET $${values.length}`,
      values,
    );
    return result.rows;
  },
  async getFacility(id) {
    const result = await pool.query(
      `SELECT f.${facilityColumns.split(', ').join(', f.')}, u.nama AS unit_nama
       FROM directory_notification_schema.facilities f JOIN directory_notification_schema.service_units u ON u.id=f.unit_id WHERE f.id=$1`, [id],
    );
    if (!result.rows[0]) return null;
    const guides = await pool.query('SELECT id, facility_id, judul, langkah FROM directory_notification_schema.service_guides WHERE facility_id=$1 ORDER BY judul, id', [id]);
    return { ...result.rows[0], guides: guides.rows };
  },
  async createFacility(body) {
    const result = await pool.query(
      `INSERT INTO directory_notification_schema.facilities(nama,jenis,gedung,lantai,deskripsi_lokasi,jam_operasional,unit_id)
       VALUES($1,$2,$3,$4,$5,$6,$7) RETURNING ${facilityColumns}`,
      [body.nama, body.jenis, body.gedung, body.lantai ?? null, body.deskripsi_lokasi, body.jam_operasional ?? null, body.unit_id],
    );
    return result.rows[0];
  },
  async updateFacility(id, body) {
    const fields = ['nama', 'jenis', 'gedung', 'lantai', 'deskripsi_lokasi', 'jam_operasional', 'unit_id'].filter((key) => body[key] !== undefined);
    const values = fields.map((key) => body[key]);
    values.push(id);
    const assignments = fields.map((key, index) => `${key}=$${index + 1}`).join(',');
    const result = await pool.query(`UPDATE directory_notification_schema.facilities SET ${assignments} WHERE id=$${values.length} RETURNING ${facilityColumns}`, values);
    return result.rows[0] ?? null;
  },
  async deleteFacility(id) {
    const result = await pool.query('DELETE FROM directory_notification_schema.facilities WHERE id=$1 RETURNING id', [id]);
    return Boolean(result.rowCount);
  },
  async listGuides(facilityId) {
    const result = await pool.query('SELECT id, facility_id, judul, langkah FROM directory_notification_schema.service_guides WHERE facility_id=$1 ORDER BY judul, id', [facilityId]);
    return result.rows;
  },
  async createGuide(facilityId, body) {
    const result = await pool.query(
      'INSERT INTO directory_notification_schema.service_guides(facility_id,judul,langkah) VALUES($1,$2,$3) RETURNING id,facility_id,judul,langkah',
      [facilityId, body.judul, body.langkah],
    );
    return result.rows[0];
  },
};
