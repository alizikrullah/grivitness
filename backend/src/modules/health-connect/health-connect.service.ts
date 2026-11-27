import { forUser } from '../../data/scoped.js';
import { unitOfWork } from '../../data/unit-of-work.js';
import { loadUserMetrics } from '../../data/user-metrics.js';
import { jakartaDate, todayInJakarta } from '../../utils/daily-key.js';
import { logger } from '../../utils/logger.js';
import * as deviceEnergyService from '../device-energy/device-energy.service.js';
import * as stepsService from '../steps/steps.service.js';
import * as workoutsService from '../workouts/workouts.service.js';
import type { CreateWorkoutDto } from '../workouts/workouts.validation.js';
import {
  type CatatanAda,
  cariCatatanSama,
  detikSesi,
  labelJenis,
  namaLibraryUntuk,
  perluMenungguKalori,
  totalDariAktif,
} from './health-connect-sync.js';
import type { SesiSyncDto, SyncDto } from './health-connect.validation.js';

/** Keterangan perangkat di device_energy_logs untuk angka dari sinkron. */
const SUMBER_ENERGI = 'Jam (Health Connect)';

export interface SyncResult {
  steps_written: number;
  energy_written: number;
  workouts_created: number;
  /** Sudah ada catatan manual atau foto di jam yang sama. */
  workouts_duplicate: number;
  /** Kalori jamnya belum ditulis Health Sync, dicoba lagi sinkron berikutnya. */
  workouts_waiting: number;
  /** Tanpa kalori jam dan tanpa padanan library, tidak ada dasar menghitungnya. */
  workouts_skipped: number;
}

/**
 * Menyimpan isi Health Connect satu kali sinkron.
 *
 * Langkah dan kalori aktif jam ditimpa per hari: pemiliknya memutuskan
 * keduanya ikut angka jam. Hari yang angkanya tidak berubah tidak ditulis.
 * Sesi olahraga dibuat sekali per record Health Connect, terekam jam, dengan
 * kalori TOTAL = aktif jam + istirahat versi jam (cara jam Huawei). Sesi yang
 * sudah dicatat manual atau lewat foto di jam yang sama dilewati.
 *
 * Sinkron tidak menyentuh streak: streak dihitung dari user yang mencatat,
 * bukan dari app yang dibuka.
 */
export const sync = async (
  userId: string,
  data: SyncDto,
  sekarang: Date = new Date(),
): Promise<SyncResult> => {
  const hariIni = todayInJakarta();
  const repo = forUser(userId);
  const hari = data.days.filter((d) => d.date <= hariIni);
  const tanggal = hari.map((d) => d.date);

  const [metrics, langkahAda, energiAda] = await Promise.all([
    loadUserMetrics(userId),
    tanggal.length > 0
      ? repo.list('step_logs', { filter: { logged_at: { _in: tanggal } }, limit: -1 })
      : Promise.resolve([]),
    tanggal.length > 0
      ? repo.list('device_energy_logs', { filter: { logged_at: { _in: tanggal } }, limit: -1 })
      : Promise.resolve([]),
  ]);

  const tulis: Promise<unknown>[] = [];
  let langkahDitulis = 0;
  let energiDitulis = 0;

  for (const d of hari) {
    if (d.steps !== undefined) {
      const ada = langkahAda.find((l) => l.logged_at === d.date) ?? null;
      if (ada?.steps !== d.steps) {
        langkahDitulis += 1;
        tulis.push(stepsService.saveFromDevice(userId, d.date, d.steps, ada, metrics));
      }
    }

    // Tanpa BMR kalori aktif tidak bisa diubah jadi total, sama seperti
    // isian manual; ditunggu sampai profil dan berat terisi.
    if (d.active_kcal !== undefined && metrics.bmr !== null) {
      const ada = energiAda.find((e) => e.logged_at === d.date);
      // Isian total manual (active_kcal null) ikut tertimpa: angka jam menang.
      if (ada?.active_kcal !== d.active_kcal) {
        energiDitulis += 1;
        tulis.push(
          deviceEnergyService.save(
            userId,
            { active_kcal: d.active_kcal, source: SUMBER_ENERGI, logged_at: d.date },
            { catatStreak: false },
          ),
        );
      }
    }
  }

  await Promise.all(tulis);

  const hasil = await simpanSesi(userId, data.workouts, metrics.bmr, sekarang);

  return { steps_written: langkahDitulis, energy_written: energiDitulis, ...hasil };
};

const simpanSesi = async (
  userId: string,
  sesiList: SesiSyncDto[],
  bmr: number | null,
  sekarang: Date,
): Promise<Omit<SyncResult, 'steps_written' | 'energy_written'>> => {
  const hasil = {
    workouts_created: 0,
    workouts_duplicate: 0,
    workouts_waiting: 0,
    workouts_skipped: 0,
  };
  if (sesiList.length === 0) return hasil;

  const repo = forUser(userId);
  const tanggalSesi = [...new Set(sesiList.map((s) => jakartaDate(s.started_at)))];

  const [sudah, catatanAda, library] = await Promise.all([
    repo.list('health_connect_imports', {
      filter: { record_id: { _in: sesiList.map((s) => s.record_id) } },
      fields: ['record_id'],
      limit: -1,
    }),
    repo.list('workout_logs', {
      filter: { logged_at: { _in: tanggalSesi } },
      fields: [
        'id',
        'workout_library_id',
        'workout_name',
        'duration_minutes',
        'duration_seconds',
        'started_at',
        'logged_at',
      ],
      limit: -1,
    }),
    workoutsService.getLibrary({}),
  ]);

  const diproses = new Set(sudah.map((s) => s.record_id));
  const pembanding = (c: CatatanAda & { logged_at: string }) => ({
    id: c.id,
    workout_library_id: c.workout_library_id,
    workout_name: c.workout_name,
    duration_minutes: c.duration_minutes,
    duration_seconds: c.duration_seconds,
    started_at: c.started_at,
    logged_at: c.logged_at,
  });
  const catatan = catatanAda.map(pembanding);

  // Berurutan, bukan paralel: sesi yang baru dibuat ikut jadi pembanding sesi
  // berikutnya di kiriman yang sama.
  const urut = [...sesiList].sort((a, b) => Date.parse(a.started_at) - Date.parse(b.started_at));

  for (const s of urut) {
    if (diproses.has(s.record_id)) continue;
    diproses.add(s.record_id);

    const tanggal = jakartaDate(s.started_at);
    const namaLib = namaLibraryUntuk(s.exercise);
    const lib = namaLib === null ? null : (library.find((l) => l.name === namaLib) ?? null);
    const nama = lib?.name ?? labelJenis(s.exercise, s.title);

    const sama = cariCatatanSama(
      s,
      lib?.id ?? null,
      nama,
      catatan.filter((c) => c.logged_at === tanggal),
    );

    if (sama) {
      await repo.create('health_connect_imports', {
        record_id: s.record_id,
        user_key: `${userId}:${s.record_id}`,
        outcome: 'DUPLICATE',
        workout_log_id: sama.id,
        started_at: s.started_at,
      });
      hasil.workouts_duplicate += 1;
      continue;
    }

    if (perluMenungguKalori(s, sekarang)) {
      hasil.workouts_waiting += 1;
      continue;
    }

    if (s.active_kcal === undefined && lib === null) {
      hasil.workouts_skipped += 1;
      continue;
    }

    const detik = detikSesi(s);
    const dto: CreateWorkoutDto = {
      ...(lib ? { workout_library_id: lib.id } : { workout_name: nama }),
      duration_seconds: detik,
      ...(s.active_kcal !== undefined
        ? { calories_burned: totalDariAktif(s.active_kcal, bmr, detik) }
        : {}),
      tracked_by_device: true,
      ...(s.distance_km !== undefined && s.distance_km > 0 ? { distance_km: s.distance_km } : {}),
      ...(s.avg_hr !== undefined ? { avg_hr: s.avg_hr } : {}),
      ...(s.max_hr !== undefined ? { max_hr: s.max_hr } : {}),
      ...(s.avg_cadence !== undefined ? { avg_cadence: s.avg_cadence } : {}),
      ...(s.step_count !== undefined ? { step_count: s.step_count } : {}),
      ...(s.elevation_gain_m !== undefined ? { elevation_gain_m: s.elevation_gain_m } : {}),
      started_at: s.started_at,
      logged_at: tanggal,
    };

    try {
      const log = await unitOfWork(async (tx) => {
        const dibuat = await workoutsService.create(userId, dto, { tx, catatStreak: false });
        await forUser(userId, tx).create('health_connect_imports', {
          record_id: s.record_id,
          user_key: `${userId}:${s.record_id}`,
          outcome: 'CREATED',
          workout_log_id: dibuat.id,
          started_at: s.started_at,
        });
        return dibuat;
      });
      catatan.push(pembanding(log));
      hasil.workouts_created += 1;
    } catch (err) {
      // Satu sesi yang gagal (mis. sinkron lain menyimpannya lebih dulu) tidak
      // boleh menggagalkan sesi lain; yang gagal dicoba lagi sinkron berikutnya.
      logger.warn({ err, recordId: s.record_id }, 'health-connect: sesi gagal disimpan');
      hasil.workouts_skipped += 1;
    }
  }

  return hasil;
};
