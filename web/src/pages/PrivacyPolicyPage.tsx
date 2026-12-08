import type { ReactNode } from 'react';

import logoMark from '@/assets/logo-mark.png';
import './PrivacyPolicyPage.css';

/**
 * Halaman publik, sengaja di luar AppLayout dan gerbang auth (lihat App.tsx).
 *
 * Dibutuhkan buat lampiran pengajuan Huawei Health Service Kit, jadi harus
 * bisa dibuka tanpa login oleh reviewer eksternal. Isinya dobel bahasa
 * (Indonesia dulu, lalu English) di satu halaman yang sama, bukan di balik
 * toggle — reviewer harus bisa langsung baca versi Inggrisnya tanpa perlu
 * tahu ada tombol ganti bahasa.
 */
export const PrivacyPolicyPage = () => (
  <div className="privacy">
    <div className="privacy-panel">
      <div className="privacy-brand">
        <img src={logoMark} alt="" className="privacy-mark" />
        <span className="t-h2">GriviTness</span>
      </div>

      <h1 className="t-h1">Kebijakan Privasi</h1>
      <p className="t-caption c-tertiary">Terakhir diperbarui: 8 Desember 2026</p>

      <Seksi judul="1. Tentang Aplikasi Ini">
        <p className="t-body c-secondary">
          GriviTness adalah aplikasi pencatatan kebugaran pribadi (berat badan, makanan, olahraga,
          tidur, air minum, mood, foto badan) yang membantu penggunanya memantau progres dan
          menghitung kebutuhan kalori harian. Kebijakan ini menjelaskan data apa saja yang
          dikumpulkan, untuk apa dipakai, dan bagaimana data itu dijaga.
        </p>
      </Seksi>

      <Seksi judul="2. Data yang Dikumpulkan">
        <ul className="privacy-list t-body c-secondary">
          <li>Data akun: nama, email, kata sandi (disimpan sebagai hash, bukan teks biasa)</li>
          <li>Data profil: tinggi badan, tanggal lahir, jenis kelamin, jenis pekerjaan</li>
          <li>
            Catatan harian: berat badan, makanan (termasuk foto makanan opsional), olahraga,
            langkah, tidur, air minum, mood, foto badan, ukuran tubuh
          </li>
          <li>
            Data perangkat/jam tangan kesehatan: langkah, kalori aktif, rekaman olahraga, jarak, dan
            detak jantung — dibaca lewat Android Health Connect / Huawei Health Kit, hanya setelah
            pengguna memberi izin secara eksplisit di tingkat sistem operasi
          </li>
          <li>Riwayat percakapan dengan asisten chat AI di dalam aplikasi</li>
        </ul>
      </Seksi>

      <Seksi judul="3. Bagaimana Data Digunakan">
        <ul className="privacy-list t-body c-secondary">
          <li>Menghitung kebutuhan kalori dan target harian (BMR, TDEE, jatah makro)</li>
          <li>Menampilkan progres, ringkasan, dan riwayat kepada pengguna yang bersangkutan</li>
          <li>
            Foto makanan dan foto badan dikirim ke penyedia AI pihak ketiga (Groq) khusus untuk
            dianalisis saat itu juga (membaca nama/porsi makanan, atau kesan visual foto badan).
            Foto tidak disimpan oleh penyedia AI tersebut di luar proses analisis
          </li>
          <li>
            Menyinkronkan data langkah, kalori aktif, dan olahraga dari jam tangan/perangkat
            kesehatan
          </li>
          <li>
            Pesan ke asisten chat diproses oleh penyedia AI pihak ketiga (Groq) untuk menghasilkan
            balasan
          </li>
        </ul>
      </Seksi>

      <Seksi judul="4. Data Kesehatan dari Health Connect / Huawei Health Kit">
        <p className="t-body c-secondary">
          Data kesehatan yang dibaca lewat Health Connect atau Huawei Health Kit (langkah, kalori
          terbakar, rekaman olahraga, jarak, detak jantung) dipakai <b>semata-mata</b> untuk
          menghitung dan menampilkan metrik kebugaran milik pengguna yang bersangkutan di dalam
          aplikasi. Data ini tidak dijual, tidak dibagikan ke pihak ketiga untuk tujuan periklanan,
          dan tidak dipakai di luar fungsi pencatatan kebugaran yang dijelaskan di kebijakan ini.
          Pengguna dapat mencabut izin akses ini kapan saja lewat pengaturan Health Connect di
          perangkat Android miliknya.
        </p>
      </Seksi>

      <Seksi judul="5. Penyimpanan dan Keamanan">
        <p className="t-body c-secondary">
          Data disimpan di server pribadi (Directus, self-hosted), bukan di penyedia cloud publik
          pihak ketiga yang membagikan data ke pengiklan. Kata sandi disimpan sebagai hash (bcrypt),
          dan sesi memakai token JWT dengan masa berlaku terbatas. Data pribadi tidak dijual maupun
          dibagikan ke pihak ketiga untuk tujuan pemasaran.
        </p>
      </Seksi>

      <Seksi judul="6. Retensi dan Penghapusan Data">
        <p className="t-body c-secondary">
          Data disimpan selama akun masih aktif. Pengguna dapat meminta penghapusan akun beserta
          seluruh datanya dengan menghubungi kontak di bagian bawah halaman ini.
        </p>
      </Seksi>

      <Seksi judul="7. Privasi Anak">
        <p className="t-body c-secondary">
          Aplikasi ini tidak ditujukan untuk anak di bawah 13 tahun, dan tidak sengaja mengumpulkan
          data dari pengguna di bawah usia tersebut.
        </p>
      </Seksi>

      <Seksi judul="8. Perubahan Kebijakan">
        <p className="t-body c-secondary">
          Kebijakan ini dapat diperbarui sewaktu-waktu. Tanggal pembaruan terakhir selalu tercantum
          di bagian atas halaman ini.
        </p>
      </Seksi>

      <Seksi judul="9. Kontak">
        <p className="t-body c-secondary">
          Pertanyaan seputar privasi dan data dapat dikirim ke{' '}
          <a href="mailto:grivilabs@gmail.com" className="privacy-link">
            grivilabs@gmail.com
          </a>
          .
        </p>
      </Seksi>

      <hr className="privacy-divider" />

      <h2 className="t-h1">Privacy Policy</h2>
      <p className="t-caption c-tertiary">Last updated: December 8, 2026</p>

      <Seksi judul="1. About This App">
        <p className="t-body c-secondary">
          GriviTness is a personal fitness tracking app (weight, food, exercise, sleep, water
          intake, mood, body photos) that helps its user monitor progress and calculate daily
          calorie needs. This policy explains what data is collected, how it is used, and how it is
          protected.
        </p>
      </Seksi>

      <Seksi judul="2. Data We Collect">
        <ul className="privacy-list t-body c-secondary">
          <li>Account data: name, email, password (stored hashed, never in plain text)</li>
          <li>Profile data: height, date of birth, gender, occupation/activity level</li>
          <li>
            Daily logs: body weight, food entries (including optional food photos), workouts, step
            count, sleep, water intake, mood, body photos, body measurements
          </li>
          <li>
            Wearable/health device data: steps, active calories, workout records, distance, and
            heart rate — read via Android Health Connect / Huawei Health Kit, only after the user
            explicitly grants permission at the operating-system level
          </li>
          <li>Conversation history with the in-app AI chat assistant</li>
        </ul>
      </Seksi>

      <Seksi judul="3. How We Use Data">
        <ul className="privacy-list t-body c-secondary">
          <li>Calculating calorie needs and daily targets (BMR, TDEE, macro budgets)</li>
          <li>Displaying progress, summaries, and history back to the same user</li>
          <li>
            Food and body photos are sent to a third-party AI provider (Groq) solely for real-time
            analysis (reading food name/portion, or a visual impression of a body photo). Photos are
            not retained by the AI provider beyond that analysis
          </li>
          <li>Syncing step count, active calories, and workouts from wearables/health devices</li>
          <li>
            Chat messages are processed by a third-party AI provider (Groq) to generate replies
          </li>
        </ul>
      </Seksi>

      <Seksi judul="4. Health Data from Health Connect / Huawei Health Kit">
        <p className="t-body c-secondary">
          Health data read via Health Connect or Huawei Health Kit (steps, calories burned, workout
          records, distance, heart rate) is used <b>solely</b> to calculate and display that same
          user&apos;s personal fitness metrics within the app. This data is not sold, not shared
          with third parties for advertising purposes, and not used beyond the fitness-tracking
          functionality described in this policy. Users may revoke this access at any time through
          the Health Connect settings on their Android device.
        </p>
      </Seksi>

      <Seksi judul="5. Storage and Security">
        <p className="t-body c-secondary">
          Data is stored on a private server (Directus, self-hosted), not a third-party public cloud
          provider that shares data with advertisers. Passwords are stored as hashes (bcrypt), and
          sessions use JWT tokens with a limited lifetime. Personal data is not sold or shared with
          third parties for marketing purposes.
        </p>
      </Seksi>

      <Seksi judul="6. Data Retention and Deletion">
        <p className="t-body c-secondary">
          Data is retained for as long as the account remains active. Users may request deletion of
          their account and all associated data by contacting the email at the bottom of this page.
        </p>
      </Seksi>

      <Seksi judul="7. Children's Privacy">
        <p className="t-body c-secondary">
          This app is not directed at children under the age of 13, and does not knowingly collect
          data from users under that age.
        </p>
      </Seksi>

      <Seksi judul="8. Changes to This Policy">
        <p className="t-body c-secondary">
          This policy may be updated from time to time. The most recent update date is always shown
          at the top of this page.
        </p>
      </Seksi>

      <Seksi judul="9. Contact">
        <p className="t-body c-secondary">
          Questions about privacy and data can be sent to{' '}
          <a href="mailto:grivilabs@gmail.com" className="privacy-link">
            grivilabs@gmail.com
          </a>
          .
        </p>
      </Seksi>
    </div>
  </div>
);

const Seksi = ({ judul, children }: { judul: string; children: ReactNode }) => (
  <div className="stack-sm privacy-section">
    <h3 className="t-h3">{judul}</h3>
    {children}
  </div>
);
