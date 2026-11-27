import { useEffect } from 'react';
import { AppState } from 'react-native';

import { useHealthConnectStore } from '@/stores/health-connect.store';

/**
 * Sinkron Health Connect saat app dibuka dan setiap kembali ke depan.
 *
 * Health Connect cuma ada di HP, jadi data jam baru sampai ke backend kalau
 * app ini dibuka. Tarik ke bawah di Beranda dan Catat memaksa sinkron; yang
 * otomatis di sini dibatasi jeda di store supaya tidak membaca ulang tiap
 * kali layar berganti aplikasi.
 */
export const useHealthConnectAutoSync = (aktif: boolean): void => {
  const sinkron = useHealthConnectStore((s) => s.sinkron);

  useEffect(() => {
    if (!aktif) return;
    void sinkron();
    const langganan = AppState.addEventListener('change', (keadaan) => {
      if (keadaan === 'active') void sinkron();
    });
    return () => langganan.remove();
  }, [aktif, sinkron]);
};
