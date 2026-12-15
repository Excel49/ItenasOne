import { z } from 'zod';

const optionalText = (max) => z.string().trim().max(max).nullable().optional();

export const unitCreateSchema = z.object({
  nama: z.string().trim().min(1).max(160),
  pic_nama: optionalText(160),
  kontak_email: z.union([z.string().trim().email().max(254), z.literal(''), z.null()]).optional(),
  kontak_telp: optionalText(40),
}).strict();

export const unitUpdateSchema = unitCreateSchema.partial().refine((body) => Object.keys(body).length > 0, 'At least one field must be provided');

export const facilityCreateSchema = z.object({
  nama: z.string().trim().min(1).max(180),
  jenis: z.string().trim().min(1).max(120),
  gedung: z.string().trim().min(1).max(120),
  lantai: optionalText(40),
  deskripsi_lokasi: z.string().trim().min(1).max(10000),
  jam_operasional: optionalText(240),
  unit_id: z.string().uuid().nullable().optional(),
  building_id: z.string().uuid().nullable().optional(),
  faculty_id: z.string().uuid().nullable().optional(),
  study_program_id: z.string().uuid().nullable().optional(),
  foto_url: optionalText(2000),
  kontak: optionalText(500),
  source_url: optionalText(2000),
  verification_status: z.enum(['VERIFIED','NEEDS_REVIEW']).optional(),
  latitude: z.coerce.number().min(-90).max(90).nullable().optional(),
  longitude: z.coerce.number().min(-180).max(180).nullable().optional(),
  is_active: z.boolean().optional(),
}).strict();

export const facilityUpdateSchema = facilityCreateSchema.partial().refine((body) => Object.keys(body).length > 0, 'At least one field must be provided');

export const guideCreateSchema = z.object({
  judul: z.string().trim().min(1).max(200),
  langkah: z.string().trim().min(1).max(20000),
}).strict();

const commonCatalog = {
  nama: z.string().trim().min(1).max(200),
  deskripsi: optionalText(10000),
  kontak: optionalText(500),
  foto_url: z.union([z.string().url().max(2000), z.literal(''), z.null()]).optional(),
  source_url: z.union([z.string().url().max(2000), z.literal(''), z.null()]).optional(),
  verification_status: z.enum(['VERIFIED','NEEDS_REVIEW']).optional(),
  is_active: z.boolean().optional(),
};

export const catalogSchemas = {
  buildings: z.object({ ...commonCatalog, nama: commonCatalog.nama.max(180), nomor: optionalText(40), latitude: z.coerce.number().min(-90).max(90).nullable().optional(), longitude: z.coerce.number().min(-180).max(180).nullable().optional() }).strict(),
  faculties: z.object({ ...commonCatalog, nama: commonCatalog.nama.max(180), kode: z.string().trim().min(2).max(20) }).strict(),
  programs: z.object({ ...commonCatalog, nama: commonCatalog.nama.max(180), faculty_id: z.string().uuid(), building_id: z.string().uuid().nullable().optional(), jenjang: z.enum(['S1','S2','S3','OTHER']) }).strict(),
  laboratories: z.object({ ...commonCatalog, nama: commonCatalog.nama, study_program_id: z.string().uuid().nullable().optional(), building_id: z.string().uuid().nullable().optional(), jenis: z.enum(['LABORATORIUM','STUDIO','WORKSHOP','LAINNYA']) }).strict(),
};

export const notificationCreateSchema = z.object({
  recipient_id: z.string().uuid(),
  tipe: z.string().trim().min(1).max(80),
  judul: z.string().trim().min(1).max(200),
  pesan: z.string().trim().min(1).max(10000),
  ref_type: optionalText(80),
  ref_id: z.string().uuid().nullable().optional(),
}).strict();
