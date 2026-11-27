import { z } from 'zod';

import { dateString } from '../../utils/query.js';

/**
 * Isi Health Connect satu kali sinkron, sudah dijumlahkan mobile per hari WIB.
 *
 * Mobile yang membaca Health Connect (data itu cuma ada di HP). Yang dikirim
 * angka jadi per hari dan per sesi, bukan record per menit: ribuan record
 * langkah per hari tidak perlu menyeberang jaringan.
 */

const hari = z.object({
  date: dateString,
  /** Jumlah langkah jam hari itu. */
  steps: z.number().int().min(0).max(200_000, 'Jumlah langkah tidak masuk akal').optional(),
  /**
   * Kalori AKTIF jam hari itu: aktif per menit ditambah aktif sesi olahraga
   * (Health Sync menulis yang kedua sebagai "Total calories" di rentang sesi).
   */
  active_kcal: z.number().int().min(0).max(10_000, 'Kalori aktif tidak masuk akal').optional(),
});

const waktu = z.iso.datetime({ offset: true, message: 'Waktu harus timestamp ISO 8601' });

const sesi = z
  .object({
    /** metadata.id ExerciseSessionRecord, kunci anti-dobel. */
    record_id: z.string().trim().min(1).max(255),
    /** Nama konstanta jenis olahraga Health Connect, mis. RUNNING. */
    exercise: z.string().trim().min(1).max(64),
    title: z.string().trim().max(255).optional(),
    started_at: waktu,
    ended_at: waktu,
    /** Kalori aktif jam selama sesi. Kosong kalau Health Sync belum menulisnya. */
    active_kcal: z.number().int().min(0).max(20_000).optional(),
    distance_km: z.number().min(0).max(1000).optional(),
    avg_hr: z.number().int().min(30).max(250).optional(),
    max_hr: z.number().int().min(30).max(250).optional(),
    avg_cadence: z.number().int().min(0).max(400).optional(),
    step_count: z.number().int().min(0).max(200_000).optional(),
    elevation_gain_m: z.number().int().min(0).max(10_000).optional(),
  })
  .refine((s) => Date.parse(s.ended_at) > Date.parse(s.started_at), {
    message: 'Sesi harus selesai sesudah mulai',
    path: ['ended_at'],
  })
  .refine((s) => Date.parse(s.ended_at) - Date.parse(s.started_at) <= 24 * 3_600_000, {
    message: 'Sesi lebih dari 24 jam tidak masuk akal',
    path: ['ended_at'],
  });

export const SyncSchema = z.object({
  days: z.array(hari).max(45).default([]),
  workouts: z.array(sesi).max(100).default([]),
});

export type SyncDto = z.infer<typeof SyncSchema>;
export type SesiSyncDto = SyncDto['workouts'][number];
