import { pool } from '../db/pool.js';

const resources = {
  buildings: { table: 'campus_buildings', columns: ['nama','nomor','deskripsi','kontak','foto_url','source_url','verification_status','latitude','longitude','is_active'] },
  faculties: { table: 'faculties', columns: ['kode','nama','deskripsi','kontak','foto_url','source_url','verification_status','is_active'] },
  programs: { table: 'study_programs', columns: ['faculty_id','building_id','nama','jenjang','deskripsi','kontak','foto_url','source_url','verification_status','is_active'] },
  laboratories: { table: 'laboratories', columns: ['study_program_id','building_id','nama','jenis','deskripsi','kontak','foto_url','source_url','verification_status','is_active'] },
};
const schema = 'directory_notification_schema';

export const catalogRepository = {
  async list(resource, { includeInactive = false, facultyId, programId, buildingId } = {}) {
    const { table } = resources[resource];
    const values = [];
    const clauses = [];
    if (!includeInactive) clauses.push('entry.is_active=true');
    const filter = (column, value) => { if (value) { values.push(value); clauses.push(`entry.${column}=$${values.length}`); } };
    if (resource === 'programs') filter('faculty_id', facultyId);
    if (resource === 'laboratories') { filter('building_id', buildingId); filter('study_program_id', programId); }
    const joins = resource === 'programs'
      ? `JOIN ${schema}.faculties f ON f.id=entry.faculty_id LEFT JOIN ${schema}.campus_buildings b ON b.id=entry.building_id`
      : resource === 'laboratories'
        ? `LEFT JOIN ${schema}.study_programs p ON p.id=entry.study_program_id LEFT JOIN ${schema}.faculties f ON f.id=p.faculty_id LEFT JOIN ${schema}.campus_buildings b ON b.id=entry.building_id`
        : '';
    const extras = resource === 'programs' ? ', f.nama AS faculty_nama, b.nama AS building_nama'
      : resource === 'laboratories' ? ', p.nama AS program_nama, f.nama AS faculty_nama, b.nama AS building_nama' : '';
    const where = clauses.length ? `WHERE ${clauses.join(' AND ')}` : '';
    const result = await pool.query(`SELECT entry.*${extras} FROM ${schema}.${table} entry ${joins} ${where} ORDER BY entry.nama, entry.id`, values);
    return result.rows;
  },
  async get(resource, id) {
    const { table } = resources[resource];
    const result = await pool.query(`SELECT * FROM ${schema}.${table} WHERE id=$1`, [id]);
    return result.rows[0] ?? null;
  },
  async create(resource, body) {
    const { table, columns } = resources[resource];
    const fields = columns.filter((field) => body[field] !== undefined);
    const values = fields.map((field) => body[field] === '' ? null : body[field]);
    const params = values.map((_, index) => `$${index + 1}`);
    const result = await pool.query(`INSERT INTO ${schema}.${table}(${fields.join(',')}) VALUES(${params.join(',')}) RETURNING *`, values);
    return result.rows[0];
  },
  async update(resource, id, body) {
    const { table, columns } = resources[resource];
    const fields = columns.filter((field) => body[field] !== undefined);
    if (!fields.length) return this.get(resource, id);
    const values = fields.map((field) => body[field] === '' ? null : body[field]);
    const set = fields.map((field, index) => `${field}=$${index + 1}`).join(',');
    values.push(id);
    const result = await pool.query(`UPDATE ${schema}.${table} SET ${set},updated_at=now() WHERE id=$${values.length} RETURNING *`, values);
    return result.rows[0] ?? null;
  },
  async remove(resource, id) {
    const { table } = resources[resource];
    const result = await pool.query(`DELETE FROM ${schema}.${table} WHERE id=$1 RETURNING id`, [id]);
    return Boolean(result.rowCount);
  },
};

export const catalogResourceNames = Object.keys(resources);
