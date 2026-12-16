# GasLab — Presentasi Interaktif Persamaan Gas

Media pembelajaran interaktif tentang **Persamaan Gas** (Hukum Boyle, Charles, Gay-Lussac, Avogadro, gas gabungan, gas ideal, dan gas nyata) yang dibuat 100% dengan HTML, CSS, dan JavaScript murni. Tidak memerlukan build tool, framework, atau server khusus—cukup buka `index.html` atau unggah ke hosting statis seperti GitHub Pages/Netlify.

Disusun untuk memenuhi tugas presentasi Fisika Dasar dengan enam bagian berurutan: **Pendahuluan → Teori → Simulasi → Contoh Soal → Kuis → Kesimpulan**.

---

## 1. Fitur Utama

- **Menu utama interaktif** dengan kartu navigasi ke enam bagian, remah jalan (progress) kunjungan, tombol **Daftar Isi** dan **layar penuh** yang selalu tersedia di bilah atas.
- **Pendahuluan**: judul, identitas penyusun, empat fenomena gas sehari-hari (ban, balon udara, tabung LPG, panci presto), linimasa sejarah Boyle–Charles–Gay-Lussac–Avogadro, serta lima tujuan pembelajaran.
- **Teori** (7 tab):
  1. Besaran, satuan, dan konversi (°C → K, atm ↔ Pa ↔ mmHg, L ↔ m³)
  2. Hukum Boyle `P₁V₁ = P₂V₂` + grafik P–V
  3. Hukum Charles `V₁/T₁ = V₂/T₂` + grafik V–T
  4. Hukum Gay-Lussac `P₁/T₁ = P₂/T₂` + grafik P–T
  5. Hukum Gas Gabungan `P₁V₁/T₁ = P₂V₂/T₂`
  6. Hukum Avogadro + Persamaan Gas Ideal `PV = nRT` (`R = 0,082 L·atm/mol·K` dan `R = 8,314 J/mol·K`)
  7. Gas ideal vs gas nyata + pengenalan persamaan van der Waals
- **Simulasi** (3 tab):
  - **Lab Partikel** — simulasi canvas buatan sendiri (bonus): atur volume, suhu, dan jumlah partikel; amati tekanan, kecepatan partikel, serta empat demo hukum gas otomatis (Boyle, Charles, Gay-Lussac, Avogadro); bisa dijeda dan di-reset.
  - **Kalkulator Gas** — menghitung variabel yang dicari pada lima mode hukum gas, lengkap dengan langkah pengerjaan dan validasi input (menerima koma maupun titik desimal).
  - **Simulasi PhET** — disematkan dari situs resmi University of Colorado Boulder dan hanya dimuat saat tombol diklik (hemat kuota, butuh internet).
- **Contoh Soal**: 10 soal orisinal dengan distribusi 1 konversi, 2 Boyle, 2 Charles, 1 Gay-Lussac, 1 gabungan, 2 gas ideal, dan 1 kontekstual. Setiap soal memuat *Diketahui*, *Ditanya*, *Rumus*, langkah pengerjaan, jawaban akhir bersatuan, dan wawasan tambahan. Pembahasan tersembunyi sampai tombol **Lihat Pembahasan** diklik; ada filter per topik dan penghitung pembahasan yang dibuka.
- **Kuis**: 9 pertanyaan campuran konsep dan hitungan dengan umpan balik instan, penjelasan tiap jawaban, skor akhir, tinjauan lengkap yang bisa dibuka, serta tombol ulangi kuis.
- **Kesimpulan**: tabel ringkasan hukum-hukum gas, enam kaitan dengan bidang Informatika, enam daftar pustaka, dan kartu penutup berisi identitas.
- **Identitas penyusun tetap** (tanpa fitur ubah identitas di dalam aplikasi): Muhammad Fathurrahmansyah · NPM 50426617 · Kelas 1IA01. Judul presentasi otomatis mengikuti format penamaan tugas `PersamaanGas_50426617_Muhammad_Fathurrahmansyah`.
- Responsif untuk ponsel, tablet, dan desktop; mendukung navigasi keyboard serta preferensi `prefers-reduced-motion`.

---

## 2. Struktur Berkas

```
.
├── index.html              # Markup seluruh bagian dan ikon SVG
├── styles.css              # Tema visual GasLab (dark navy, aksen cyan/amber/violet)
├── app.js                  # Router hash, identitas, lab partikel, kalkulator, contoh soal, kuis, PhET
├── README.md               # Panduan ini
└── .arsip-web-romantis/    # ARSIP situs lama — jangan diunggah/ditimpa
```

Dependensi eksternal hanya:
- **Google Fonts** (Space Grotesk, Plus Jakarta Sans, JetBrains Mono) — bila offline, otomatis memakai font sistem.
- **PhET Gas Properties** (`phet.colorado.edu`) — hanya dimuat saat tab Simulasi PhET dibuka dan tombol dimuat diklik.

Simulasi Lab Partikel, kalkulator gas, contoh soal, dan kuis berjalan sepenuhnya offline.

---

## 3. Identitas Penyusun (Tetap)

Identitas penyusun sudah tertanam di situs—**tidak ada fitur ubah identitas di dalam aplikasi**—dan tercantum di halaman judul, kartu judul Pendahuluan, kartu penutup, serta judul tab peramban:

| Kolom | Nilai |
|---|---|
| Nama | Muhammad Fathurrahmansyah |
| NPM | 50426617 |
| Kelas | 1IA01 |
| Judul pengumpulan | `PersamaanGas_50426617_Muhammad_Fathurrahmansyah` |

Jika suatu saat perlu diperbaiki (misalnya salah ketik), ubah satu baris berikut di bagian atas `app.js`:

```js
const PROFILE = { nama: 'Muhammad Fathurrahmansyah', nim: '50426617', kelas: '1IA01' };
```

Teks identitas di `index.html` hanya cadangan tampilan sebelum JavaScript berjalan; nilai yang dipakai saat aplikasi berjalan berasal dari `PROFILE` di `app.js`.

---

## 4. Menjalankan Secara Lokal

Tidak perlu instalasi apa pun.

- **Cara tercepat:** klik dua kali `index.html` (berjalan di `file://`).
- **Cara disarankan (server lokal):**
  ```bash
  # jika memiliki Python 3
  python -m http.server 8000
  # atau jika memiliki Node.js
  npx serve .
  ```
  Lalu buka `http://localhost:8000`.

Catatan: fitur PhET membutuhkan koneksi internet. Bagian lain tetap berfungsi tanpa internet.

---

## 5. Deploy ke GitHub Pages

1. Buat repositori baru di GitHub, misalnya bernama `PersamaanGas_50426617_Muhammad_Fathurrahmansyah` (atau sesuai ketentuan penamaan dari dosen).
2. Unggah **hanya** `index.html`, `styles.css`, `app.js`, dan `README.md` ke repositori tersebut. Jangan sertakan folder `.arsip-web-romantis/`.
   ```bash
   git init
   git add index.html styles.css app.js README.md
   git commit -m "Presentasi interaktif Persamaan Gas"
   git branch -M main
   git remote add origin https://github.com/<username>/PersamaanGas_50426617_Muhammad_Fathurrahmansyah.git
   git push -u origin main
   ```
3. Di repositori GitHub, buka **Settings → Pages**.
4. Pada **Build and deployment**, pilih **Deploy from a branch**, lalu **Branch: `main`** dan folder **`/ (root)`**. Klik **Save**.
5. Tunggu 1–3 menit, lalu buka tautan:
   `https://<username>.github.io/<nama-repositori>/`
6. Setelah situs terbuka, pastikan identitas yang tampil sudah benar (Muhammad Fathurrahmansyah · 50426617 · 1IA01) dan judul pengumpulan `PersamaanGas_50426617_Muhammad_Fathurrahmansyah`.

## 6. Deploy ke Netlify (Alternatif)

**Cara drag-and-drop (tanpa Git):**
1. Identitas bawaan sudah terisi di `app.js`, jadi folder bisa langsung diunggah.
2. Buka [app.netlify.com/drop](https://app.netlify.com/drop).
3. Seret folder proyek (sebaiknya salin dulu `index.html`, `styles.css`, `app.js` ke folder bersih tanpa `.arsip-web-romantis/`) ke area unggah.
4. Netlify memberi tautan publik seperti `https://nama-acak.netlify.app`. Ganti nama subdomain di **Site configuration → Change site name** bila perlu.

**Cara terhubung Git:** hubungkan repositori GitHub, isi **Build command** kosong, **Publish directory** `.` (root repositori), lalu klik **Deploy site**.

---

## 7. Catatan Teknis Singkat

- **Routing** memakai hash: `#menu`, `#pendahuluan`, `#teori`, `#simulasi`, `#contoh`, `#kuis`, `#kesimpulan`. Semua bagian dapat ditautkan langsung dan tombol kembali ke menu berfungsi di setiap bagian.
- **Konsistensi nilai R**: kalkulator dan simulasi memakai `R = 0,082 L·atm/(mol·K)`. Contoh soal 9 memakai `R = 8,314 J/mol·K` agar satuan SI (Pa, m³) terlatih.
- **Format angka**: tampilan memakai format Indonesia (koma desimal, mis. `1,23 atm`), tetapi input kalkulator menerima koma maupun titik (mis. `2,5` atau `2.5`).
- **Aksesibilitas**: tab teori/simulasi mendukung tombol panah kiri–kanan, tombol pembahasan memakai `aria-expanded`, dan kuis memberi umpan balik teks (bukan hanya warna).
- **Progres kunjungan** (`0/6`–`6/6`) disimpan di `localStorage`; kuis dapat diulang dari halaman hasil atau tombol **Ulangi Kuis** di bagian Kesimpulan.

---

## 8. Daftar Pustaka

1. Halliday, D., Resnick, R., & Walker, J. (2014). *Fundamentals of Physics* (10th ed.). Wiley.
2. Young, H. D., & Freedman, R. A. (2020). *University Physics with Modern Physics* (15th ed.). Pearson.
3. Serway, R. A., & Jewett, J. W. (2019). *Physics for Scientists and Engineers with Modern Physics* (10th ed.). Cengage Learning.
4. Chang, R., & Goldsby, K. A. (2016). *Chemistry* (12th ed.). McGraw-Hill Education.
5. Flowers, P., Theopold, K., Langley, R., & Robinson, W. R. (2019). *Chemistry 2e*. OpenStax. https://openstax.org/details/books/chemistry-2e
6. PhET Interactive Simulations, University of Colorado Boulder. *Gas Properties*. https://phet.colorado.edu/in/simulations/gas-properties
