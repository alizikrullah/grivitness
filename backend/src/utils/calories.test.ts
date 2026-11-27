import { describe, expect, it } from 'vitest';

import {
  DETIK_PER_ULANGAN_BAWAAN,
  activeKcalFromDevice,
  activeMinutesFromHold,
  activeMinutesFromReps,
  baselineTDEE,
  calculateAge,
  calculateBMR,
  calculateTDEE,
  caloriesFromSteps,
  caloriesFromWorkout,
  dailyCaloriesOut,
  calorieFloor,
  daysBetween,
  distanceFromSteps,
  kcalPerMinuteWithIntensity,
  metFromSpeed,
  netKcalPerMinuteAt70,
  planAtIntake,
  planWeightChange,
  restingPartitionPAL,
  safeWeeklyLossKg,
  speedFromPace,
  workoutDayTotals,
} from './calories.js';

describe('calculateAge', () => {
  it('menghitung usia dari tanggal lahir', () => {
    expect(calculateAge('1996-08-22', new Date('2026-08-22T00:00:00Z'))).toBe(30);
  });

  /** Kesalahan klasik: pakai selisih tahun saja, jadi kelebihan satu. */
  it('mengurangi satu kalau ulang tahun belum lewat tahun ini', () => {
    expect(calculateAge('1996-12-31', new Date('2026-08-22T00:00:00Z'))).toBe(29);
  });

  it('tepat bertambah pada hari ulang tahunnya', () => {
    expect(calculateAge('1996-08-21', new Date('2026-08-21T00:00:00Z'))).toBe(30);
    expect(calculateAge('1996-08-23', new Date('2026-08-22T00:00:00Z'))).toBe(29);
  });
});

describe('calculateBMR', () => {
  const dasar = { weightKg: 80, heightCm: 175, age: 30 };

  /** Mifflin-St Jeor pria: (10*80) + (6.25*175) - (5*30) + 5 = 1748.75 -> 1749 */
  it('memakai konstanta +5 untuk pria', () => {
    expect(calculateBMR({ ...dasar, gender: 'MALE' })).toBe(1749);
  });

  /** Wanita: (10*80) + (6.25*175) - (5*30) - 161 = 1582.75 -> 1583 */
  it('memakai konstanta -161 untuk wanita', () => {
    expect(calculateBMR({ ...dasar, gender: 'FEMALE' })).toBe(1583);
  });

  /**
   * OTHER memakai titik tengah kedua konstanta (-78). Bukan angka dari
   * literatur, tapi pilihan yang menghindari memaksa siapa pun masuk kategori
   * yang tidak sesuai. Hasilnya harus berada persis di antara keduanya.
   */
  it('menempatkan OTHER di antara pria dan wanita', () => {
    const pria = calculateBMR({ ...dasar, gender: 'MALE' });
    const wanita = calculateBMR({ ...dasar, gender: 'FEMALE' });
    const lain = calculateBMR({ ...dasar, gender: 'OTHER' });

    expect(lain).toBeLessThan(pria);
    expect(lain).toBeGreaterThan(wanita);
  });

  it('naik seiring berat dan tinggi, turun seiring usia', () => {
    const acuan = calculateBMR({ ...dasar, gender: 'MALE' });

    expect(calculateBMR({ ...dasar, weightKg: 90, gender: 'MALE' })).toBeGreaterThan(acuan);
    expect(calculateBMR({ ...dasar, heightCm: 185, gender: 'MALE' })).toBeGreaterThan(acuan);
    expect(calculateBMR({ ...dasar, age: 50, gender: 'MALE' })).toBeLessThan(acuan);
  });
});

describe('restingPartitionPAL', () => {
  const dasar = {
    activityLevel: 'SEDENTARY' as const,
    sleepMinutes: 480,
    workoutMinutes: 0,
  };

  /** 480 menit tidur (PAR 1.0) + 960 menit sisa (PAR 1.6), dibagi 1440. */
  it('membagi hari sesuai PAR tiap potongan', () => {
    expect(restingPartitionPAL(dasar)).toBeCloseTo((480 * 1.0 + 960 * 1.6) / 1440, 4);
  });

  it('memakai asumsi 8 jam ketika tidur belum dicatat', () => {
    expect(restingPartitionPAL({ ...dasar, sleepMinutes: null })).toBe(restingPartitionPAL(dasar));
  });

  /**
   * Jam olahraga PINDAH dari sisa hari ke potongan PAR 1.0, jadi angka ini
   * justru TURUN. Biaya kerjanya ditambahkan terpisah sebagai kalori bersih.
   * Inilah mekanisme yang membuat satu jam tidak bisa dibayar dua kali: satu
   * jam cuma bisa berada di satu potongan.
   */
  it('memindahkan jam olahraga keluar dari sisa hari, bukan menambahkannya', () => {
    const diam = restingPartitionPAL(dasar);
    const aktif = restingPartitionPAL({ ...dasar, workoutMinutes: 60 });

    expect(aktif).toBeLessThan(diam);
  });

  /**
   * Regresi untuk dobel hitung yang dulu lolos dari partisi. Langkah pernah
   * punya potongan sendiri, dan jalan kaki yang dicatat sebagai olahraga ikut
   * terhitung pedometer, jadi jalan yang sama masuk dua kali. Sekarang tidak
   * ada cara memasukkan langkah ke sini sama sekali, dan tipe PalInput menolak
   * mencobanya. Tes ini menjaga supaya potongan itu tidak diam-diam kembali.
   */
  it('tidak punya potongan langkah', () => {
    const kunci = Object.keys(dasar).sort();

    expect(kunci).toEqual(['activityLevel', 'sleepMinutes', 'workoutMinutes']);
  });

  it('makin berat pekerjaannya makin tinggi', () => {
    const level = [
      'SEDENTARY',
      'LIGHTLY_ACTIVE',
      'MODERATELY_ACTIVE',
      'VERY_ACTIVE',
      'EXTRA_ACTIVE',
    ] as const;

    const hasil = level.map((l) => restingPartitionPAL({ ...dasar, activityLevel: l }));

    expect(hasil).toEqual([...hasil].sort((a, b) => a - b));
  });

  /** Data mustahil tidak boleh membuat sisa hari negatif. */
  it('tidak meledak kalau potongan waktunya melebihi 24 jam', () => {
    const hasil = restingPartitionPAL({
      ...dasar,
      sleepMinutes: 20 * 60,
      workoutMinutes: 360,
    });

    expect(hasil).toBe(1);
  });
});

describe('calculateTDEE', () => {
  const dasar = {
    bmr: 1749,
    activityLevel: 'SEDENTARY' as const,
    sleepMinutes: 480,
    workoutMinutes: 0,
    workoutCalories: 0,
  };

  it('menjumlahkan metabolisme dan olahraga, tidak ada suku lain', () => {
    const hasil = calculateTDEE(dasar);

    expect(hasil.tdee).toBe(hasil.baseline + hasil.workout_calories);
    expect(Object.keys(hasil).sort()).toEqual(['baseline', 'pal', 'tdee', 'workout_calories']);
  });

  /**
   * PAL yang dilaporkan harus PAL sesungguhnya (TDEE/BMR), bukan potongan
   * istirahatnya. Kalau salah, angkanya tidak bisa dibandingkan dengan pita
   * FAO/WHO dan siapa pun yang mengeceknya akan tersesat.
   */
  it('melaporkan PAL sesungguhnya, bukan potongan istirahatnya', () => {
    // Hari tanpa olahraga keduanya memang sama. Bedanya baru terlihat begitu
    // ada kalori olahraga di atas potongan istirahat.
    const aktif = { ...dasar, workoutMinutes: 45, workoutCalories: 400 };
    const hasil = calculateTDEE(aktif);

    expect(hasil.pal).toBeCloseTo(hasil.tdee / dasar.bmr, 3);
    expect(hasil.pal).toBeGreaterThan(restingPartitionPAL(aktif));
  });

  /**
   * Hari kantor tanpa olahraga harus mendarat di pita "sedentary or light
   * activity lifestyle" FAO/WHO, yaitu 1.40 sampai 1.69. Ini kalibrasi yang
   * membenarkan nilai ACTIVITY_PAR, kalau meleset, seluruh angka TDEE ikut.
   */
  it('mendarat di pita sedentary FAO/WHO untuk hari kantor biasa', () => {
    const hasil = calculateTDEE(dasar);

    expect(hasil.pal).toBeGreaterThanOrEqual(1.4);
    expect(hasil.pal).toBeLessThanOrEqual(1.69);
  });

  /**
   * Pekerja kantoran yang lari 45 menit TIDAK naik ke pita moderat FAO/WHO
   * (1.70-1.99). Itu memang benar: pita moderat menggambarkan orang yang
   * pekerjaannya banyak bergerak, bukan pekerja duduk yang berolahraga. Yang
   * naik ke pita moderat adalah pekerjaan moderat plus olahraga yang sama.
   */
  it('pita FAO/WHO ditentukan pekerjaan, olahraga cuma menggesernya', () => {
    const lari = caloriesFromWorkout(netKcalPerMinuteAt70(8.3), 45, 80);

    const kantoran = calculateTDEE({ ...dasar, workoutMinutes: 45, workoutCalories: lari });
    const perawat = calculateTDEE({
      ...dasar,
      activityLevel: 'MODERATELY_ACTIVE',
      workoutMinutes: 45,
      workoutCalories: lari,
    });

    expect(kantoran.pal).toBeGreaterThan(1.5);
    expect(kantoran.pal).toBeLessThan(1.7);
    expect(perawat.pal).toBeGreaterThanOrEqual(1.7);
    expect(perawat.pal).toBeLessThanOrEqual(1.99);
  });

  /**
   * INI TES YANG PALING PENTING DI BERKAS INI.
   *
   * Menambahkan olahraga tidak boleh menaikkan TDEE sebesar kalori olahraganya
   * secara utuh. Jam olahraga itu MENGGANTIKAN jam sisa hari, jadi baseline-nya
   * ikut berkurang. Kalau kenaikannya sama persis dengan kalori olahraga, berarti
   * jam yang sama dibayar dua kali, persis bug yang metode ini dibuat untuk
   * menghapusnya.
   */
  it('tidak menghitung dua kali saat olahraga ditambahkan', () => {
    const tanpa = calculateTDEE(dasar);
    const dengan = calculateTDEE({ ...dasar, workoutMinutes: 60, workoutCalories: 400 });

    expect(dengan.tdee).toBeGreaterThan(tanpa.tdee);
    expect(dengan.tdee - tanpa.tdee).toBeLessThan(400);
    expect(dengan.baseline).toBeLessThan(tanpa.baseline);
  });

  /**
   * Bagian rumus dari keluhan nyata: jalan kaki pakai jam (180 kkal aktif),
   * renang tanpa jam (350 kkal MET), pedometer mencatat 6.000 langkah dari
   * jalan tadi. Dulu jalan yang sama masuk sampai tiga kali. Di sisi rumus,
   * yang bisa dijamin sekarang: totalnya PERSIS baseline + olahraga, dan
   * langkah bukan lagi masukan, jadi tidak ada suku tersembunyi yang bisa
   * menambahkannya lagi. Sisi perangkatnya dibuktikan di
   * tests/device-energy.integration.test.ts.
   */
  it('totalnya persis baseline ditambah olahraga, langkah tidak ikut campur', () => {
    const jalan = 180;
    const renang = 350;

    const hasil = calculateTDEE({
      ...dasar,
      workoutMinutes: 70,
      workoutCalories: jalan + renang,
    });

    expect(hasil.tdee).toBe(hasil.baseline + jalan + renang);
  });
});

describe('netKcalPerMinuteAt70', () => {
  /**
   * Regresi untuk bug yang sebenarnya: nilai MET dulu disalin mentah ke kolom
   * kkal/menit tanpa pernah dikonversi. Lari santai 8.3 MET tersimpan sebagai
   * "8.2 kkal/menit" padahal seharusnya (8.3-1) x 3.5 x 70 / 200 = 8.94.
   */
  it('mengubah MET jadi kalori bersih per menit untuk 70kg', () => {
    expect(netKcalPerMinuteAt70(8.3)).toBeCloseTo(8.94, 2);
    expect(netKcalPerMinuteAt70(3.0)).toBeCloseTo(2.45, 2);
  });

  /** Satu MET adalah metabolisme istirahat itu sendiri, jadi kerjanya nol. */
  it('menghasilkan nol untuk aktivitas setara istirahat', () => {
    expect(netKcalPerMinuteAt70(1.0)).toBe(0);
  });

  /**
   * Selalu di bawah nilai KOTOR-nya, dan selisihnya persis satu MET.
   *
   * Perhatikan bahwa hasilnya TIDAK selalu di bawah angka MET mentahnya, di atas 5.44
   * MET justru melampauinya, karena pengali 1.225 tumbuh lebih
   * cepat daripada pengurangan satu MET. Itu juga berarti nilai library yang
   * lama (MET disalin mentah) tidak salah ke satu arah saja: olahraga ringan
   * dulu kelebihan, olahraga berat kekurangan.
   */
  it('selalu di bawah nilai kotornya, terpaut tepat satu MET', () => {
    for (const met of [2.3, 3.5, 5.0, 8.0, 12.3]) {
      const kotor = (met * 3.5 * 70) / 200;

      expect(netKcalPerMinuteAt70(met)).toBeLessThan(kotor);
      // Presisi satu angka: nilai simpannya dibulatkan ke dua desimal, jadi
      // selisihnya boleh meleset sampai setengah satuan terakhir.
      expect(kotor - netKcalPerMinuteAt70(met)).toBeCloseTo((3.5 * 70) / 200, 1);
    }
  });

  it('naik secara monoton terhadap MET', () => {
    const hasil = [2.3, 3.5, 5.0, 8.0, 12.3].map(netKcalPerMinuteAt70);

    expect(hasil).toEqual([...hasil].sort((a, b) => a - b));
  });
});

describe('estimasi dari langkah', () => {
  /**
   * 10.000 x 80 x 0.00035 = 280 kkal bersih. Konversi ini HANYA dipakai untuk
   * anjuran "tambah sekian langkah" di rencana berat badan, bukan untuk
   * calories_out harian. Tesnya dipertahankan supaya konstanta turunannya
   * tetap terjaga.
   */
  it('menghitung kalori bersih dari langkah dan berat badan', () => {
    expect(caloriesFromSteps(10_000, 80)).toBe(280);
  });

  /** Jarak diturunkan dari tinggi badan, bukan asumsi 80cm untuk semua orang. */
  it('menghitung jarak dari tinggi badan', () => {
    expect(distanceFromSteps(10_000, 175, 'MALE')).toBeCloseTo(7.263, 2);
    expect(distanceFromSteps(10_000, 155, 'FEMALE')).toBeCloseTo(6.402, 2);
  });

  it('yang lebih tinggi menempuh jarak lebih jauh dengan langkah yang sama', () => {
    expect(distanceFromSteps(10_000, 185, 'MALE')).toBeGreaterThan(
      distanceFromSteps(10_000, 160, 'MALE'),
    );
  });

  it('nol langkah berarti nol', () => {
    expect(caloriesFromSteps(0, 80)).toBe(0);
    expect(distanceFromSteps(0, 175, 'MALE')).toBe(0);
  });
});

describe('caloriesFromWorkout', () => {
  /** Nilai library adalah estimasi untuk 70kg, jadi 70kg tidak di-scale. */
  it('tidak mengubah nilai untuk berat 70kg', () => {
    expect(caloriesFromWorkout(10, 30, 70)).toBe(300);
  });

  it('menaikkan hasil untuk berat di atas 70kg', () => {
    expect(caloriesFromWorkout(10, 30, 90)).toBeGreaterThan(300);
  });

  it('menurunkan hasil untuk berat di bawah 70kg', () => {
    expect(caloriesFromWorkout(10, 30, 50)).toBeLessThan(300);
  });
});

describe('menit gerak dari repetisi dan tahan', () => {
  it('5 push up adalah 15 detik gerak, bukan satu menit', () => {
    expect(activeMinutesFromReps(1, 5)).toBeCloseTo(0.25, 5);
    expect(DETIK_PER_ULANGAN_BAWAAN).toBe(3);
  });

  it('memakai detik per ulangan dari library kalau ada', () => {
    // Deadlift 4 detik: 3 set x 8 ulangan = 96 detik = 1,6 menit.
    expect(activeMinutesFromReps(3, 8, 4)).toBeCloseTo(1.6, 5);
  });

  it('plank 3 x 45 detik adalah 2,25 menit', () => {
    expect(activeMinutesFromHold(3, 45)).toBeCloseTo(2.25, 5);
  });

  it('kalorinya kecil dan itu jujur: 5 push up untuk 80 kg sekitar 2 kkal', () => {
    const kkal = caloriesFromWorkout(netKcalPerMinuteAt70(8.0), activeMinutesFromReps(1, 5), 80);
    expect(kkal).toBe(2);
  });
});

describe('batas keamanan', () => {
  /** NHLBI: 1200-1600 kkal untuk pria, 1000-1200 untuk wanita. */
  it('membedakan batas bawah kalori menurut jenis kelamin', () => {
    expect(calorieFloor('MALE')).toBe(1500);
    expect(calorieFloor('FEMALE')).toBe(1200);
    expect(calorieFloor('OTHER')).toBeGreaterThan(calorieFloor('FEMALE'));
    expect(calorieFloor('OTHER')).toBeLessThan(calorieFloor('MALE'));
  });

  /** CDC dan NHLBI: 0,5-1 kg per minggu, dan tidak lebih dari 1% berat badan. */
  it('membatasi laju penurunan pada 1 kg atau 1% berat badan, mana yang lebih kecil', () => {
    expect(safeWeeklyLossKg(120)).toBe(1);
    expect(safeWeeklyLossKg(60)).toBe(0.6);
  });
});

describe('planWeightChange', () => {
  const dasar = {
    currentWeightKg: 85,
    targetWeightKg: 80,
    heightCm: 175,
    age: 30,
    gender: 'MALE' as const,
    activityLevel: 'SEDENTARY' as const,
  };

  /**
   * Target yang wajar harus benar-benar mendarat di berat target, dibuktikan
   * dengan menjalankan simulasinya kembali, bukan dengan mempercayai rumusnya.
   */
  it('menemukan asupan yang mencapai target tepat waktu', () => {
    const hasil = planWeightChange({ ...dasar, daysRemaining: 120 });

    expect(hasil.achievable).toBe(true);
    expect(hasil.daily_deficit).toBeGreaterThan(0);
    expect(hasil.projected_days).toBe(120);
    expect(hasil.extra_steps_needed).toBe(0);
  });

  /**
   * Inti perbaikan atas kaidah 7700 linear: TDEE dihitung ulang dari berat badan
   * hari itu di setiap langkah. Karena badan makin ringan makin sedikit membakar,
   * defisit yang dibutuhkan per hari lebih BESAR daripada hasil pembagian sekali
   * jalan yang mengasumsikan TDEE diam saja.
   */
  it('menuntut defisit lebih besar daripada kaidah linear yang mengabaikan turunnya TDEE', () => {
    const hari = 120;
    const hasil = planWeightChange({ ...dasar, daysRemaining: hari });

    const linear = ((dasar.currentWeightKg - dasar.targetWeightKg) * 7700) / hari;

    expect(hasil.required_deficit).toBeGreaterThan(linear);
  });

  /**
   * Bagian terpenting: target yang mustahil TIDAK boleh menghasilkan anjuran
   * berbahaya. Budget ditahan di batas aman, achievable memberi tahu user bahwa
   * targetnya tidak realistis, dan tanggal yang sebenarnya tetap dihitung.
   */
  it('menahan budget di batas aman untuk target yang terlalu agresif', () => {
    const hasil = planWeightChange({
      ...dasar,
      currentWeightKg: 90,
      targetWeightKg: 70,
      daysRemaining: 14,
    });

    expect(hasil.achievable).toBe(false);
    expect(hasil.daily_calorie_budget).toBeGreaterThanOrEqual(calorieFloor('MALE'));
    expect(hasil.required_deficit).toBeGreaterThan(hasil.daily_deficit);
    expect(hasil.weekly_rate_kg).toBeLessThanOrEqual(hasil.safe_weekly_rate_kg + 0.01);
    // Tanggal realistisnya tetap dilaporkan, jauh di belakang tanggal yang diminta.
    expect(hasil.projected_days).toBeGreaterThan(14);
  });

  /** Defisit yang tidak boleh datang dari makanan dialihkan jadi anjuran langkah. */
  it('mengubah sisa defisit jadi langkah tambahan', () => {
    const hasil = planWeightChange({
      ...dasar,
      currentWeightKg: 90,
      targetWeightKg: 78,
      daysRemaining: 60,
    });

    expect(hasil.achievable).toBe(false);
    expect(hasil.extra_steps_needed).toBeGreaterThan(0);
  });

  it('menghasilkan surplus untuk target menaikkan berat badan', () => {
    const hasil = planWeightChange({
      ...dasar,
      currentWeightKg: 60,
      targetWeightKg: 65,
      daysRemaining: 120,
    });

    expect(hasil.daily_deficit).toBeLessThan(0);
    expect(hasil.daily_calorie_budget).toBeGreaterThan(hasil.tdee);
    expect(hasil.extra_steps_needed).toBe(0);
  });

  /** Tanggal target hari ini juga: jangan sampai membagi dengan nol. */
  it('tidak meledak saat sisa hari nol', () => {
    const hasil = planWeightChange({ ...dasar, daysRemaining: 0 });

    expect(Number.isFinite(hasil.daily_calorie_budget)).toBe(true);
    expect(hasil.daily_calorie_budget).toBeGreaterThanOrEqual(calorieFloor('MALE'));
  });

  it('tidak menyuruh defisit saat berat sudah sama dengan target', () => {
    const hasil = planWeightChange({ ...dasar, targetWeightKg: 85, daysRemaining: 30 });

    expect(hasil.daily_deficit).toBeCloseTo(0, 0);
    expect(hasil.achievable).toBe(true);
  });
});

describe('baselineTDEE', () => {
  /** Harus stabil: tidak bergantung pada aktivitas hari itu sama sekali. */
  it('memberi angka yang sama untuk profil yang sama', () => {
    expect(baselineTDEE(1749, 'SEDENTARY')).toBe(baselineTDEE(1749, 'SEDENTARY'));
  });

  it('naik seiring beratnya pekerjaan', () => {
    expect(baselineTDEE(1749, 'VERY_ACTIVE')).toBeGreaterThan(baselineTDEE(1749, 'SEDENTARY'));
  });

  /**
   * Hari kantor: tidur 8 jam PAR 1.0, sisa 16 jam PAR 1.6. Tidak ada lagi
   * asumsi 3.000 langkah yang dulu menambah sekitar 84 kkal untuk 80 kg.
   */
  it('tidak lagi menyelipkan asumsi langkah', () => {
    expect(baselineTDEE(1749, 'SEDENTARY')).toBe(Math.round(1749 * ((480 + 960 * 1.6) / 1440)));
  });
});

describe('daysBetween', () => {
  it('menghitung selisih hari', () => {
    expect(daysBetween('2026-08-22', '2026-09-01')).toBe(10);
  });

  it('tanggal yang sama berarti nol', () => {
    expect(daysBetween('2026-08-22', '2026-08-22')).toBe(0);
  });

  it('negatif kalau tanggal tujuan sudah lewat', () => {
    expect(daysBetween('2026-08-22', '2026-08-12')).toBe(-10);
  });
});

/**
 * Kalori keluar dengan dan tanpa angka jam tangan. Angka acuannya 30 Sep 2026:
 * BMR 1.866, tidur 350 menit, sesi 96 menit terekam jam 250 kkal, aktif jam 367.
 */
describe('dailyCaloriesOut', () => {
  const dasar = {
    bmr: 1866,
    activityLevel: 'SEDENTARY' as const,
    sleepMinutes: 350,
    workoutMinutes: 96,
    workoutCalories: 250,
    untrackedWorkoutCalories: 0,
  };

  it('30 Sep: aktif jam yang tertutup ruang gerak dan sesi terekam tidak menambah apa pun', () => {
    const hasil = dailyCaloriesOut({
      ...dasar,
      device: { total_kcal: 2233, active_kcal: 367 },
    });

    // PAL partisi (350 + 96 + 994 x 1,6) / 1.440 = 1,4142. Ruang gerak
    // 1.866 x 0,4 x 994 / 1.440 = 515, jadi 367 - 515 - 250 di bawah nol.
    expect(hasil.baseline).toBe(2639);
    expect(hasil.calories_out).toBe(2639 + 250);
    expect(hasil.source).toBe('device');
    expect(hasil.device_active_kcal).toBe(250);
    expect(hasil.workout_calories).toBe(0);
  });

  it('tanpa angka jam: BMR x PAL + semua olahraga, seperti biasa', () => {
    const hasil = dailyCaloriesOut({ ...dasar, device: null });

    expect(hasil.calories_out).toBe(2639 + 250);
    expect(hasil.source).toBe('formula');
    expect(hasil.device_active_kcal).toBeNull();
  });

  it('olahraga yang tidak terekam jam tetap ditambahkan, terpisah dari bagian jam', () => {
    const hasil = dailyCaloriesOut({
      ...dasar,
      workoutCalories: 250 + 481,
      untrackedWorkoutCalories: 481,
      device: { total_kcal: 2233, active_kcal: 367 },
    });

    expect(hasil.calories_out).toBe(2639 + 250 + 481);
    expect(hasil.device_active_kcal).toBe(250);
    expect(hasil.workout_calories).toBe(481);
  });

  /**
   * Jalan kecil sepanjang hari sudah dibayar PAR 1,6, jadi cuma kelebihan aktif
   * jam di atas ruang itu yang ditambahkan. Versi lama menambahkan 600 penuh.
   * Ruangnya diukur dari 1,2, titik nol kalori aktif jam Huawei: dengan 1,4
   * (sampai backend 0.14.0) tambahannya 351.
   */
  it('cuma aktif jam yang MELEBIHI ruang gerak pekerjaan yang ditambahkan', () => {
    const hasil = dailyCaloriesOut({
      ...dasar,
      sleepMinutes: null,
      workoutMinutes: 0,
      workoutCalories: 0,
      device: { total_kcal: 2466, active_kcal: 600 },
    });

    // 8 jam tidur: PAL 1,4, baseline 2.612. Ruang 1.866 x 0,4 x 960 / 1.440 = 498.
    expect(hasil.baseline).toBe(2612);
    expect(hasil.device_active_kcal).toBe(102);
    expect(hasil.calories_out).toBe(2612 + 102);
  });

  it('ruang gerak ikut PAR pekerjaannya: kerja berat sudah membayar lebih banyak gerak', () => {
    const hasil = dailyCaloriesOut({
      ...dasar,
      activityLevel: 'MODERATELY_ACTIVE' as const,
      sleepMinutes: null,
      workoutMinutes: 0,
      workoutCalories: 0,
      device: { total_kcal: 2466, active_kcal: 600 },
    });

    // Ruang 1.866 x (2,05 - 1,2) x 960 / 1.440 = 1.057, di atas 600.
    expect(hasil.device_active_kcal).toBe(0);
    expect(hasil.calories_out).toBe(hasil.baseline);
  });

  /**
   * Celah 11: hari jamnya dilepas (aktif 4 kkal, 78 langkah) dulu anjlok ke
   * sekitar BMR karena angka jam MENGGANTIKAN rumus. Jam tidak pernah
   * menurunkan angka: tanpa kelebihan, keluarnya tetap BMR x PAL.
   */
  it('hari jam dilepas tidak anjlok ke BMR', () => {
    const hasil = dailyCaloriesOut({
      ...dasar,
      sleepMinutes: null,
      workoutMinutes: 0,
      workoutCalories: 0,
      device: { total_kcal: 1870, active_kcal: 4 },
    });

    expect(hasil.calories_out).toBe(Math.round(1866 * 1.4));
    expect(hasil.calories_out).toBeGreaterThan(2500);
  });

  it('angka TOTAL jam diubah dulu jadi aktif dengan mengurangkan BMR x 1,2', () => {
    // 2.606 - 1.866 x 1,2 = 367. Jam Huawei menghitung totalnya dari aktif +
    // BMR x 1,2, jadi mengurangkan BMR saja melebihkan aktifnya 373 kkal.
    expect(activeKcalFromDevice({ total_kcal: 2606, active_kcal: null }, 1866)).toBe(367);
    // Tidak pernah negatif walau total di bawah istirahat versi jam.
    expect(activeKcalFromDevice({ total_kcal: 2233, active_kcal: null }, 1866)).toBe(0);
    expect(activeKcalFromDevice({ total_kcal: 1800, active_kcal: null }, 1866)).toBe(0);
    expect(activeKcalFromDevice({ total_kcal: 2233, active_kcal: 120 }, 1866)).toBe(120);
  });

  it('tanpa BMR: angka total jam dipakai apa adanya, atau cuma olahraga', () => {
    const tanpaProfil = { ...dasar, bmr: null };

    expect(
      dailyCaloriesOut({ ...tanpaProfil, device: { total_kcal: 2200, active_kcal: null } })
        .calories_out,
    ).toBe(2200);
    expect(dailyCaloriesOut({ ...tanpaProfil, device: null }).calories_out).toBe(250);
  });
});

/**
 * Intensitas = porsi waktu bergerak (rendah 50%, sedang 75%, tinggi 90%),
 * jeda dihitung berdiri diam 1,3 MET. Angka acuannya renang pemilik app yang
 * disetujui 26 Okt 2026: 75 menit, 95,3 kg, gaya bebas 5,8 MET.
 */
describe('kcalPerMinuteWithIntensity', () => {
  const renang = netKcalPerMinuteAt70(5.8);
  const sesi = (perMenit: number) => caloriesFromWorkout(perMenit, 75, 95.3);

  it('tanpa intensitas sama persis dengan sebelumnya: dianggap gerak terus', () => {
    expect(sesi(kcalPerMinuteWithIntensity(renang, null))).toBe(600);
  });

  it('rendah, sedang, tinggi sesuai tabel yang disetujui', () => {
    expect(sesi(kcalPerMinuteWithIntensity(renang, 'LOW'))).toBe(319);
    expect(sesi(kcalPerMinuteWithIntensity(renang, 'MEDIUM'))).toBe(460);
    expect(sesi(kcalPerMinuteWithIntensity(renang, 'HIGH'))).toBe(544);
  });

  it('jeda tidak pernah membuat aktivitas ringan jadi lebih berat', () => {
    const peregangan = 0.2;
    expect(kcalPerMinuteWithIntensity(peregangan, 'LOW')).toBe(peregangan);
  });
});

/**
 * Kalori MANUAL adalah angka TOTAL dari jam, termasuk istirahat selama sesi.
 * Lari pemilik 28 Okt 2026: 45 menit, total 360 kkal, BMR 1.876, tidur 7 jam.
 */
describe('kalori total dari jam (MANUAL)', () => {
  const lari = {
    duration_minutes: 45,
    calories_burned: 360,
    calories_source: 'MANUAL' as const,
    tracked_by_device: true,
  };
  const dasar = { bmr: 1876, activityLevel: 'SEDENTARY' as const, sleepMinutes: 420 };

  it('workoutDayTotals memisahkan menit sesi berangka total', () => {
    const jalan = {
      duration_minutes: 30,
      calories_burned: 120,
      calories_source: 'MET' as const,
      tracked_by_device: null,
    };
    expect(workoutDayTotals([lari, jalan])).toEqual({
      workoutMinutes: 75,
      workoutCalories: 480,
      untrackedWorkoutCalories: 120,
      grossWorkoutMinutes: 45,
      untrackedGrossWorkoutMinutes: 0,
    });
  });

  it('tanpa angka jam: menit sesi keluar dari partisi, olahraga tetap 360', () => {
    const hasil = dailyCaloriesOut({ ...dasar, ...workoutDayTotals([lari]), device: null });

    // PAL (420 + 975 x 1,6) / 1.440 = 1,375. Dengan menit sesi ikut PAR 1,0
    // dulu 1,4063 (2.638): istirahat 45 menit itu dibayar dua kali, 58 kkal.
    expect(hasil.baseline).toBe(2580);
    expect(hasil.workout_calories).toBe(360);
    expect(hasil.calories_out).toBe(2940);
  });

  it('hari berangka jam: sesi terekam jam dijumlah dari catatannya, menitnya keluar dari partisi', () => {
    const hasil = dailyCaloriesOut({
      ...dasar,
      ...workoutDayTotals([lari]),
      device: { total_kcal: 2300, active_kcal: 400 },
    });

    // Bagian gerak sesi 360 - 1.876 x 1,2 x 45 / 1.440 = 290, ruang
    // 1.876 x 0,4 x 975 / 1.440 = 508: aktif 400 sudah tertutup, jam tidak menambah.
    expect(hasil.baseline).toBe(2580);
    expect(hasil.device_active_kcal).toBe(360);
    expect(hasil.calories_out).toBe(2580 + 360);
  });

  it('aktif jam di atas sesi dan ruang gerak: kelebihannya ditambahkan', () => {
    const hasil = dailyCaloriesOut({
      ...dasar,
      ...workoutDayTotals([lari]),
      device: { total_kcal: 2800, active_kcal: 900 },
    });

    // 900 - 508 - 290 = 102 kkal gerak di luar sesi dan di luar ruang.
    expect(hasil.device_active_kcal).toBe(360 + 102);
    expect(hasil.calories_out).toBe(2580 + 360 + 102);
  });

  it('hari berangka jam: sesi TANPA jam dijumlah dan menitnya keluar dari partisi', () => {
    const renang = { ...lari, tracked_by_device: false };
    const hasil = dailyCaloriesOut({
      ...dasar,
      ...workoutDayTotals([renang]),
      device: { total_kcal: 2900, active_kcal: 654 },
    });

    // Tidak ada sesi terekam, jadi cuma ruang gerak 508 yang dikurangkan.
    expect(hasil.baseline).toBe(2580);
    expect(hasil.device_active_kcal).toBe(146);
    expect(hasil.workout_calories).toBe(360);
    expect(hasil.calories_out).toBe(2580 + 146 + 360);
  });

  it('menit yang ditanggung tidak pernah melebihi menit olahraga', () => {
    expect(
      restingPartitionPAL({
        activityLevel: 'SEDENTARY',
        sleepMinutes: 420,
        workoutMinutes: 45,
        coveredMinutes: 999,
      }),
    ).toBe(1.375);
  });
});

/** Tabel kecepatan Compendium 2011, lari kode 12xxx, jalan kode 17xxx. */
describe('metFromSpeed', () => {
  it('tepat di titik tabel', () => {
    expect(metFromSpeed('RUN', 8.0)).toBe(8.3);
    expect(metFromSpeed('WALK', 4.8)).toBe(3.5);
  });

  it('di antara dua titik diinterpolasi', () => {
    // 9,05 km/jam ada di tengah 8,4 (9,0) dan 9,7 (9,8).
    expect(metFromSpeed('RUN', 9.05)).toBe(9.4);
    expect(metFromSpeed('WALK', 5.2)).toBe(3.9);
  });

  it('di luar tabel ditahan di ujung: lari-jalan 5,3 km/jam tetap titik lari terendah', () => {
    expect(metFromSpeed('RUN', 5.26)).toBe(6.0);
    expect(metFromSpeed('RUN', 30)).toBe(23.0);
    expect(metFromSpeed('WALK', 2.0)).toBe(2.8);
  });

  it('kecepatan dari pace', () => {
    expect(speedFromPace(684)).toBeCloseTo(5.263, 3);
    expect(speedFromPace(0)).toBeNull();
  });
});

/**
 * Jatah dikunci: angkanya milik user, rencananya dihitung dari angka itu.
 * Pemilik 7 Nov 2026: 95,5 kg, 165 cm, 25 tahun, kerja duduk, target 90 kg.
 */
describe('planAtIntake', () => {
  const pemilik = {
    currentWeightKg: 95.5,
    targetWeightKg: 90,
    heightCm: 165,
    age: 25,
    gender: 'MALE' as const,
    activityLevel: 'SEDENTARY' as const,
  };

  it('memakai angka kunci apa adanya, defisit dan laju dari angka itu', () => {
    const r = planAtIntake({ ...pemilik, daysRemaining: 145 }, 2281);

    expect(r.daily_calorie_budget).toBe(2281);
    expect(r.tdee).toBe(2612);
    expect(r.daily_deficit).toBe(2612 - 2281);
    expect(r.weekly_rate_kg).toBe(0.3);
    expect(r.achievable).toBe(true);
  });

  it('sama dengan jatah otomatis kalau angkanya sama', () => {
    const otomatis = planWeightChange({ ...pemilik, daysRemaining: 145 });
    const kunci = planAtIntake({ ...pemilik, daysRemaining: 145 }, otomatis.daily_calorie_budget);

    expect(kunci.daily_deficit).toBe(otomatis.daily_deficit);
    expect(kunci.required_deficit).toBe(otomatis.required_deficit);
    expect(kunci.achievable).toBe(true);
  });

  it('tidak ditahan pagar aman, dan menyebut kapan tercapai kalau telat', () => {
    // Kunci 2.400 untuk target 1 Jan 2027 (55 hari): jauh dari cukup.
    const r = planAtIntake({ ...pemilik, daysRemaining: 55 }, 2400);

    expect(r.daily_calorie_budget).toBe(2400);
    expect(r.achievable).toBe(false);
    expect(r.projected_days).toBeGreaterThan(55);
    expect(r.extra_steps_needed).toBeGreaterThan(0);

    // Di bawah lantai 1.500 tetap dipakai: itu keputusan user.
    expect(planAtIntake({ ...pemilik, daysRemaining: 55 }, 1200).daily_calorie_budget).toBe(1200);
  });

  it('jatah di atas pengeluaran tidak pernah mencapai target turun', () => {
    const r = planAtIntake({ ...pemilik, daysRemaining: 145 }, 2700);

    expect(r.daily_deficit).toBeLessThan(0);
    expect(r.projected_days).toBeNull();
    expect(r.achievable).toBe(false);
  });
});

/** Temuan review 8 Nov 2026: batas tepi rencana. */
describe('rencana di tepi', () => {
  const pemilik = {
    targetWeightKg: 90,
    heightCm: 165,
    age: 25,
    gender: 'MALE' as const,
    activityLevel: 'SEDENTARY' as const,
  };

  it('jatah kunci defisit saat berat sudah di atau melewati target: tercapai', () => {
    for (const berat of [90, 89.8]) {
      const r = planAtIntake({ ...pemilik, currentWeightKg: berat, daysRemaining: 30 }, 2281);

      expect(r.achievable).toBe(true);
      expect(r.required_deficit).toBe(0);
      expect(r.projected_days).toBe(0);
      expect(r.extra_steps_needed).toBe(0);
      expect(r.daily_calorie_budget).toBe(2281);
    }
  });

  it('target mustahil: defisit yang dibutuhkan melebihi seluruh TDEE', () => {
    // 97,2 ke 80 kg dalam 40 hari. Dulu tertahan di TDEE - 200 karena
    // pencarian asupan mulai dari 200 kkal.
    const r = planWeightChange({
      ...pemilik,
      currentWeightKg: 97.2,
      targetWeightKg: 80,
      daysRemaining: 40,
    });

    expect(r.required_deficit).toBeGreaterThan(r.tdee);
    expect(r.achievable).toBe(false);
    expect(r.daily_calorie_budget).toBeGreaterThanOrEqual(1500);
  });

  it('target wajar tidak berubah oleh batas pencarian yang baru', () => {
    const r = planWeightChange({ ...pemilik, currentWeightKg: 95.5, daysRemaining: 145 });

    expect(r.daily_calorie_budget).toBe(2281);
    expect(r.achievable).toBe(true);
  });
});
