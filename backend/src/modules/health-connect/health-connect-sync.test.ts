import { describe, expect, it } from 'vitest';

import {
  type CatatanAda,
  cariCatatanSama,
  detikSesi,
  labelJenis,
  namaLibraryUntuk,
  perluMenungguKalori,
  totalDariAktif,
} from './health-connect-sync.js';

/** Lari pemilik 24 Nov 2026 di Health Connect: 04:46:00 sampai 05:31:03 WIB. */
const LARI = {
  started_at: '2026-11-23T21:46:00Z',
  ended_at: '2026-11-23T22:31:03Z',
  active_kcal: 177,
};

const catatan = (isi: Partial<CatatanAda>): CatatanAda => ({
  id: 'c1',
  workout_library_id: 'lib-lari',
  workout_name: 'Lari',
  duration_minutes: 45,
  duration_seconds: null,
  started_at: null,
  ...isi,
});

describe('totalDariAktif', () => {
  it('lari 24 Nov: aktif 177 + BMR x 1,2 selama 45:03, dekat angka total Huawei 248', () => {
    // BMR 1.851 (94 kg, 165 cm, 25 tahun): 177 + 2.221,5 x 2.703 / 86.400 = 246,499.
    // Sisa 2 kkal dari profil di app Huawei yang berbeda dari profil GriviTness.
    expect(totalDariAktif(177, 1851.25, detikSesi(LARI))).toBe(246);
  });

  it('tanpa BMR: aktifnya saja', () => {
    expect(totalDariAktif(177, null, 2703)).toBe(177);
  });
});

describe('cariCatatanSama', () => {
  it('catatan berjam mulai yang bertumpang tindih dianggap sesi yang sama', () => {
    const foto = catatan({ started_at: '2026-11-23T21:46:00Z', duration_seconds: 2703 });
    expect(cariCatatanSama(LARI, 'lib-lari', 'Lari', [foto])).toBe(foto);
  });

  it('jam berbeda tidak dianggap sama, walau olahraganya sama', () => {
    const sore = catatan({ started_at: '2026-11-24T10:00:00Z', duration_seconds: 2700 });
    expect(cariCatatanSama(LARI, 'lib-lari', 'Lari', [sore])).toBeNull();
  });

  it('tumpang tindih tetap sama walau jenisnya beda: dua olahraga tidak bisa sejam', () => {
    const jalan = catatan({
      workout_library_id: 'lib-jalan',
      workout_name: 'Jalan',
      started_at: '2026-11-23T22:00:00Z',
      duration_minutes: 30,
    });
    expect(cariCatatanSama(LARI, 'lib-lari', 'Lari', [jalan])).toBe(jalan);
  });

  it('tanpa jam mulai: olahraga sama dan durasi beda paling banyak 10 menit', () => {
    expect(
      cariCatatanSama(LARI, 'lib-lari', 'Lari', [catatan({ duration_minutes: 50 })]),
    ).not.toBeNull();
    expect(
      cariCatatanSama(LARI, 'lib-lari', 'Lari', [catatan({ duration_minutes: 60 })]),
    ).toBeNull();
    expect(
      cariCatatanSama(LARI, 'lib-lari', 'Lari', [catatan({ workout_library_id: 'lib-renang' })]),
    ).toBeNull();
  });

  it('tanpa library: dicocokkan lewat nama, tanpa peduli huruf besar', () => {
    const c = catatan({ workout_library_id: null, workout_name: 'golf' });
    expect(cariCatatanSama(LARI, null, 'Golf', [c])).toBe(c);
  });
});

describe('perluMenungguKalori', () => {
  it('sesi tanpa kalori jam ditunggu 48 jam, sesudahnya diproses', () => {
    const tanpa = { started_at: LARI.started_at, ended_at: LARI.ended_at };
    expect(perluMenungguKalori(tanpa, new Date('2026-11-24T10:00:00Z'))).toBe(true);
    expect(perluMenungguKalori(tanpa, new Date('2026-11-26T23:00:00Z'))).toBe(false);
    expect(perluMenungguKalori(LARI, new Date('2026-11-24T10:00:00Z'))).toBe(false);
  });
});

describe('jenis olahraga', () => {
  it('lari treadmill dan lari luar sama-sama Lari, renang kolam dan laut Renang', () => {
    expect(namaLibraryUntuk('RUNNING')).toBe('Lari');
    expect(namaLibraryUntuk('RUNNING_TREADMILL')).toBe('Lari');
    expect(namaLibraryUntuk('SWIMMING_OPEN_WATER')).toBe('Renang');
    expect(namaLibraryUntuk('GOLF')).toBeNull();
  });

  it('label jenis tanpa library: judul sesi dulu, kalau kosong nama jenisnya', () => {
    expect(labelJenis('GOLF', 'Golf sore')).toBe('Golf sore');
    expect(labelJenis('FRISBEE_DISC', '')).toBe('Frisbee disc');
  });
});
