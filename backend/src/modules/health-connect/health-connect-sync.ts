import { istirahatJam } from '../../utils/calories.js';

/**
 * Aturan sinkron Health Connect yang murni, tanpa Directus. Diuji di
 * health-connect-sync.test.ts.
 *
 * Jalurnya: jam Huawei -> Huawei Health -> cloud Huawei -> Health Sync ->
 * Health Connect di HP -> app GriviTness membaca dan mengirim ke sini. Health
 * Connect cuma ada di perangkat, jadi backend tidak bisa membacanya sendiri.
 */

/**
 * Jenis olahraga Health Connect (nama konstanta ExerciseSessionRecord) ke nama
 * baris workout_library. Jenis yang tidak ada di sini tetap disimpan dengan
 * namanya sendiri, tanpa library.
 */
const JENIS_KE_LIBRARY: Record<string, string> = {
  RUNNING: 'Lari',
  RUNNING_TREADMILL: 'Lari',
  WALKING: 'Jalan',
  HIKING: 'Mendaki',
  SWIMMING_POOL: 'Renang',
  SWIMMING_OPEN_WATER: 'Renang',
  BIKING: 'Bersepeda Santai',
  BIKING_STATIONARY: 'Bersepeda Santai',
  STAIR_CLIMBING: 'Naik Tangga',
  STAIR_CLIMBING_MACHINE: 'Naik Tangga',
  HIGH_INTENSITY_INTERVAL_TRAINING: 'HIIT',
  STRENGTH_TRAINING: 'Angkat Beban Ringan',
  WEIGHTLIFTING: 'Angkat Beban Ringan',
  YOGA: 'Yoga',
  PILATES: 'Pilates',
  STRETCHING: 'Peregangan',
  SOCCER: 'Sepak Bola',
  BASKETBALL: 'Basket',
  BADMINTON: 'Bulu Tangkis',
  TABLE_TENNIS: 'Tenis Meja',
  VOLLEYBALL: 'Voli',
  TENNIS: 'Tenis',
  ROCK_CLIMBING: 'Panjat Tebing',
  MARTIAL_ARTS: 'Bela Diri',
  DANCING: 'Menari',
};

export const namaLibraryUntuk = (jenis: string): string | null => JENIS_KE_LIBRARY[jenis] ?? null;

/** Nama tampilan untuk jenis yang tidak ada di library. */
export const labelJenis = (jenis: string, judul: string | null | undefined): string => {
  const j = judul?.trim();
  if (j) return j.slice(0, 255);
  const kata = jenis.toLowerCase().replace(/_/g, ' ').trim();
  return kata ? kata.charAt(0).toUpperCase() + kata.slice(1) : 'Olahraga dari jam';
};

/** Sesi Health Connect seperti dikirim mobile, cukup untuk aturan di sini. */
export interface SesiJam {
  started_at: string;
  ended_at: string;
  active_kcal?: number;
}

/** Catatan olahraga yang sudah ada di hari yang sama. */
export interface CatatanAda {
  id: string;
  workout_library_id: string | null;
  workout_name: string;
  duration_minutes: number;
  duration_seconds: number | null;
  started_at: string | null;
}

/** Toleransi beda durasi untuk catatan tanpa jam mulai, menit. PERKIRAAN APLIKASI. */
const SELISIH_DURASI_MENIT = 10;

export const detikSesi = (sesi: SesiJam): number =>
  Math.max(Math.round((Date.parse(sesi.ended_at) - Date.parse(sesi.started_at)) / 1000), 0);

const durasiCatatanDetik = (c: CatatanAda): number => c.duration_seconds ?? c.duration_minutes * 60;

/**
 * Catatan yang dianggap sesi yang sama, supaya sesi dari jam tidak dobel
 * dengan yang sudah dicatat manual atau lewat foto.
 *
 * - Catatan berjam mulai: sama kalau rentang waktunya bertumpang tindih.
 *   Dua olahraga tidak mungkin berjalan di jam yang sama.
 * - Catatan tanpa jam mulai: sama kalau olahraganya sama (library, atau nama
 *   kalau tanpa library) dan durasinya beda paling banyak 10 menit.
 */
export const cariCatatanSama = (
  sesi: SesiJam,
  libraryId: string | null,
  nama: string,
  catatan: CatatanAda[],
): CatatanAda | null => {
  const mulai = Date.parse(sesi.started_at);
  const selesai = Date.parse(sesi.ended_at);
  const detik = detikSesi(sesi);

  for (const c of catatan) {
    if (c.started_at) {
      const cMulai = Date.parse(c.started_at);
      const cSelesai = cMulai + durasiCatatanDetik(c) * 1000;
      if (cMulai < selesai && mulai < cSelesai) return c;
      continue;
    }

    const olahragaSama =
      libraryId !== null && c.workout_library_id !== null
        ? c.workout_library_id === libraryId
        : c.workout_name.trim().toLowerCase() === nama.trim().toLowerCase();
    if (olahragaSama && Math.abs(durasiCatatanDetik(c) - detik) <= SELISIH_DURASI_MENIT * 60) {
      return c;
    }
  }

  return null;
};

/**
 * Berapa lama sesi tanpa kalori aktif ditunggu sebelum dihitung dari MET.
 * Health Sync kadang menulis sesinya lebih dulu daripada kalorinya; diproses
 * terlalu cepat, angka jam yang datang belakangan tidak pernah terpakai.
 */
const TUNGGU_KALORI_JAM = 48;

export const perluMenungguKalori = (sesi: SesiJam, sekarang: Date): boolean =>
  sesi.active_kcal === undefined &&
  sekarang.getTime() - Date.parse(sesi.ended_at) < TUNGGU_KALORI_JAM * 3_600_000;

/**
 * Kalori TOTAL sesi dari kalori aktif jam: aktif ditambah istirahat versi jam
 * selama sesi (BMR x 1,2), cara jam Huawei menghitung totalnya. Tanpa BMR,
 * aktifnya saja.
 */
export const totalDariAktif = (aktif: number, bmr: number | null, detik: number): number =>
  Math.round(bmr === null ? aktif : aktif + istirahatJam(bmr, detik / 60));
