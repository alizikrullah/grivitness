import { WatchIcon } from '@phosphor-icons/react';
import { useState } from 'react';

import { DateNav } from '@/components/features/DateNav';
import {
  Button,
  Card,
  Chip,
  ChipGroup,
  ErrorNote,
  Input,
  Loading,
  Row,
  SectionHeader,
} from '@/components/ui';
import { metricColors } from '@/constants/colors';
import { useTanggalLog } from '@/hooks/useTanggalLog';
import { toApiError } from '@/lib/api';
import {
  useDeleteDeviceEnergy,
  useDeviceEnergyDate,
  useDeviceEnergyRange,
  useSaveDeviceEnergy,
} from '@/services/device-energy.service';
import { useDailySummary } from '@/services/misc.service';
import { useProfile } from '@/services/users.service';
import { dayPhrase, shiftDays, todayWIB } from '@/utils/date';
import { thousands } from '@/utils/format';
import { LogActions } from './LogActions';

/**
 * Angka apa yang ditampilkan jam tangan user.
 *
 * Sebagian perangkat hanya punya kalori aktif, jadi memaksa angka total berarti
 * fiturnya tidak bisa dipakai sama sekali di perangkat seperti itu. AKTIF jadi
 * pilihan bawaan karena itu yang paling umum tersedia.
 */
const JENIS = ['ACTIVE', 'TOTAL'] as const;
const JENIS_LABEL = { ACTIVE: 'Kalori aktif', TOTAL: 'Kalori total' };

type Jenis = (typeof JENIS)[number];

/**
 * Mencatat kalori jam tangan seharian. Padanan layar mobile.
 *
 * Kalori keluar = metabolisme dan pekerjaan (BMR x PAL) + semua olahraga, lalu
 * kalori AKTIF jam cuma menambah bagian yang melebihi gerak harian di PAR
 * pekerjaan dan gerak sesi yang terekam jam (dailyCaloriesOut di backend).
 * Versi pertama memakai angka jam sebagai PENGGANTI rumus, backend 0.8.0
 * sampai 0.13.0 menambahkannya penuh dan jalan kecil terbayar dua kali. Angka total jam
 * diubah jadi aktif di backend: total dikurangi istirahat versi jam, BMR x 1,2.
 */

/**
 * Istirahat versi jam: BMR x 1,2, cara jam Huawei menghitung angka totalnya
 * (FAKTOR_ISTIRAHAT_JAM di backend, utils/calories.ts). Cermin backend, cuma
 * untuk pratinjau sebelum disimpan. Padanan layar mobile.
 */
const FAKTOR_ISTIRAHAT_JAM = 1.2;
export const DeviceEnergyPanel = () => {
  /** Tanggal yang sedang dilihat. Bawaannya hari ini. */
  const [tanggal, setTanggal] = useTanggalLog();

  const hari = useDeviceEnergyDate(tanggal);
  const simpanKalori = useSaveDeviceEnergy();
  const hapusKalori = useDeleteDeviceEnergy();

  const ringkasan = useDailySummary(tanggal).data;
  const bmr = useProfile().data?.bmr ?? null;

  const [jenis, setJenis] = useState<Jenis>('ACTIVE');
  const [kalori, setKalori] = useState('');
  const [perangkat, setPerangkat] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [pesan, setPesan] = useState<string | null>(null);
  const [terisi, setTerisi] = useState(false);
  const [perangkatDitebak, setPerangkatDitebak] = useState(false);

  /**
   * Nama perangkat yang pernah dipakai 90 hari terakhir, terbaru dulu. Yang
   * terakhir otomatis mengisi kolomnya untuk tanggal yang belum dicatat, jadi
   * cukup diketik sekali; yang lain jadi pilihan sekali klik. Padanan mobile.
   */
  const hariIni = todayWIB();
  const riwayatJam = useDeviceEnergyRange(shiftDays(hariIni, -89), hariIni);
  const namaPerangkat = [...(riwayatJam.data ?? [])]
    .sort((a, b) => b.logged_at.localeCompare(a.logged_at))
    .map((r) => r.source?.trim() ?? '')
    .filter((nama, i, semua) => nama !== '' && semua.indexOf(nama) === i)
    .slice(0, 4);

  /**
   * Isian dikosongkan saat pindah tanggal, disesuaikan saat render dan bukan
   * lewat useEffect. Tanpa ini, angka hari kemarin terisi angka hari ini yang
   * barusan dilihat, dan menyimpannya menulis nilai salah ke hari salah.
   */
  const [tanggalTerakhir, setTanggalTerakhir] = useState(tanggal);
  if (tanggal !== tanggalTerakhir) {
    setTanggalTerakhir(tanggal);
    setKalori('');
    setPerangkat('');
    setError(null);
    setPesan(null);
    setTerisi(false);
    setPerangkatDitebak(false);
  }

  // Kalau tanggal itu sudah dicatat, isian dibuka dengan nilai tersimpan supaya
  // user menyunting, bukan mengetik ulang dari nol.
  if (!terisi && hari.data) {
    // Yang dikembalikan adalah angka yang DIA masukkan dulu, bukan hasil
    // turunannya: kalau dulu mengisi kalori aktif, yang muncul kalori aktif lagi.
    const aktifTersimpan = hari.data.active_kcal;

    setJenis(aktifTersimpan === null ? 'TOTAL' : 'ACTIVE');
    setKalori(String(aktifTersimpan ?? hari.data.total_kcal));
    setPerangkat(hari.data.source ?? '');
    setTerisi(true);
  }

  // Tanggal yang belum dicatat: kolom perangkat diisi nama yang terakhir dipakai.
  const namaTerakhir = namaPerangkat[0];
  if (!perangkatDitebak && !hari.isPending && !hari.data && namaTerakhir !== undefined) {
    setPerangkatDitebak(true);
    if (perangkat === '') setPerangkat(namaTerakhir);
  }

  /** Susunan kalori keluar hari itu dari backend, untuk diperlihatkan apa adanya. */
  const energi = ringkasan?.energy ?? null;

  const angka = Number(kalori.trim());
  const angkaValid = kalori.trim() !== '' && Number.isFinite(angka) && angka >= 0;

  const pakaiAktif = jenis === 'ACTIVE';

  /**
   * Kalori aktif dari angka total jam, diperlihatkan sebelum disimpan. Angka
   * total jam memuat istirahat versi jam, yang sudah ditanggung BMR x PAL. Dari
   * aktif ini pun yang ditambahkan cuma kelebihan di atas gerak harian.
   */
  const aktifDihitung = ((): number | null => {
    if (!angkaValid) return null;
    if (pakaiAktif) return angka;
    if (bmr === null) return null;
    return Math.max(angka - Math.round(bmr * FAKTOR_ISTIRAHAT_JAM), 0);
  })();

  const simpan = () => {
    setError(null);
    setPesan(null);

    if (!angkaValid) {
      setError('Isi angka kalorinya dulu');
      return;
    }

    simpanKalori.mutate(
      {
        ...(pakaiAktif ? { active_kcal: Math.round(angka) } : { total_kcal: Math.round(angka) }),
        source: perangkat.trim() || undefined,
        logged_at: tanggal,
      },
      {
        onError: (e) => setError(toApiError(e).message),
        onSuccess: () => setPesan('Kalori perangkat tersimpan'),
      },
    );
  };

  return (
    <>
      <SectionHeader title={'Kalori smartwatch ' + dayPhrase(tanggal)} />

      <DateNav value={tanggal} onChange={setTanggal} section="device-energy" />

      {hari.isPending ? (
        <Loading />
      ) : (
        <>
          <Card>
            <div className="stack">
              <div className="row-between">
                <span className="t-label c-secondary">
                  <WatchIcon size={16} color={metricColors.device} weight="duotone" /> Kalori keluar
                </span>

                {hari.data ? (
                  <LogActions
                    onDelete={() =>
                      hapusKalori.mutate(hari.data?.id ?? '', {
                        onError: (e) => setError(toApiError(e).message),
                        onSuccess: () => {
                          setKalori('');
                          setPerangkat('');
                          setTerisi(false);
                          setPesan(null);
                        },
                      })
                    }
                    confirmMessage={
                      'Kalori perangkat ' +
                      dayPhrase(tanggal) +
                      ' akan dihapus, dan hitungannya kembali memakai rumus.'
                    }
                  />
                ) : null}
              </div>

              {/*
                Jam tangan tidak semuanya menampilkan angka yang sama. Sebagian
                punya keduanya, sebagian HANYA kalori aktif. Menanyakannya di
                depan lebih baik daripada menolak angkanya belakangan.
              */}
              <div className="stack-xs">
                <span className="t-label c-secondary">Jam tanganmu menampilkan yang mana?</span>
                <ChipGroup options={JENIS} value={jenis} onChange={setJenis} labels={JENIS_LABEL} />
              </div>

              <Input
                label={pakaiAktif ? 'Kalori aktif hari ini' : 'Kalori total hari ini'}
                inputMode="numeric"
                value={kalori}
                onChange={(e) => setKalori(e.target.value.replace(/[^0-9]/g, ''))}
                placeholder={pakaiAktif ? '620' : '2340'}
                suffix="kkal"
                hint={
                  pakaiAktif
                    ? 'Catat sebelum tidur, supaya seharian penuh sudah terhitung.'
                    : undefined
                }
              />

              {/*
                Penjumlahannya diperlihatkan, bukan terjadi diam-diam di backend.
                User harus bisa melihat angka mana yang dia berikan dan angka
                mana yang ditambahkan aplikasi.
              */}
              {angkaValid && bmr === null ? (
                <span className="t-caption c-warning">
                  Metabolisme istirahatmu belum bisa dihitung. Lengkapi profil dan catat berat
                  badanmu dulu.
                </span>
              ) : !pakaiAktif && angkaValid && bmr !== null ? (
                <div className="stack-sm">
                  <Row label="Total dari jam" value={thousands(angka) + ' kkal'} />
                  <Row
                    label="Dikurangi istirahat versi jam (BMR × 1,2)"
                    value={thousands(Math.round(bmr * FAKTOR_ISTIRAHAT_JAM)) + ' kkal'}
                  />
                  <Row
                    label="Kalori aktif"
                    value={thousands(aktifDihitung ?? 0) + ' kkal'}
                    tone="accent"
                  />
                  <span className="t-caption c-tertiary">
                    Istirahat dan gerak harianmu sudah dihitung dari BMR dan jenis pekerjaanmu, jadi
                    yang ditambahkan cuma kalori aktif yang melebihi itu.
                  </span>
                </div>
              ) : null}

              <Input
                label="Perangkat"
                value={perangkat}
                onChange={(e) => setPerangkat(e.target.value)}
                placeholder="Opsional. Misalnya: Galaxy Watch"
                maxLength={64}
              />
              {namaPerangkat.length > 1 ? (
                <div className="chip-group">
                  {namaPerangkat.map((nama) => (
                    <Chip
                      key={nama}
                      label={nama}
                      active={perangkat.trim() === nama}
                      onClick={() => setPerangkat(nama)}
                    />
                  ))}
                </div>
              ) : null}

              {error ? <ErrorNote message={error} /> : null}
              {pesan ? <span className="t-caption c-success">{pesan}</span> : null}

              <Button
                label={hari.data ? 'Perbarui angka' : 'Simpan angka'}
                size="lg"
                full
                onClick={simpan}
                loading={simpanKalori.isPending}
                disabled={!angkaValid}
              />
            </div>
          </Card>

          {/*
            Susunan kalori keluar hari itu, apa adanya dari backend: angka mana
            yang diberikan user dan angka mana yang dihitung aplikasi.
          */}
          {energi && ringkasan ? (
            <Card padding="md">
              <div className="stack-sm">
                <Row
                  label="Metabolisme dan pekerjaan"
                  value={thousands(energi.baseline) + ' kkal'}
                />
                {energi.device_active_kcal === null ? (
                  <Row label="Olahraga" value={thousands(energi.workout_calories) + ' kkal'} />
                ) : (
                  <>
                    <Row
                      label="Dari jam tangan"
                      value={thousands(energi.device_active_kcal) + ' kkal'}
                    />
                    <Row
                      label="Olahraga di luar jam"
                      value={thousands(energi.workout_calories) + ' kkal'}
                    />
                  </>
                )}
                <Row
                  label={'Kalori keluar ' + dayPhrase(tanggal)}
                  value={thousands(ringkasan.calories_out) + ' kkal'}
                  tone="accent"
                />
                {hari.data ? null : (
                  <span className="t-caption c-tertiary">
                    Simpan angka jam tanganmu. Kalori aktif yang melebihi gerak harianmu ditambahkan
                    ke sini.
                  </span>
                )}
              </div>
            </Card>
          ) : null}
        </>
      )}
    </>
  );
};
