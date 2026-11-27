import type { Express } from 'express';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { createApp } from '../src/app.js';
import { totalDariAktif } from '../src/modules/health-connect/health-connect-sync.js';
import { todayInJakarta } from '../src/utils/daily-key.js';
import { cleanupTestUsers, testEmail } from './helpers/directus-cleanup.js';

/**
 * Sinkron Health Connect ke Directus sungguhan: langkah dan kalori aktif jam
 * ditimpa per hari, sesi olahraga dibuat sekali per record (catatan impor di
 * health_connect_imports), sesi yang sudah dicatat manual atau lewat foto di
 * jam yang sama dilewati, dan streak tidak tersentuh.
 */

let app: Express;
let tokenA: string;
let tokenB: string;
let bmr: number;

const hariIni = todayInJakarta();
const geser = (n: number) =>
  new Date(new Date(`${hariIni}T00:00:00Z`).getTime() + n * 86_400_000).toISOString().slice(0, 10);
const kemarin = geser(-1);
const lusaKemarin = geser(-3);

/** Jam WIB tanggal tertentu dalam ISO UTC. */
const jamWib = (tanggal: string, jam: string) =>
  new Date(`${tanggal}T${jam}:00+07:00`).toISOString();

/** Lari 45:03, seperti 24 Nov 2026 milik pemilik, tapi tiga hari lalu. */
const lari = {
  record_id: 'uji-lari-1',
  exercise: 'RUNNING',
  started_at: jamWib(lusaKemarin, '04:46'),
  ended_at: new Date(Date.parse(jamWib(lusaKemarin, '04:46')) + 2703_000).toISOString(),
  active_kcal: 177,
  distance_km: 2.92,
  avg_hr: 116,
  step_count: 4743,
  avg_cadence: 105,
};

const daftarUser = async (label: string): Promise<string> => {
  const daftar = await request(app)
    .post('/api/auth/register')
    .send({ email: testEmail(label), password: 'RahasiaBanget123', name: `Uji ${label}` });
  const token = daftar.body.data.access_token as string;
  const auth = { Authorization: `Bearer ${token}` };

  const profil = await request(app).post('/api/users/me/profile').set(auth).send({
    height_cm: 165,
    birth_date: '2001-02-26',
    gender: 'MALE',
    activity_level: 'SEDENTARY',
  });
  const berat = await request(app).post('/api/weight').set(auth).send({ weight_kg: 94 });

  if (profil.status !== 201 || berat.status !== 201) {
    throw new Error(`Setup ${label} gagal: profil ${profil.status}, berat ${berat.status}`);
  }
  return token;
};

const sync = (token: string, body: unknown) =>
  request(app)
    .post('/api/health-connect/sync')
    .set({ Authorization: `Bearer ${token}` })
    .send(body);

const get = (token: string, jalur: string, query: Record<string, string> = {}) =>
  request(app)
    .get(jalur)
    .set({ Authorization: `Bearer ${token}` })
    .query(query);

beforeAll(async () => {
  app = createApp();
  await cleanupTestUsers();
  tokenA = await daftarUser('hc-a');
  tokenB = await daftarUser('hc-b');
  bmr = (await get(tokenA, '/api/users/me/profile')).body.data.bmr as number;
});

afterAll(async () => {
  await cleanupTestUsers();
});

describe('POST /api/health-connect/sync', () => {
  it('tanpa token ditolak', async () => {
    const res = await request(app).post('/api/health-connect/sync').send({});
    expect(res.status).toBe(401);
  });

  it('langkah, kalori aktif, dan sesi lari tersimpan; streak tidak tersentuh', async () => {
    const streakSebelum = (await get(tokenA, '/api/streaks/me')).body.data;

    const res = await sync(tokenA, {
      days: [{ date: kemarin, steps: 7000, active_kcal: 500 }],
      workouts: [lari],
    });

    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({
      steps_written: 1,
      energy_written: 1,
      workouts_created: 1,
      workouts_duplicate: 0,
    });

    const [langkah, energi, olahraga, streak] = await Promise.all([
      get(tokenA, '/api/steps/day', { date: kemarin }),
      get(tokenA, '/api/device-energy/day', { date: kemarin }),
      get(tokenA, '/api/workouts/day', { date: lusaKemarin }),
      get(tokenA, '/api/streaks/me'),
    ]);

    expect(langkah.body.data.steps).toBe(7000);
    expect(energi.body.data.active_kcal).toBe(500);
    expect(energi.body.data.source).toBe('Jam (Health Connect)');

    const log = olahraga.body.data.logs[0];
    expect(olahraga.body.data.logs).toHaveLength(1);
    expect(log.workout_name).toBe('Lari');
    expect(log.distance_kind).toBe('RUN');
    expect(log.tracked_by_device).toBe(true);
    expect(log.calories_source).toBe('MANUAL');
    expect(log.calories_burned).toBe(totalDariAktif(177, bmr, 2703));
    expect(log.duration_seconds).toBe(2703);
    // Pace durasi dibagi jarak, sama dengan tampilan Huawei (15'26").
    expect(log.pace_seconds_per_km).toBe(Math.round(2703 / 2.92));
    expect(log.avg_hr).toBe(116);

    expect(streak.body.data.current_streak).toBe(streakSebelum.current_streak);
  });

  it('dikirim ulang tidak menulis apa-apa dan tidak membuat sesi kedua', async () => {
    const res = await sync(tokenA, {
      days: [{ date: kemarin, steps: 7000, active_kcal: 500 }],
      workouts: [lari],
    });

    expect(res.body.data).toMatchObject({
      steps_written: 0,
      energy_written: 0,
      workouts_created: 0,
      workouts_duplicate: 0,
    });
    const olahraga = await get(tokenA, '/api/workouts/day', { date: lusaKemarin });
    expect(olahraga.body.data.logs).toHaveLength(1);
  });

  it('angka jam yang berubah menimpa angka hari itu', async () => {
    const res = await sync(tokenA, { days: [{ date: kemarin, steps: 8200, active_kcal: 640 }] });
    expect(res.body.data).toMatchObject({ steps_written: 1, energy_written: 1 });

    const langkah = await get(tokenA, '/api/steps/day', { date: kemarin });
    expect(langkah.body.data.steps).toBe(8200);
  });

  it('sesi yang dihapus user tidak diimpor ulang', async () => {
    const olahraga = await get(tokenA, '/api/workouts/day', { date: lusaKemarin });
    const id = olahraga.body.data.logs[0].id as string;
    const hapus = await request(app)
      .delete(`/api/workouts/${id}`)
      .set({ Authorization: `Bearer ${tokenA}` });
    expect(hapus.status).toBe(200);

    const res = await sync(tokenA, { workouts: [lari] });
    expect(res.body.data.workouts_created).toBe(0);
    const lagi = await get(tokenA, '/api/workouts/day', { date: lusaKemarin });
    expect(lagi.body.data.logs).toHaveLength(0);
  });

  it('sesi yang sudah dicatat lewat foto di jam yang sama dilewati', async () => {
    const mulai = jamWib(kemarin, '17:00');
    const foto = await request(app)
      .post('/api/workouts')
      .set({ Authorization: `Bearer ${tokenA}` })
      .send({
        workout_name: 'Jalan sore',
        duration_seconds: 1800,
        calories_burned: 150,
        tracked_by_device: true,
        started_at: mulai,
        logged_at: kemarin,
      });
    expect(foto.status).toBe(201);

    const res = await sync(tokenA, {
      workouts: [
        {
          record_id: 'uji-jalan-1',
          exercise: 'WALKING',
          started_at: new Date(Date.parse(mulai) + 60_000).toISOString(),
          ended_at: new Date(Date.parse(mulai) + 1_860_000).toISOString(),
          active_kcal: 110,
        },
      ],
    });

    expect(res.body.data).toMatchObject({ workouts_created: 0, workouts_duplicate: 1 });
    const olahraga = await get(tokenA, '/api/workouts/day', { date: kemarin });
    expect(olahraga.body.data.logs).toHaveLength(1);
  });

  it('sesi baru tanpa kalori jam ditunggu, tidak dibuat dari tebakan', async () => {
    const mulai = Date.now() - 2 * 3_600_000;
    const res = await sync(tokenA, {
      workouts: [
        {
          record_id: 'uji-renang-1',
          exercise: 'SWIMMING_POOL',
          started_at: new Date(mulai).toISOString(),
          ended_at: new Date(mulai + 3_600_000).toISOString(),
        },
      ],
    });
    expect(res.body.data).toMatchObject({ workouts_created: 0, workouts_waiting: 1 });
  });

  it('record id yang sama milik user lain tetap dibuat untuk user itu sendiri', async () => {
    const res = await sync(tokenB, { workouts: [lari] });
    expect(res.body.data.workouts_created).toBe(1);

    // Catatan A tetap kosong di tanggal itu: sesinya sudah dihapus A di atas.
    const milikA = await get(tokenA, '/api/workouts/day', { date: lusaKemarin });
    expect(milikA.body.data.logs).toHaveLength(0);
    const milikB = await get(tokenB, '/api/workouts/day', { date: lusaKemarin });
    expect(milikB.body.data.logs).toHaveLength(1);
  });

  it('tanggal yang belum terjadi diabaikan', async () => {
    const res = await sync(tokenA, { days: [{ date: geser(2), steps: 5000 }] });
    expect(res.body.data.steps_written).toBe(0);
  });

  it('isi yang tidak masuk akal ditolak validasi', async () => {
    const res = await sync(tokenA, {
      workouts: [{ ...lari, record_id: 'uji-x', ended_at: lari.started_at }],
    });
    expect(res.status).toBe(400);
  });
});
