import { Platform } from 'react-native';
import {
  ExerciseType,
  type Permission,
  type RecordResult,
  type RecordType,
  SdkAvailabilityStatus,
  getGrantedPermissions,
  getSdkStatus,
  initialize,
  openHealthConnectSettings,
  readRecords,
  requestPermission,
} from 'react-native-health-connect';

import { shiftDays, todayWIB, toWIBDate, wibToISO } from '@/utils/date';

/**
 * Baca Health Connect di HP, lalu susun jadi kiriman per hari dan per sesi
 * untuk POST /api/health-connect/sync.
 *
 * Jalurnya: jam Huawei -> Huawei Health -> cloud Huawei -> Health Sync ->
 * Health Connect. Health Connect cuma menyimpan data di perangkat, jadi
 * backend tidak bisa membacanya sendiri: app ini yang membaca dan mengirim.
 *
 * Yang dibaca CUMA tulisan Health Sync (SUMBER). HP Android 14 ke atas bisa
 * mencatat langkahnya sendiri ke Health Connect; dijumlahkan bersama angka
 * jam, langkah yang sama terhitung dua kali.
 */
export const SUMBER = 'nl.appyhapps.healthsync';

const IZIN: Permission[] = [
  { accessType: 'read', recordType: 'Steps' },
  { accessType: 'read', recordType: 'ActiveCaloriesBurned' },
  { accessType: 'read', recordType: 'TotalCaloriesBurned' },
  { accessType: 'read', recordType: 'ExerciseSession' },
  { accessType: 'read', recordType: 'Distance' },
  { accessType: 'read', recordType: 'HeartRate' },
  { accessType: 'read', recordType: 'ElevationGained' },
];

/** Hari ke belakang yang dibaca untuk langkah dan kalori: data Health Sync bisa telat beberapa jam. */
const HARI_HARIAN = 8;
/** Hari ke belakang untuk sesi olahraga, sedikit lebih jauh karena sesinya jarang. */
const HARI_SESI = 14;
/** Kelonggaran rentang sesi saat mencocokkan record di dalamnya. */
const KELONGGARAN_MS = 60_000;

export type StatusHealthConnect = 'tidak-ada' | 'perlu-izin' | 'tersambung';

let siap: Promise<boolean> | null = null;

const pastikanSiap = async (): Promise<boolean> => {
  if (Platform.OS !== 'android') return false;
  siap ??= (async () => {
    const status = await getSdkStatus();
    if (status !== SdkAvailabilityStatus.SDK_AVAILABLE) return false;
    return initialize();
  })().catch(() => false);
  const hasil = await siap;
  if (!hasil) siap = null;
  return hasil;
};

export const statusHealthConnect = async (): Promise<StatusHealthConnect> => {
  if (!(await pastikanSiap())) return 'tidak-ada';
  const diberi = await getGrantedPermissions();
  const punya = (jenis: RecordType) =>
    diberi.some((p) => 'recordType' in p && p.recordType === jenis && p.accessType === 'read');
  return punya('Steps') && punya('ExerciseSession') ? 'tersambung' : 'perlu-izin';
};

/** Membuka dialog izin Health Connect. Mengembalikan status sesudahnya. */
export const mintaIzin = async (): Promise<StatusHealthConnect> => {
  if (!(await pastikanSiap())) return 'tidak-ada';
  await requestPermission(IZIN);
  return statusHealthConnect();
};

export const bukaPengaturan = (): void => {
  openHealthConnectSettings();
};

const bacaSemua = async <T extends RecordType>(
  jenis: T,
  dari: string,
  sampai: string,
): Promise<RecordResult<T>[]> => {
  const hasil: RecordResult<T>[] = [];
  let pageToken: string | undefined;
  do {
    const r = await readRecords(jenis, {
      timeRangeFilter: { operator: 'between', startTime: dari, endTime: sampai },
      dataOriginFilter: [SUMBER],
      pageSize: 5000,
      ...(pageToken ? { pageToken } : {}),
    });
    hasil.push(...r.records);
    pageToken = r.pageToken || undefined;
  } while (pageToken);
  return hasil;
};

/** Nama konstanta jenis olahraga, mis. 56 -> RUNNING. Backend memetakannya ke library. */
const NAMA_JENIS = new Map<number, string>(
  Object.entries(ExerciseType).map(([nama, nomor]) => [nomor, nama]),
);

export interface HariKirim {
  date: string;
  steps?: number;
  active_kcal?: number;
}

export interface SesiKirim {
  record_id: string;
  exercise: string;
  title?: string;
  started_at: string;
  ended_at: string;
  active_kcal?: number;
  distance_km?: number;
  avg_hr?: number;
  max_hr?: number;
  avg_cadence?: number;
  step_count?: number;
  elevation_gain_m?: number;
}

export interface Kiriman {
  days: HariKirim[];
  workouts: SesiKirim[];
}

interface Rentang {
  startTime: string;
  endTime: string;
}

const diDalam = (r: Rentang, sesi: Rentang): boolean =>
  Date.parse(r.startTime) >= Date.parse(sesi.startTime) - KELONGGARAN_MS &&
  Date.parse(r.endTime) <= Date.parse(sesi.endTime) + KELONGGARAN_MS;

const tambah = (peta: Map<string, number>, kunci: string, n: number) =>
  peta.set(kunci, (peta.get(kunci) ?? 0) + n);

/**
 * Membaca Health Connect dan menyusun kirimannya.
 *
 * Kalori aktif harian = aktif per menit + aktif sesi. Health Sync tidak
 * menulis kalori aktif per menit SELAMA olahraga; kalori aktif sesinya
 * ditulis sebagai "Total calories" di rentang sesi (lari 24 Nov 2026: 177,
 * sama dengan angka aktif Huawei, total Huawei 248). Record Total yang di
 * luar sesi (angka harian, arti belum jelas) diabaikan.
 */
export const susunKiriman = async (): Promise<Kiriman> => {
  const sekarang = new Date().toISOString();
  const hariIni = todayWIB();
  const awalHarian = wibToISO(shiftDays(hariIni, -(HARI_HARIAN - 1)), '00:00');
  const awalSesi = wibToISO(shiftDays(hariIni, -(HARI_SESI - 1)), '00:00');

  const [langkah, aktif, total, sesi, jarak, detak, tanjakan] = await Promise.all([
    bacaSemua('Steps', awalSesi, sekarang),
    bacaSemua('ActiveCaloriesBurned', awalHarian, sekarang),
    bacaSemua('TotalCaloriesBurned', awalSesi, sekarang),
    bacaSemua('ExerciseSession', awalSesi, sekarang),
    bacaSemua('Distance', awalSesi, sekarang),
    bacaSemua('HeartRate', awalSesi, sekarang),
    bacaSemua('ElevationGained', awalSesi, sekarang),
  ]);

  const tanggalMulai = (r: Rentang) => toWIBDate(new Date(r.startTime));
  const batasHarian = shiftDays(hariIni, -(HARI_HARIAN - 1));

  const langkahHarian = new Map<string, number>();
  for (const r of langkah) {
    const t = tanggalMulai(r);
    if (t >= batasHarian) tambah(langkahHarian, t, r.count);
  }

  const aktifHarian = new Map<string, number>();
  for (const r of aktif) tambah(aktifHarian, tanggalMulai(r), r.energy.inKilocalories);

  const workouts: SesiKirim[] = [];
  for (const s of sesi) {
    const id = s.metadata?.id;
    if (!id) continue;

    const dalam = <T extends Rentang>(daftar: T[]) => daftar.filter((r) => diDalam(r, s));
    const aktifSesi =
      dalam(total).reduce((n, r) => n + r.energy.inKilocalories, 0) +
      dalam(aktif).reduce((n, r) => n + r.energy.inKilocalories, 0);
    const adaKalori = dalam(total).length + dalam(aktif).length > 0;

    // Aktif sesi masuk kalori aktif harian, karena per menitnya bolong di sini.
    const tanggal = tanggalMulai(s);
    if (tanggal >= batasHarian) {
      tambah(
        aktifHarian,
        tanggal,
        dalam(total).reduce((n, r) => n + r.energy.inKilocalories, 0),
      );
    }

    const menit = (Date.parse(s.endTime) - Date.parse(s.startTime)) / 60_000;
    const km = dalam(jarak).reduce((n, r) => n + r.distance.inKilometers, 0);
    const langkahSesi = dalam(langkah).reduce((n, r) => n + r.count, 0);
    const naik = dalam(tanjakan).reduce((n, r) => n + r.elevation.inMeters, 0);
    const bpm = detak
      .flatMap((r) => r.samples)
      .filter((x) => {
        const t = Date.parse(x.time);
        return t >= Date.parse(s.startTime) && t <= Date.parse(s.endTime);
      })
      .map((x) => x.beatsPerMinute);

    workouts.push({
      record_id: id,
      exercise: NAMA_JENIS.get(s.exerciseType) ?? 'OTHER_WORKOUT',
      ...(s.title ? { title: s.title } : {}),
      started_at: new Date(s.startTime).toISOString(),
      ended_at: new Date(s.endTime).toISOString(),
      ...(adaKalori ? { active_kcal: Math.round(aktifSesi) } : {}),
      ...(km > 0 ? { distance_km: Math.round(km * 1000) / 1000 } : {}),
      ...(bpm.length > 0
        ? {
            avg_hr: Math.round(bpm.reduce((a, b) => a + b, 0) / bpm.length),
            max_hr: Math.max(...bpm),
          }
        : {}),
      // Kadens dari langkah dibagi menit, cara Huawei menampilkannya
      // (lari 24 Nov: 4.743 langkah / 45,05 menit = 105).
      ...(langkahSesi > 0 && menit > 0
        ? { step_count: langkahSesi, avg_cadence: Math.round(langkahSesi / menit) }
        : {}),
      ...(naik > 0 ? { elevation_gain_m: Math.round(naik) } : {}),
    });
  }

  const tanggal = new Set([...langkahHarian.keys(), ...aktifHarian.keys()]);
  const days: HariKirim[] = [...tanggal]
    .filter((t) => t >= batasHarian && t <= hariIni)
    .sort()
    .map((date) => ({
      date,
      ...(langkahHarian.has(date) ? { steps: Math.round(langkahHarian.get(date) ?? 0) } : {}),
      ...(aktifHarian.has(date) ? { active_kcal: Math.round(aktifHarian.get(date) ?? 0) } : {}),
    }));

  return { days, workouts };
};
