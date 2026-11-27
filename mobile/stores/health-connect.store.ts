import { create } from 'zustand';

import { post, toApiError } from '@/lib/api';
import {
  mintaIzin,
  statusHealthConnect,
  type StatusHealthConnect,
  susunKiriman,
} from '@/lib/health-connect';
import { invalidateAfterLog, queryClient } from '@/lib/query';

/** Balasan POST /api/health-connect/sync. */
export interface HasilSinkron {
  steps_written: number;
  energy_written: number;
  workouts_created: number;
  workouts_duplicate: number;
  workouts_waiting: number;
  workouts_skipped: number;
}

/**
 * Jeda minimal sinkron otomatis saat app kembali dibuka. Tarik ke bawah
 * selalu sinkron. PERKIRAAN APLIKASI: data Health Sync sendiri baru masuk
 * tiap beberapa menit sampai jam.
 */
const JEDA_OTOMATIS_MS = 10 * 60_000;

interface HealthConnectState {
  status: StatusHealthConnect | 'memeriksa';
  syncing: boolean;
  /** Waktu sinkron terakhir yang berhasil, ISO. */
  lastSync: string | null;
  lastResult: HasilSinkron | null;
  error: string | null;
  periksa: () => Promise<StatusHealthConnect>;
  sambungkan: () => Promise<void>;
  sinkron: (opsi?: { paksa?: boolean }) => Promise<void>;
}

const segarkanData = () => {
  for (const kunci of ['steps', 'device-energy', 'workouts']) {
    void queryClient.invalidateQueries({ queryKey: [kunci] });
  }
  invalidateAfterLog(queryClient);
};

/**
 * Sinkron Health Connect: langkah, kalori aktif jam, dan sesi olahraga dari
 * jam lewat Health Sync. Tidur sengaja TIDAK ikut: pemiliknya tetap mencatat
 * tidur sendiri.
 */
export const useHealthConnectStore = create<HealthConnectState>((set, get) => ({
  status: 'memeriksa',
  syncing: false,
  lastSync: null,
  lastResult: null,
  error: null,

  periksa: async () => {
    const status = await statusHealthConnect().catch(() => 'tidak-ada' as const);
    set({ status });
    return status;
  },

  sambungkan: async () => {
    try {
      const status = await mintaIzin();
      set({ status, error: null });
      if (status === 'tersambung') await get().sinkron({ paksa: true });
    } catch (e) {
      set({ error: toApiError(e).message });
    }
  },

  sinkron: async ({ paksa = false } = {}) => {
    const { syncing, lastSync } = get();
    if (syncing) return;
    if (!paksa && lastSync && Date.now() - Date.parse(lastSync) < JEDA_OTOMATIS_MS) return;

    const status = await get().periksa();
    if (status !== 'tersambung') return;

    set({ syncing: true, error: null });
    try {
      const kiriman = await susunKiriman();
      const hasil = await post<HasilSinkron>('/api/health-connect/sync', kiriman);
      set({ lastSync: new Date().toISOString(), lastResult: hasil });
      segarkanData();
    } catch (e) {
      set({ error: toApiError(e).message });
    } finally {
      set({ syncing: false });
    }
  },
}));
