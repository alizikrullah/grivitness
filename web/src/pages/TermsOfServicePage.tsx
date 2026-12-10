import type { ReactNode } from 'react';

import logoMark from '@/assets/logo-mark.png';
import './LegalPage.css';

/**
 * Halaman publik, sengaja di luar AppLayout dan gerbang auth (lihat App.tsx).
 *
 * Dibutuhkan buat lampiran pengajuan Huawei Health Service Kit (field "agreement
 * link"), jadi harus bisa dibuka tanpa login oleh reviewer eksternal. Isinya dobel
 * bahasa (Indonesia dulu, lalu English) di satu halaman yang sama, bukan di balik
 * toggle — reviewer harus bisa langsung baca versi Inggrisnya tanpa perlu tahu ada
 * tombol ganti bahasa. Sama persis polanya dengan PrivacyPolicyPage.tsx, CSS-nya
 * di-share lewat LegalPage.css.
 */
export const TermsOfServicePage = () => (
  <div className="privacy">
    <div className="privacy-panel">
      <div className="privacy-brand">
        <img src={logoMark} alt="" className="privacy-mark" />
        <span className="t-h2">GriviTness</span>
      </div>

      <h1 className="t-h1">Syarat &amp; Ketentuan</h1>
      <p className="t-caption c-tertiary">Terakhir diperbarui: 10 Desember 2026</p>

      <Seksi judul="1. Penerimaan Syarat">
        <p className="t-body c-secondary">
          Dengan membuat akun dan menggunakan GriviTness, kamu menyetujui syarat &amp; ketentuan
          ini secara keseluruhan. Kalau tidak setuju dengan salah satu bagiannya, mohon tidak
          membuat akun atau menggunakan aplikasi ini.
        </p>
      </Seksi>

      <Seksi judul="2. Tentang Layanan Ini">
        <p className="t-body c-secondary">
          GriviTness adalah aplikasi pencatatan kebugaran pribadi (berat badan, makanan, olahraga,
          tidur, air minum, mood, foto badan) yang membantu penggunanya memantau progres dan
          menghitung kebutuhan kalori harian. Aplikasi ini adalah proyek pribadi/portofolio milik
          perseorangan, bukan produk komersial yang dikelola oleh badan usaha.
        </p>
      </Seksi>

      <Seksi judul="3. Akun Pengguna">
        <p className="t-body c-secondary">
          Pengguna wajib memberikan informasi yang benar saat mendaftar dan bertanggung jawab
          menjaga kerahasiaan kata sandi akunnya sendiri. Aplikasi ini tidak ditujukan untuk anak
          di bawah 13 tahun.
        </p>
      </Seksi>

      <Seksi judul="4. Penggunaan yang Diperbolehkan dan Dilarang">
        <p className="t-body c-secondary">
          Aplikasi ini cuma boleh dipakai untuk pencatatan kebugaran pribadi yang sah. Pengguna
          setuju untuk tidak mencoba meretas, membebani, atau menyalahgunakan sistem, dan tidak
          mengunggah konten yang melanggar hukum atau hak pihak lain.
        </p>
      </Seksi>

      <Seksi judul="5. Konten Pengguna">
        <p className="t-body c-secondary">
          Foto makanan, foto badan, dan catatan lain yang diunggah tetap menjadi milik pengguna.
          Dengan mengunggahnya, pengguna memberi izin kepada aplikasi untuk memproses dan
          menyimpan konten tersebut semata-mata demi menjalankan fungsi aplikasi (termasuk
          analisis oleh AI pihak ketiga seperti dijelaskan di Kebijakan Privasi).
        </p>
      </Seksi>

      <Seksi judul="6. Integrasi Pihak Ketiga">
        <p className="t-body c-secondary">
          Aplikasi ini terhubung ke layanan pihak ketiga seperti Android Health Connect, Huawei
          Health Kit, dan penyedia AI (Groq) untuk fitur tertentu. Layanan pihak ketiga tersebut
          memiliki syarat dan kebijakannya masing-masing, di luar kendali GriviTness.
        </p>
      </Seksi>

      <Seksi judul="7. Penafian Kesehatan dan Kebugaran">
        <p className="t-body c-secondary">
          GriviTness <b>bukan</b> aplikasi medis dan tidak memberikan saran, diagnosis, atau
          perawatan medis profesional. Perhitungan kalori, target harian, dan metrik lain yang
          ditampilkan bersifat estimasi, bukan pengganti konsultasi dengan dokter atau ahli gizi.
          Pengguna memakai aplikasi ini atas risikonya sendiri.
        </p>
      </Seksi>

      <Seksi judul="8. Batasan Tanggung Jawab">
        <p className="t-body c-secondary">
          Karena GriviTness adalah proyek pribadi/portofolio dan bukan produk komersial, aplikasi
          ini disediakan &quot;sebagaimana adanya&quot; tanpa jaminan apa pun. Pemilik tidak
          bertanggung jawab atas kerugian yang timbul dari penggunaan aplikasi ini.
        </p>
      </Seksi>

      <Seksi judul="9. Perubahan dan Penghentian Layanan">
        <p className="t-body c-secondary">
          Mengingat sifatnya sebagai proyek pribadi, pemilik berhak mengubah, menghentikan
          sementara, atau menghentikan layanan ini kapan saja tanpa pemberitahuan sebelumnya.
        </p>
      </Seksi>

      <Seksi judul="10. Hukum yang Berlaku">
        <p className="t-body c-secondary">
          Syarat &amp; ketentuan ini tunduk pada dan ditafsirkan sesuai dengan hukum Republik
          Indonesia.
        </p>
      </Seksi>

      <Seksi judul="11. Perubahan Ketentuan">
        <p className="t-body c-secondary">
          Syarat &amp; ketentuan ini dapat diperbarui sewaktu-waktu. Tanggal pembaruan terakhir
          selalu tercantum di bagian atas halaman ini.
        </p>
      </Seksi>

      <Seksi judul="12. Kontak">
        <p className="t-body c-secondary">
          Pertanyaan seputar syarat &amp; ketentuan ini dapat dikirim ke{' '}
          <a href="mailto:grivilabs@gmail.com" className="privacy-link">
            grivilabs@gmail.com
          </a>
          .
        </p>
      </Seksi>

      <hr className="privacy-divider" />

      <h2 className="t-h1">Terms of Service</h2>
      <p className="t-caption c-tertiary">Last updated: December 10, 2026</p>

      <Seksi judul="1. Acceptance of Terms">
        <p className="t-body c-secondary">
          By creating an account and using GriviTness, you agree to these terms of service in
          full. If you do not agree with any part of them, please do not create an account or use
          this app.
        </p>
      </Seksi>

      <Seksi judul="2. About This Service">
        <p className="t-body c-secondary">
          GriviTness is a personal fitness tracking app (weight, food, exercise, sleep, water
          intake, mood, body photos) that helps its user monitor progress and calculate daily
          calorie needs. This app is a personal/portfolio project owned by an individual, not a
          commercial product operated by a registered business entity.
        </p>
      </Seksi>

      <Seksi judul="3. User Accounts">
        <p className="t-body c-secondary">
          Users must provide accurate information when registering and are responsible for
          keeping their own account password confidential. This app is not directed at children
          under the age of 13.
        </p>
      </Seksi>

      <Seksi judul="4. Acceptable and Prohibited Use">
        <p className="t-body c-secondary">
          This app may only be used for legitimate personal fitness tracking. Users agree not to
          attempt to hack, overload, or misuse the system, and not to upload content that violates
          the law or the rights of others.
        </p>
      </Seksi>

      <Seksi judul="5. User Content">
        <p className="t-body c-secondary">
          Food photos, body photos, and other entries uploaded remain the user&apos;s property. By
          uploading them, the user grants the app permission to process and store that content
          solely to operate the app&apos;s functionality (including analysis by third-party AI as
          described in the Privacy Policy).
        </p>
      </Seksi>

      <Seksi judul="6. Third-Party Integrations">
        <p className="t-body c-secondary">
          This app connects to third-party services such as Android Health Connect, Huawei Health
          Kit, and an AI provider (Groq) for certain features. Those third-party services have
          their own separate terms and policies, outside GriviTness&apos;s control.
        </p>
      </Seksi>

      <Seksi judul="7. Health and Fitness Disclaimer">
        <p className="t-body c-secondary">
          GriviTness is <b>not</b> a medical app and does not provide professional medical advice,
          diagnosis, or treatment. Calorie calculations, daily targets, and other metrics shown are
          estimates, not a substitute for consulting a doctor or registered dietitian. Users use
          this app at their own risk.
        </p>
      </Seksi>

      <Seksi judul="8. Limitation of Liability">
        <p className="t-body c-secondary">
          Because GriviTness is a personal/portfolio project and not a commercial product, the app
          is provided &quot;as is&quot; without warranties of any kind. The owner is not liable for
          any loss or damage arising from the use of this app.
        </p>
      </Seksi>

      <Seksi judul="9. Changes to and Termination of Service">
        <p className="t-body c-secondary">
          Given its nature as a personal project, the owner reserves the right to modify,
          suspend, or discontinue this service at any time without prior notice.
        </p>
      </Seksi>

      <Seksi judul="10. Governing Law">
        <p className="t-body c-secondary">
          These terms of service are governed by and construed in accordance with the laws of the
          Republic of Indonesia.
        </p>
      </Seksi>

      <Seksi judul="11. Changes to These Terms">
        <p className="t-body c-secondary">
          These terms of service may be updated from time to time. The most recent update date is
          always shown at the top of this page.
        </p>
      </Seksi>

      <Seksi judul="12. Contact">
        <p className="t-body c-secondary">
          Questions about these terms of service can be sent to{' '}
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
