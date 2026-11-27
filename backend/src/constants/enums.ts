/**
 * Sumber kebenaran semua enum GriviTness.
 *
 * Dipakai di tiga tempat sekaligus:
 *   1. directus/schema.ts, jadi dropdown choices di collection Directus
 *   2. *.validation.ts, jadi z.enum() yang memvalidasi request masuk
 *   3. types/, jadi tipe TypeScript
 *
 * Directus tidak punya tipe enum Postgres, jadi di database ini cuma kolom string.
 * Jaminan nilainya benar-benar ada di Zod, bukan di database. Karena itu setiap
 * field enum WAJIB divalidasi Zod sebelum menyentuh Directus.
 */

export const GENDER = ['MALE', 'FEMALE', 'OTHER'] as const;
export type Gender = (typeof GENDER)[number];

/**
 * Menentukan PAR sisa hari pada kalkulasi TDEE faktorial. Lihat CLAUDE.md section 8.
 *
 * PERHATIAN, artinya berubah sejak metode faktorial dipakai. Ini BUKAN lagi
 * "seberapa aktif kamu secara keseluruhan", melainkan "seberapa aktif kamu di
 * luar tidur dan olahraga", praktisnya: seperti apa pekerjaanmu. Tidur dan
 * olahraga sudah punya potongan waktunya sendiri. Jalan-jalan kecil sepanjang
 * hari termasuk di sini.
 */
export const ACTIVITY_LEVEL = [
  'SEDENTARY',
  'LIGHTLY_ACTIVE',
  'MODERATELY_ACTIVE',
  'VERY_ACTIVE',
  'EXTRA_ACTIVE',
] as const;
export type ActivityLevel = (typeof ACTIVITY_LEVEL)[number];

/** Siapa yang menulis satu pesan di riwayat percakapan. */
export const CHAT_ROLE = ['USER', 'ASSISTANT'] as const;
export type ChatRole = (typeof CHAT_ROLE)[number];

export const MEAL_TYPE = ['BREAKFAST', 'LUNCH', 'DINNER', 'SNACK'] as const;
export type MealType = (typeof MEAL_TYPE)[number];

/**
 * Jawaban user saat catatan makan satu hari jauh di bawah jatahnya.
 *
 * COMPLETE    memang segitu makannya, hari itu dihitung seperti biasa
 * INCOMPLETE  ada yang lupa dicatat; hari itu dikeluarkan dari rata-rata
 *             riwayat, rekap, dan chat, karena nol kalori yang tidak dicatat
 *             bukan defisit
 */
export const FOOD_DAY_STATUS = ['COMPLETE', 'INCOMPLETE'] as const;
export type FoodDayStatus = (typeof FOOD_DAY_STATUS)[number];

/**
 * Satuan berat atau volume satu porsi makanan.
 *
 * Minuman ditakar dalam ml, dan model diminta nilai gizi per 100 ml untuk
 * item seperti itu, bukan per 100 g. Untuk air dan minuman encer bedanya
 * tidak terasa, tapi untuk sirup dan minyak terasa.
 */
export const FOOD_UNIT = ['g', 'ml'] as const;
export type FoodUnit = (typeof FOOD_UNIT)[number];

/**
 * Arah perubahan badan menurut model saat membandingkan foto dua tanggal.
 *
 * Ini LABEL untuk pendapat, bukan pengukuran. Tidak pernah dipakai di hitungan
 * mana pun, dan sengaja tidak ada persen atau angka apa pun di sampingnya.
 * Angka yang bisa dipercaya untuk hal ini adalah lingkar pinggang dari pita.
 */
export const BODY_DIRECTION = ['LEANER', 'SAME', 'FULLER', 'UNCLEAR'] as const;
export type BodyDirection = (typeof BODY_DIRECTION)[number];

export const WORKOUT_INTENSITY = ['LOW', 'MEDIUM', 'HIGH'] as const;
export type WorkoutIntensity = (typeof WORKOUT_INTENSITY)[number];

export const WORKOUT_CATEGORY = ['CARDIO', 'STRENGTH', 'FLEXIBILITY', 'SPORTS', 'OTHER'] as const;
export type WorkoutCategory = (typeof WORKOUT_CATEGORY)[number];

/**
 * Cara sebuah olahraga diukur, dan karena itu cara form menanyakannya.
 *
 *   TIME  menit terus-menerus: jalan, lari, renang, yoga, futsal
 *   REPS  set x ulangan (plus beban kg opsional): push up, squat, deadlift
 *   HOLD  set x detik tahan: plank
 *
 * "Push up 5 kali" tidak bisa ditulis sebagai menit, dan MET per menit memang
 * untuk gerak terus-menerus. Untuk REPS dan HOLD, menit diturunkan backend dari
 * ulangan x detik per ulangan; jeda antar set tidak dihitung karena sudah
 * termasuk PAR sisa hari.
 */
export const WORKOUT_MEASURE = ['TIME', 'REPS', 'HOLD'] as const;
export type WorkoutMeasure = (typeof WORKOUT_MEASURE)[number];

/**
 * Asal angka kalori sebuah log olahraga.
 *
 * MET     dihitung backend dari nilai library/custom, durasi, dan berat user.
 * MANUAL  diketik user, biasanya angka dari jam tangannya. Tidak boleh dihitung
 *         ulang diam-diam ketika durasi atau berat badannya berubah: angka itu
 *         pengukuran (sekasar apa pun), bukan turunan.
 */
export const CALORIE_SOURCE = ['MET', 'MANUAL'] as const;
export type CalorieSource = (typeof CALORIE_SOURCE)[number];

/**
 * Olahraga berjarak di workout_library: lari atau jalan.
 *
 * Penandanya di library, bukan nama, supaya form tahu kapan menanyakan jarak,
 * pace, dan HR, dan supaya MET bisa diturunkan dari kecepatan sesungguhnya
 * (metFromSpeed di utils/calories.ts). Lari Santai/Cepat dan Jalan
 * Santai/Cepat digabung karena "santai" dan "cepat" cuma tebakan kecepatan;
 * begitu pace diketahui, tebakan itu tidak perlu lagi.
 */
export const DISTANCE_KIND = ['RUN', 'WALK'] as const;
export type DistanceKind = (typeof DISTANCE_KIND)[number];

/**
 * Kondisi tubuh satu hari, dipilih di layar Mood. Kosong (null) berarti normal.
 *
 *   REST  hari istirahat yang disengaja, misalnya pemulihan habis lari.
 *         Satu baris per hari di rest_days.
 *   SICK  lagi sakit. Disimpan sebagai RENTANG di sick_periods, berlaku
 *         terus sampai status lain dipilih di hari sembuh.
 *
 * Dua-duanya cuma TANDA untuk chat dan overview; tidak ada hitungan yang
 * berubah. Satu hari cuma punya satu status.
 */
export const WORKOUT_DAY_STATUS = ['REST', 'SICK'] as const;
export type WorkoutDayStatus = (typeof WORKOUT_DAY_STATUS)[number];

/**
 * Nasib satu sesi olahraga Health Connect saat sinkron.
 *
 *   CREATED    dibuatkan catatan olahraga baru.
 *   DUPLICATE  sudah ada catatan manual atau foto di jam yang sama, jadi
 *              tidak dibuat lagi.
 *
 * Dua-duanya dicatat di health_connect_imports, supaya sesi yang sudah
 * diproses (termasuk yang kemudian dihapus user) tidak diimpor ulang.
 */
export const HC_IMPORT_OUTCOME = ['CREATED', 'DUPLICATE'] as const;
export type HcImportOutcome = (typeof HC_IMPORT_OUTCOME)[number];

/**
 * PAR (Physical Activity Ratio) untuk SISA hari, jam yang tidak terpakai untuk
 * tidur atau olahraga.
 *
 * Kenapa bukan pengali 1.2/1.375/1.55/1.725/1.9 seperti dulu: angka-angka itu
 * konvensi yang beredar turun-temurun tanpa sumber primer, dan lebih parah lagi,
 * dia mendeskripsikan SELURUH hari. Begitu kalori olahraga dan langkah ikut
 * ditambahkan di atasnya, jam yang sama dihitung dua kali dan defisit user
 * terlihat lebih besar daripada yang sebenarnya.
 *
 * Sekarang 24 jam dibagi habis dan tiap potongan punya PAR sendiri, mengikuti
 * metode faktorial FAO/WHO/UNU, Human Energy Requirements (Roma 2001, terbit
 * 2004), bab 5 dan Annex 5. Karena jamnya dipartisi, dobel hitung bukan cuma
 * dihindari, memang tidak mungkin terjadi.
 *
 * Nilai di bawah adalah rata-rata tertimbang dari kegiatan yang mengisi sisa
 * hari: kerja, makan, memasak, mandi, beres-beres, bersantai, TERMASUK
 * jalan-jalan kecil sepanjang hari. Langkah tidak lagi punya potongan sendiri,
 * jadi PAR inilah yang menanggungnya, seperti tabel PAR pekerjaan FAO/WHO
 * yang memang sudah memuat gerak insidental. Hari kantor tanpa olahraga dengan
 * tidur 8 jam mendarat di 1.40, tepat di dasar pita "sedentary or light
 * activity lifestyle" (1.40–1.69). Sengaja di dasar: untuk aplikasi penurunan
 * berat badan, salah taksir ke bawah lebih aman daripada ke atas.
 */
export const ACTIVITY_PAR: Record<ActivityLevel, number> = {
  SEDENTARY: 1.6,
  LIGHTLY_ACTIVE: 1.8,
  MODERATELY_ACTIVE: 2.05,
  VERY_ACTIVE: 2.35,
  EXTRA_ACTIVE: 2.7,
};

/**
 * Penjelasan tiap level dalam bahasa yang bisa dijawab user.
 *
 * Pertanyaan "seberapa aktif kamu?" hampir mustahil dijawab jujur, hampir
 * semua orang menaksir dirinya terlalu tinggi, dan satu tingkat saja meleset
 * menggeser TDEE ratusan kalori. Menyebut contoh pekerjaan membuat pertanyaannya
 * konkret, dan sekarang memang itu yang ditanyakan.
 */
export const ACTIVITY_LEVEL_LABEL: Record<ActivityLevel, string> = {
  SEDENTARY: 'Duduk hampir sepanjang hari (kantor, kerja dari rumah, sopir)',
  LIGHTLY_ACTIVE: 'Banyak berdiri, sesekali berpindah (guru, kasir, penjaga toko)',
  MODERATELY_ACTIVE: 'Banyak bergerak dan mengangkat ringan (perawat, pramusaji, montir)',
  VERY_ACTIVE: 'Kerja fisik hampir sepanjang hari (kurir, tukang, petani)',
  EXTRA_ACTIVE: 'Kerja fisik berat tanpa henti (buruh bangunan, kuli angkut, atlet)',
};
