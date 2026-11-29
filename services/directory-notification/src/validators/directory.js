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
  unit_id: z.string().uuid(),
}).strict();

export const facilityUpdateSchema = facilityCreateSchema.partial().refine((body) => Object.keys(body).length > 0, 'At least one field must be provided');

export const guideCreateSchema = z.object({
  judul: z.string().trim().min(1).max(200),
  langkah: z.string().trim().min(1).max(20000),
}).strict();

export const notificationCreateSchema = z.object({
  recipient_id: z.string().uuid(),
  tipe: z.string().trim().min(1).max(80),
  judul: z.string().trim().min(1).max(200),
  pesan: z.string().trim().min(1).max(10000),
  ref_type: optionalText(80),
  ref_id: z.string().uuid().nullable().optional(),
}).strict();
