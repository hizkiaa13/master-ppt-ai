# 🚀 Master PPT AI — Generator PowerPoint Cerdas Berbasis AI

Web aplikasi cerdas untuk merancang dan memproduksi **Master PowerPoint (.pptx)** berstandar studio profesional dengan copywriting materi siap pakai, kurasi tipografi modern, kepatuhan data placeholder Canva Ipsum, pustaka **189 layout katalog asli** dari *Base Layout Presentasi (One Piece Design Studio)*, pilihan **Auto AI vs Manual Layout Mode**, **beranda penyambut adaptif dengan ringkasan pekerjaan & navbar tetap di atas**, **ikon tab peramban monokrom**, **sketsa thumbnail visual 16:9 untuk setiap layout**, **area preview slide terpusat & responsif dengan kontrol zoom & fullscreen**, **penyetaraan tinggi kartu poin otomatis**, **sistem tipografi terpadu**, **sistem riwayat master persisten**, serta **regenerasi konten AI dinamis berbasis topik saat pergantian layout**.

**🌐 Production URL:** [https://master-ppt-ai.vercel.app](https://master-ppt-ai.vercel.app)  
**📦 Repository GitHub:** [https://github.com/hizkiaa13/master-ppt-ai](https://github.com/hizkiaa13/master-ppt-ai)

---

## 🌟 Fitur Utama & Pembaruan Terkini

### 1. 🏠 Beranda Penyambut Adaptif, Navigasi Atas Tetap, & Pengaman Logo
- **Route `/` sebagai Halaman Penyambut**:
  - **Belum Login (Tamu)**: Menampilkan judul utama, satu paragraf penjelasan singkat (`max-w-prose`), tombol aksi (*Mulai Sekarang* & *Masuk ke Akun*), serta ringkasan fitur pendukung dengan hierarki tipografi yang jelas.
  - **Sudah Login (Pengguna)**: Setelah login atau membuka `/`, langsung menampilkan sapaan personal (*"Selamat datang kembali, [Nama Pengguna]"*), 4 kartu ringkasan angka pekerjaan (**Master Dibuat**, **Draft Dikerjakan**, **Slide Dihasilkan**, dan **Unduhan Terakhir**), hingga 5 aktivitas terakhir (*Draft Diedit* & *Master Diunduh*), tombol aksi cepat (*Buat Master Baru*, *Lanjutkan Draft Terakhir*, *Masuk ke Dashboard*), serta panduan singkat 4 langkah untuk pengguna baru.
- **Navbar Horizontal Tetap di Atas (`Navbar.jsx`)**:
  - Menempel tetap di bagian atas layar (`fixed top-0 h-16`) di seluruh halaman tanpa sidebar samping, berisi logo di kiri, 5 menu utama (*Dashboard*, *Buat Master Baru*, *Draft*, *Riwayat Master*, *Profil*) dengan indikator aktif garis bawah hitam, serta nama pengguna dan tombol *Logout* di kanan.
  - Responsif pada tablet dan ponsel melalui tombol menu lipat yang memuat seluruh 5 menu navigasi dan *Logout*.
- **Pengaman Navigasi pada Klik Logo (`useNavigationGuard.jsx`)**:
  - Logo navbar selalu mengarah ke `/` melalui navigasi SPA tanpa reload, disertai efek hover halus. Jika pengguna sedang mengerjakan slide yang belum selesai di Generator, dialog konfirmasi monokrom (`ExitConfirmation.jsx`) muncul sebelum berpindah halaman.

### 2. 🎨 Tipografi Antarmuka & Ikon Tab Peramban Monokrom
- **Tipografi Antarmuka Konsisten**: Memakai font tunggal `Inter` dengan cadangan sistem, skala jelas antara judul utama (`1.15`–`1.2` line-height), subjudul abu gelap, angka ringkasan besar dengan label kecil di bawahnya, serta teks isi `1.5` line-height dengan lebar baris terkendali (`max-w-[65ch]`).
- **Ikon Tab Peramban & App Icon (`public/`)**: Berkas ikon presentasi monokrom berlatar putih dan border gelap `#111827` agar kontras pada tema tab terang maupun gelap, mencakup `favicon.svg`, `favicon.ico` (16×16 & 32×32), `favicon-16x16.png`, `favicon-32x32.png`, serta `apple-touch-icon.png` (180×180).

### 3. 🎛️ Dua Mode Penyusunan Layout (Auto AI vs Susun Layout Sendiri)
Sebelum men-generate materi, pengguna dapat menentukan pendekatan pembuatan slide sesuai kebutuhan:
- **Auto Generate AI (Default)**: AI secara otomatis memilih kombinasi layout yang paling proporsional dari katalog 189 layout berdasarkan topik, konteks narasi, dan jumlah poin.
- **Susun Layout Sendiri (Manual Layout Mode)**: Pengguna memiliki kendali penuh untuk memilih tata letak per slide pada antarmuka visual. AI **menghormati 100%** pilihan tata letak pengguna dan fokus memproduksi copywriting substantif yang pas dengan jumlah poin layout tersebut.
  - **Slide 1 dikunci ke Cover Depan** — hanya layout cover yang tersedia.
  - **Slide terakhir dikunci ke Cover Belakang** — hanya layout closing yang tersedia.
  - **Slide tengah** — tersedia seluruh layout konten (1–6 Poin, Comparison, Roadmap Steps, Chart, Testimoni, Gambar & Teks, Daftar Isi/Agenda).

### 4. 🖼️ Sketsa Pratinjau Visual (Thumbnail 16:9 Monokrom) pada Seluruh Layout
Setiap pilihan layout dilengkapi dengan pratinjau thumbnail visual sketsa berskala 16:9 yang digambar langsung menggunakan SVG/React netral (`LayoutThumbnail.jsx`):
- **Gaya Desain Monokrom Bersih**: Blok abu terang netral, garis abu gelap halus, dan latar putih tanpa teks palsu.
- **Akurat Sesuai Struktur Asli**: Menampilkan tata letak kotak poin (1, 2, 3, 4, 5, 6 poin, perbandingan A/B, roadmap langkah, chart, testimoni, agenda, dan cover).
- **Indikator Aksesori Lengkap**: Menampilkan penanda nomor urut halaman, badge langkah, serta kotak penanda posisi logo presentasi jika logo aktif.
- **Tersedia di Dua Tempat**: Tampil pada pemilih dropdown di Step 3 preview dan pada kartu katalog modal layout.

### 5. 🔍 Preview Slide Lebih Besar, Terpusat, & Fleksibel
Antarmuka Step 3 (Preview & Edit) dioptimalkan secara mendalam untuk kenyamanan pengguna:
- **Area Preview Utama (70–75% Desktop)**: Slide berlatar putih tampil menonjol dengan bayangan halus di atas kontainer abu terang (`#F9FAFB`), selalu terpusat secara horizontal dan vertikal.
- **Skala Dinamis 16:9 Berbasis Kontainer**: Menghitung rasio slide secara proporsional terhadap ukuran jendela layar tanpa terpotong (*contain fit*).
- **Kontrol Zoom Terintegrasi**: Pilihan mode zoom **Fit (responsif)**, **75%**, dan **100% (ukuran penuh)**.
- **Mode Fullscreen (Layar Penuh)**: Menampilkan slide dalam ukuran maksimal dengan navigasi keyboard (`ArrowLeft`, `ArrowRight`, `Esc`) dan thumbnail drawer di bagian bawah.
- **Panel Kontrol Mandiri (25–30% Desktop)**: Sisi kanan dapat digulir sendiri (*independent scroll*) tanpa memanjangkan seluruh halaman.

### 6. 📐 Penyetaraan Tinggi Kartu Poin yang Berjajar (Equal Card Heights)
Mengatasi masalah kartu berantakan akibat panjang teks yang bervariasi:
- **Tinggi Seragam per Baris / Slide**: Semua kartu poin dalam baris yang sama otomatis memiliki tinggi setara mengikuti kartu dengan konten terpanjang (`height: 100%`, flex/grid stretch).
- **Pensejajaran Rata Atas (Top-Aligned)**: Konten dalam kartu disejajarkan dari atas agar judul sub-bab tetap sejajar rapi antar kartu.
- **Spasi & Line Height Konsisten**: Menggunakan token jarak antar kartu, margin paragraf, dan line height body yang seragam di seluruh slide.
- **Sinkron ke Ekspor PPTX**: Penyetaraan tinggi kartu dan spasi diterapkan presisi pada file `.pptx` hasil unduhan.

### 7. 🔤 Sistem Tipografi Slide Terpadu (Typography System)
Pengaturan tipografi modern dengan mode otomatis maupun penyesuaian manual:
- **Mode Tipografi Otomatis**: Menghitung ukuran font judul dan isi secara cerdas berdasarkan jumlah poin dan panjang karakter agar tidak meluber keluar slide.
- **Mode Tipografi Manual**: Pengguna dapat memilih keluarga font (Heading & Body), ukuran font absolut, rasio skala tipografi, line height, dan warna teks.
- **Panel Tipografi Cepat**: Tersedia tombol panel tipografi pada Step 3 untuk mengganti font pairing eksekutif (Inter, Montserrat, Poppins, Roboto, Playfair, Merriweather, dsb.) secara instan.

### 8. 🔄 Perilaku Penggantian Layout & Sub-Bab Dinamis Berbasis Topik
Saat pengguna mengganti layout slide ke jumlah poin yang berbeda:
- **Poin Lama Dipertahankan**: Konten poin yang sudah ada tidak hilang atau berkedip saat layout diubah.
- **Saat Poin Bertambah (misal 1 -> 6 Poin)**: AI (`POST /api/ai/regenerate-slide`) dipanggil dengan konteks penuh (judul slide, tema besar presentasi, poin yang sudah ada, jumlah poin baru, dan bahasa output) untuk menyusun sub-bab baru yang saling melengkapi.
- **Format Sub-Bab Terstruktur**: Setiap poin baru wajib berformat `[Judul Sub-Bab 2-5 Kata]: [Penjelasan substantif 1 kalimat]`.
- **Pemblokiran Teks Contoh Generik**: Sistem dan validator (`isDummyText`) secara ketat melarang teks contoh klise seperti *"Penyelarasan Strategis"*, *"Standarisasi Pelaksanaan"*, *"Optimalisasi Berkelanjutan"*, *"Optimasi Kerja"*, *"Lorem Ipsum"*, dll.
- **Generator Fallback Berbasis Kata Kunci Topik**: Jika koneksi AI lambat atau gagal, sistem secara otomatis mengekstrak kata kunci dari topik slide dan menyusun sub-bab substantif lokal (`topicSubtopicsGenerator.js`) disertai notifikasi halus.
- **Saat Poin Berkurang (misal 6 -> 3 Poin)**: Poin dipotong dari bawah, memastikan poin teratas tetap utuh.
- **Tampilan Tebal (Bold) Otomatis**: Judul sub-bab sebelum titik dua otomatis dicetak tebal (*bold*) baik pada tampilan preview canvas maupun pada file PPTX.

### 9. 📜 Riwayat Master Otomatis & Halaman Draft Terpisah
Setiap presentasi yang berhasil diunduh **otomatis tersimpan secara persisten** ke Riwayat Master:
- **Alur Download Terpadu**: Pembuatan file PPTX diverifikasi terlebih dahulu, disimpan ke database Supabase, lalu proses unduhan di browser dipicu.
- **Halaman Dashboard (`/dashboard`)**: Menampilkan daftar draft tersimpan (*Lanjutkan* / *Hapus*) dan riwayat master (*Download Ulang* / *Hapus*) beserta pintasan ke halaman penuh.
- **Halaman Draft (`/drafts`) & Riwayat Master (`/history`)**: Halaman khusus untuk mengelola seluruh daftar draft aktif maupun riwayat master secara terpisah, lengkap dengan pencarian, unduh ulang, dan empty state.

### 10. 🛡️ Sistem Validasi Slide & Anti-Dummy Text Ketat
- **Deteksi Dummy Text Otomatis**: Regex pattern validator mencakup 30+ pola placeholder generik dan frasa klise.
- **Targeted Single-Slide Retry**: Retry hanya pada slide bermasalah tanpa merombak slide lain yang valid.
- **Peringatan Pra-Ekspor**: Menampilkan modal peringatan jika ada slide yang terdeteksi belum lengkap atau mengandung dummy text.

### 11. 📐 Bank Layout Lengkap (189 Layout Asli Tanpa Distandarisasi)
Diadaptasi secara presisi dari katalog master 202 halaman *Base Layout Presentasi (One Piece Design Studio)*:
- **Cover Depan (15 varian: `cover-p04` – `cover-p18`)**
- **Daftar Isi / Agenda (4 varian: `agenda-p20` – `agenda-p23`)**
- **1 Poin (22 varian: `point1-p25` – `point1-p46`)**
- **2 Poin (40 varian: `point2-p48` – `point2-p87`)**
- **3 Poin (40 varian: `point3-p89` – `point3-p128`)**
- **4 Poin (15 varian: `point4-p130` – `point4-p144`)**
- **5 Poin (9 varian: `point5-p146` – `point5-p154`)**
- **6 Poin (6 varian: `point6-p156` – `point6-p161`)**
- **Chart & Data (9 varian: `chart-p163` – `chart-p171`)**
- **Testimoni (6 varian: `testi-p173` – `testi-p178`)**
- **Cover Belakang (23 varian: `closing-p180` – `closing-p202`)**
- **Template Legacy (25 varian)**: Tetap didukung untuk kompatibilitas data lama.

### 12. 🖤 Desain Base Master & Kepatuhan Data Placeholder (Canva Ipsum)
- **Desain Base Master**: Latar belakang slide putih bersih (`#FFFFFF`), tipografi heading hitam pekat (`#000000` / `#111827`), body abu gelap (`#1F2937` / `#374151`), dan garis/kartu netral (`#E5E7EB`).
- **Canva Ipsum Toolkit**: Menggunakan standar entitas resmi dari panduan 18 halaman Canva Ipsum untuk alamat, kontak, email, dan situs web resmi (Indonesia & Internasional), dilengkapi modal *"📋 Sisipkan Placeholder"*.

### 13. 🖼️ Logo Sentimeter Global, Latar Belakang Slide, & Ekspor PPTX Native
- **Logo Presentasi Global (`LogoUploader.jsx`)**: Unggah logo PNG/JPEG dengan ukuran dalam satuan **sentimeter** (*Kecil* `2,5 cm`, *Sedang* `3,8 cm` — Disarankan, *Besar* `5,0 cm`), batas tinggi maksimal `15%` untuk logo tegak/persegi, posisi 4 sudut, opsi bingkai latar putih, peringatan anti-tabrakan area teks, dan konversi inci otomatis di belakang layar saat ekspor `.pptx`.
- **Pengaturan Latar Belakang Slide (`BackgroundPanel.jsx`)**:
  - **Warna Solid (Semua Slide)**: 5 preset monokrom + pemilih warna bebas, berlaku untuk *Hanya Slide Ini* atau *Semua Slide Isi*.
  - **Gambar Latar (Khusus Cover Depan & Cover Belakang)**: Unggah JPG, PNG, atau WebP (maks 5 MB, divalidasi di client & backend), pemotongan penuh 16:9 sesuai 5 posisi fokus (`Tengah`, `Atas`, `Bawah`, `Kiri`, `Kanan`), lapisan gelap transparan, serta peringatan resolusi kecil.
  - **Keterbacaan & Keamanan Perubahan**: Pemeriksaan kontras WCAG otomatis tanpa mengubah warna teks pengguna secara diam-diam, serta dialog konfirmasi bila cover bergambar diubah ke slide isi.
- **Panel Edit 3 Tab Terpadu (`SlidePreview.jsx`)**: Kontrol kanan dirapikan ke 3 tab (**Layout**, **Latar & Logo**, **Teks**) dengan satu daftar slide horizontal terpadu.
- **Ekspor PPTX Native (PptxGenJS v4)**: Menyematkan gambar latar cover, lapisan gelap, logo, tipografi, dan tata letak kartu ke berkas `.pptx` 16:9 tanpa tautan eksternal.
- **Draft & Autosave**: Autosave periodik, shortcut `Ctrl+S` / `Cmd+S`, dan proteksi konfirmasi keluar.

### 14. 🛡️ Peran Admin, Pemantauan Kesehatan Sistem, & Pengelolaan API Key (`/admin`)
- **Kontrol Akses Berbasis Peran (`role`)**: Kolom `role` (`user` / `admin`) di `ppt_users`, penjagaan route backend oleh `adminAuthMiddleware` (penolakan `403` + pencatatan log ke `admin_access_logs`), serta pengalihan rute `/admin` di frontend (`AdminRoute`).
- **Pemantauan Kesehatan Basis Data & Gemini API**: Pengukuran latensi Supabase (polling otomatis tiap 60 detik saat halaman terbuka, batas `Normal < 300ms`, `Lambat 300–1000ms`, `Bermasalah > 1000ms`), pengujian API Google Gemini dengan key tersamar dan cooldown 1 menit.
- **Pengaturan API Key & Model Dinamis (`aiConfigService.js` + `aiModels.js`)**: Admin dapat mengganti API key dan model Gemini (`gemini-3.5-flash-lite`, `gemini-3.1-flash-lite`, `gemini-helium`, atau kustom) langsung dari `/admin?tab=health` — tersimpan terenkripsi **AES-256-GCM** di tabel `system_settings` dan aktif tanpa redeploy.
- **Statistik & Konten Lintas Pengguna (Baca-Saja)**: Grafik pendaftaran 30 hari, daftar pengguna tersamar, daftar master & draft terfilter + pagination + modal ringkasan baca-saja + ekspor CSV aman tanpa data sensitif.

---

## 🏗️ Alur Kerja Pembuatan (4 Langkah)

```mermaid
flowchart LR
    A["Step 1: Tema & Topik<br/>(Judul, Deskripsi, Bahasa, Jumlah Slide, Mode Layout, Logo)"] --> B["Step 2: Generate AI / Susun Layout<br/>(Pilih Layout Manual jika Mode Manual, lalu Generate)"]
    B --> C["Step 3: Preview & Edit<br/>(Preview Besar 16:9, Zoom, Ganti Layout + Sub-Bab AI, Tipografi)"]
    C --> D["Step 4: Download PPTX<br/>(Validasi Bebas Dummy → Simpan Riwayat → Unduh Berkas)"]
```

---

## 💻 Tech Stack

| Layer | Teknologi | Deskripsi |
|---|---|---|
| **Frontend** | React 19 + Vite 6 | Framework SPA modern, cepat, dan reaktif |
| **Styling** | Tailwind CSS 3 | Sistem styling utility-first dengan tema Minimal Light Monochrome |
| **Interaktivitas Canvas** | react-rnd | Drag, move, dan resize elemen slide secara visual |
| **Ikonografi** | Lucide React | Ikon modern, tajam, dan konsisten |
| **Notifikasi** | react-hot-toast | Toast notification yang elegan dan responsif |
| **Backend** | Node.js (v20+) + Express 5 | RESTful API modular dan terstruktur |
| **AI Engine** | Google Gemini API (`gemini-3.5-flash-lite` + cadangan `gemini-3.1-flash-lite` & `gemini-helium` via `aiModels.js`) | Penyusun materi presentasi, copywriting cerdas, dan regenerasi sub-bab per slide dengan pencatatan `modelVersion` & penanganan 404/429/5xx |
| **Database** | Supabase (PostgreSQL) | Penyimpanan user, riwayat master, draft presentasi, dan file PPTX |
| **PPTX Generation** | PptxGenJS v4 | Library generator presentasi PPTX OpenXML berstandar industri |
| **Deployment** | Vercel Serverless | Platform hosting production untuk frontend dan serverless API |

---

## 📁 Struktur Direktori

```
master-ppt-ai/
├── backend/
│   ├── src/
│   │   ├── controllers/
│   │   │   ├── adminController.js        # Controller admin (health DB/AI, settings AI, stats, konten, CSV, logs)
│   │   │   ├── aiController.js           # Controller AI generate & regenerate slide (+ meta model)
│   │   │   ├── authController.js         # Controller autentikasi (register, login, logout, getMe)
│   │   │   ├── draftController.js        # Controller CRUD draft presentasi + validasi latar
│   │   │   ├── historyController.js      # Controller riwayat master (save, list, delete, download)
│   │   │   ├── pptxController.js         # Controller generate, preview, update, finalize, download PPTX
│   │   │   ├── themeController.js        # Controller tema presentasi
│   │   │   └── userController.js         # Controller profil & ubah sandi pengguna
│   │   ├── middleware/
│   │   │   ├── adminAuth.js              # Middleware peran admin (403 guard) & pencatatan audit log
│   │   │   ├── auth.js                   # Middleware JWT authentication
│   │   │   └── validation.js             # Middleware validasi input
│   │   ├── prompts/
│   │   │   ├── masterPrompt.js           # Master prompt generator (Auto AI & Manual Layout)
│   │   │   └── regenerateSlidePrompt.js  # Prompt khusus regenerasi poin/sub-bab saat layout berubah
│   │   ├── routes/
│   │   │   ├── admin.js                  # Route /api/admin (health, settings AI, stats, users, content, logs)
│   │   │   ├── ai.js                     # Route /api/ai (generate + regenerate-slide)
│   │   │   ├── auth.js                   # Route /api/auth (register, login, logout, me)
│   │   │   ├── draft.js                  # Route /api/drafts (CRUD draft)
│   │   │   ├── history.js                # Route /api/history (save, list, detail, delete, download)
│   │   │   ├── pptx.js                   # Route /api/pptx (generate, preview, update, finalize, download)
│   │   │   ├── theme.js                  # Route /api/themes
│   │   │   └── user.js                   # Route /api/user (profil)
│   │   ├── scripts/
│   │   │   └── seedAdmin.js              # Skrip seed akun admin awal berbasis env ADMIN_EMAIL/ADMIN_PASSWORD
│   │   ├── services/
│   │   │   ├── aiConfigService.js        # Manajemen konfigurasi API Key & Model terenkripsi AES-256-GCM
│   │   │   └── aiService.js              # Layanan AI: generateCopywriting, regenerateSlideContent, retry, fallback
│   │   ├── utils/
│   │   │   ├── backgroundValidator.js    # Validasi server format (JPG/PNG/WebP), ukuran 5 MB, & aturan cover
│   │   │   ├── topicSubtopicsGenerator.js # Generator sub-bab dinamis berbasis kata kunci topik (Node.js)
│   │   │   ├── slideContentValidator.js  # Validasi slide & deteksi dummy text (30+ pola regex)
│   │   │   ├── layoutCatalog.js          # 189 Layout katalog lengkap dari PDF
│   │   │   ├── layoutSelector.js         # Engine pemilihan layout dinamis
│   │   │   ├── layoutTemplates.js        # Definisi template gabungan (214 layout)
│   │   │   ├── placeholderToolkit.js     # Kamus lengkap Canva Ipsum (ID & EN)
│   │   │   ├── contentValidator.js       # Validator relevansi dwibahasa
│   │   │   ├── textToolkit.js            # Pasangan font pairing terkurasi
│   │   │   ├── aiEngine.js               # Rule-based fallback engine
│   │   │   ├── colorDatabase.js          # Database warna
│   │   │   ├── fontDatabase.js           # Database font
│   │   │   └── layoutDatabase.js         # Database layout legacy
│   │   ├── config/
│   │   │   ├── aiModels.js               # Konstanta model Gemini aktif terpusat & pelacak 404
│   │   │   ├── supabase.js               # Konfigurasi Supabase client
│   │   │   ├── jwt.js                    # Konfigurasi JWT
│   │   │   └── database.js               # Konfigurasi database
│   │   └── app.js                        # Entry point Express server
│   ├── supabase-migration.sql            # Migrasi skema database lengkap
│   ├── .env.example
│   └── package.json
├── frontend/
│   ├── public/
│   │   ├── favicon.svg                   # Ikon vektor monokrom aplikasi
│   │   ├── favicon.ico                   # Ikon tab multi-resolusi (16x16 & 32x32)
│   │   ├── favicon-16x16.png             # Ikon PNG 16x16
│   │   ├── favicon-32x32.png             # Ikon PNG 32x32
│   │   └── apple-touch-icon.png          # Ikon perangkat Apple 180x180
│   ├── src/
│   │   ├── components/
│   │   │   ├── Generator/
│   │   │   │   ├── BackgroundPanel.jsx        # Panel warna solid & upload gambar cover + cek kontras
│   │   │   │   ├── ThemeSelector.jsx          # Form input tema (judul, deskripsi, bahasa, mode layout)
│   │   │   │   ├── ManualLayoutSelector.jsx   # Pemilih layout manual per slide (cover/content/closing)
│   │   │   │   ├── SlidePreview.jsx           # Kanvas preview terpusat, zoom, fullscreen, & 3 tab edit
│   │   │   │   ├── LayoutThumbnail.jsx        # Komponen sketsa thumbnail visual 16:9 monokrom
│   │   │   │   ├── TypographyPanel.jsx        # Panel kontrol tipografi terpadu (font, size, spacing)
│   │   │   │   ├── LogoUploader.jsx           # Unggah & konfigurasi ukuran (cm) + posisi logo presentasi
│   │   │   │   ├── SlideCountSelector.jsx     # Pemilih jumlah slide
│   │   │   │   ├── TextFormattingToolbar.jsx  # Toolbar formatting teks (bold, italic, align)
│   │   │   │   ├── PlaceholderModal.jsx       # Modal sisipkan placeholder Canva Ipsum
│   │   │   │   ├── AlignmentGuidelines.jsx    # Panduan perataan visual
│   │   │   │   └── ExitConfirmation.jsx       # Dialog konfirmasi keluar bertema monokrom
│   │   │   ├── Dashboard/
│   │   │   │   └── DraftCard.jsx              # Kartu draft di dashboard & daftar draft
│   │   │   └── Layout/
│   │   │       ├── Navbar.jsx                 # Navbar tetap atas (desktop horizontal + menu lipat mobile)
│   │   │       └── Footer.jsx                 # Footer
│   │   ├── pages/
│   │   │   ├── Admin.jsx                      # Panel Admin (Ringkasan, Pengguna, Konten, Kesehatan & API Key)
│   │   │   ├── Home.jsx                       # Beranda adaptif (Tamu -> GuestWelcome, Login -> WelcomePage)
│   │   │   ├── Welcome.jsx                    # Halaman penyambut pengguna (ringkasan angka, aktivitas, panduan)
│   │   │   ├── Login.jsx                      # Halaman login (user -> /, admin -> /admin)
│   │   │   ├── Register.jsx                   # Halaman registrasi (mengarahkan ke /)
│   │   │   ├── Dashboard.jsx                  # Dashboard utama (daftar draft tersimpan & riwayat master)
│   │   │   ├── Drafts.jsx                     # Halaman daftar lengkap draft aktif
│   │   │   ├── Generator.jsx                  # Generator 4 langkah + pengaman navigasi
│   │   │   ├── History.jsx                    # Halaman riwayat master lengkap
│   │   │   └── Profile.jsx                    # Halaman profil & ubah sandi pengguna
│   │   ├── hooks/
│   │   │   ├── useAuth.jsx                    # Hook autentikasi + AuthProvider
│   │   │   ├── useDraft.js                    # Hook manajemen draft
│   │   │   └── useNavigationGuard.jsx         # Pengaman navigasi klik logo/menu saat ada edit belum tersimpan
│   │   ├── services/
│   │   │   ├── admin.js                       # Client API Panel Admin (health, AI settings, stats, CSV)
│   │   │   ├── ai.js                          # Client API AI (generate + regenerateSlideContent)
│   │   │   ├── pptx.js                        # Client API PPTX (generate, download, saveHistory, dsb.)
│   │   │   ├── auth.js                        # Client API autentikasi
│   │   │   ├── draft.js                       # Client API draft
│   │   │   └── api.js                         # Axios instance (base URL, interceptor, JWT header)
│   │   ├── utils/
│   │   │   ├── backgroundUtils.js             # Validasi gambar latar, crop 16:9 terfokus, & kontras WCAG
│   │   │   ├── topicSubtopicsGenerator.js     # Generator sub-bab berbasis topik (Client ES Module)
│   │   │   ├── typographySystem.js            # Sistem tipografi, skala modular, & equalizer tinggi kartu
│   │   │   ├── slideContentValidator.js       # Validasi sebelum ekspor PPTX (frontend)
│   │   │   ├── layoutCatalog.js               # ES Module katalog 189 layout
│   │   │   ├── layoutRenderer.js              # Engine render layout ke placeholder + applyLayoutToSlide
│   │   │   ├── aiMapper.js                    # Mapper respons AI ke slide editor
│   │   │   ├── placeholderToolkit.js          # Kamus placeholder Canva Ipsum (Client)
│   │   │   ├── pptxGenerator.js               # Generator PPTX client-side (PptxGenJS)
│   │   │   ├── autoResizeTextarea.js          # Utilitas auto-resize textarea
│   │   │   └── textToolkit.js                 # Font pairing toolkit (Client)
│   │   ├── App.jsx                            # Root App dengan NavigationGuardProvider & routing
│   │   ├── main.jsx                           # Entry point React
│   │   └── index.css                          # Global styles (Tailwind + font Inter)
│   ├── index.html                             # Metadata judul tab & ikon favicons
│   ├── vite.config.js
│   ├── tailwind.config.js
│   ├── postcss.config.js
│   └── package.json
├── Base Layout Presentasi.pdf                 # Katalog sumber 202 halaman (189 layout)
├── Copy-of-Toolkit-Teks-Teks-Placeholder-Canva-Ipsum.pdf  # Toolkit Canva Ipsum (18 halaman)
├── .gitignore
└── README.md
```

---

## 🌐 Endpoint API Utama

### AI & Konten

| Metode | Endpoint | Deskripsi | Akses |
|---|---|---|---|
| `POST` | `/api/ai/generate` | Menghasilkan struktur slide, copywriting, dan rekomendasi layout AI (Auto & Manual Mode) | Publik (Rate-limited: 60 req/15 menit) |
| `POST` | `/api/ai/regenerate-slide` | Regenerasi poin & sub-bab kontekstual satu slide saat layout berubah (AI + Topic Fallback) | Publik (Rate-limited: 60 req/15 menit) |

### PPTX & Slide

| Metode | Endpoint | Deskripsi | Akses |
|---|---|---|---|
| `POST` | `/api/pptx/generate` | Menyusun master deck PowerPoint dan menyimpan ke database | JWT |
| `GET` | `/api/pptx/preview/:masterId` | Mengambil preview slide dari master deck | JWT |
| `PUT` | `/api/pptx/slide/:masterId/:slideNumber` | Memperbarui konten satu slide | JWT |
| `PUT` | `/api/pptx/slides/:masterId` | Memperbarui seluruh slide sekaligus | JWT |
| `POST` | `/api/pptx/finalize/:masterId` | Finalisasi dan produksi berkas PPTX final | JWT |
| `GET` | `/api/pptx/download/:id` | Mengunduh file PPTX | JWT |
| `GET` | `/api/pptx/history` | Mengambil daftar riwayat master (alias legacy) | JWT |

### Riwayat Master

| Metode | Endpoint | Deskripsi | Akses |
|---|---|---|---|
| `POST` | `/api/history/save` | Menyimpan deck master final ke riwayat saat download | JWT |
| `GET` | `/api/history` | Mengambil daftar riwayat master milik pengguna | JWT |
| `GET` | `/api/history/:id` | Mengambil detail satu riwayat master | JWT |
| `DELETE` | `/api/history/:id` | Menghapus satu riwayat master | JWT |
| `GET` | `/api/history/:id/download` | Mengunduh ulang file PPTX dari riwayat | JWT |

### Draft

| Metode | Endpoint | Deskripsi | Akses |
|---|---|---|---|
| `POST` | `/api/drafts` | Membuat atau memperbarui draft presentasi | JWT |
| `GET` | `/api/drafts` | Mengambil daftar draft milik pengguna | JWT |
| `GET` | `/api/drafts/:id` | Mengambil detail satu draft | JWT |
| `DELETE` | `/api/drafts/:id` | Menghapus satu draft | JWT |

### Autentikasi & Pengguna

| Metode | Endpoint | Deskripsi | Akses |
|---|---|---|---|
| `POST` | `/api/auth/register` | Pendaftaran akun baru (`role: 'user'`) | Publik |
| `POST` | `/api/auth/login` | Masuk dan memperoleh token JWT beserta `role` | Publik |
| `POST` | `/api/auth/logout` | Mengakhiri sesi pengguna | JWT |
| `GET` | `/api/auth/me` | Mengambil data sesi pengguna aktif | JWT |
| `GET` | `/api/user/profile` | Mengambil profil pengguna | JWT |
| `PUT` | `/api/user/profile` | Memperbarui profil pengguna | JWT |
| `PUT` | `/api/user/password` | Mengubah kata sandi | JWT |
| `GET` | `/api/health` | Status kesehatan API backend | Publik |

### Panel Admin (`/api/admin/*`)

| Metode | Endpoint | Deskripsi | Akses |
|---|---|---|---|
| `GET` | `/api/admin/health/database` | Cek koneksi & latensi basis data Supabase (ms) | Admin (`role: 'admin'`) |
| `GET` | `/api/admin/health/ai` | Uji koneksi ringan Google Gemini API (cooldown 1 menit) | Admin (`role: 'admin'`) |
| `GET` | `/api/admin/settings/ai` | Membaca status & API key Gemini tersamar beserta model aktif | Admin (`role: 'admin'`) |
| `PUT` | `/api/admin/settings/ai` | Memperbarui API key (terenkripsi AES-256-GCM) dan/atau model Gemini | Admin (`role: 'admin'`) |
| `DELETE` | `/api/admin/settings/ai` | Mengembalikan konfigurasi AI ke nilai bawaan `.env` server | Admin (`role: 'admin'`) |
| `GET` | `/api/admin/stats` | Statistik pengguna (total, baru 7/30h, aktif 7h, grafik 30 hari) | Admin (`role: 'admin'`) |
| `GET` | `/api/admin/users` | Daftar pengguna terpaginasi dengan email tersamar | Admin (`role: 'admin'`) |
| `GET` | `/api/admin/content` | Daftar konten master & draft lintas pengguna (filter, urut, paginasi) | Admin (`role: 'admin'`) |
| `GET` | `/api/admin/content/:type/:id` | Ringkasan isi slide dalam mode baca-saja | Admin (`role: 'admin'`) |
| `GET` | `/api/admin/content/export` | Ekspor daftar konten terfilter ke CSV tanpa isi slide/data sensitif | Admin (`role: 'admin'`) |
| `GET` | `/api/admin/logs` | Riwayat log akses Panel Admin | Admin (`role: 'admin'`) |

---

## 🗄️ Skema Database (Supabase / PostgreSQL)

### Tabel `ppt_users`
Menyimpan akun pengguna, email, hash password bcrypt, peran (`role`: `'user'` / `'admin'`), serta `last_login_at`.

### Tabel `themes`
Menyimpan konfigurasi tema eksekutif, font pairings, warna hitam-putih, dan layout templates.

### Tabel `master_histories`
Menyimpan riwayat master presentasi yang telah diunduh:
- `id`, `user_id`, `theme_id`, `theme_name`, `title`, `slide_count`
- `output_language`, `layout_mode`, `layout_selections`
- `custom_fonts`, `custom_colors`, `custom_layouts`, `logo_config`, `typography_config`
- `slide_previews`, `edited_slides`, `final_data`
- `pptx_file_path`, `final_pptx_path`, `created_at`

### Tabel `drafts`
Menyimpan draft presentasi yang sedang dikerjakan:
- `id`, `user_id`, `custom_title`, `custom_description`, `status`
- `output_language`, `layout_mode`, `layout_selections`
- `form_data`, `generated_slides`, `edited_slides`, `recommendations`, `current_step`
- `created_at`, `updated_at`

### Tabel `admin_access_logs`
Mencatat audit log setiap akses ke endpoint `/api/admin/*` (`admin_id`, `admin_email`, `method`, `endpoint`, `status_code`, `created_at`).

### Tabel `system_settings`
Menyimpan konfigurasi dinamis server seperti API key & model Gemini dalam bentuk terenkripsi (`setting_key`, `encrypted_value`, `updated_by`, `updated_at`).

---

## 📊 Halaman Aplikasi

| Rute | Halaman | Akses | Deskripsi |
|---|---|---|---|
| `/` | Home / Welcome | Publik & JWT | Beranda penyambut adaptif (versi tamu sebelum login; sapaan & ringkasan pekerjaan setelah login) |
| `/welcome` | Redirect ke `/` | JWT | Alias rute penyambut yang mengarah ke beranda `/` |
| `/login` | Login | Publik | Autentikasi masuk (pengguna biasa ke `/`, admin ke `/admin`) |
| `/register` | Register | Publik | Pendaftaran akun baru (mengarahkan ke `/`) |
| `/dashboard` | Dashboard | JWT | Daftar draft tersimpan & riwayat master lengkap |
| `/drafts` | Drafts | JWT | Daftar lengkap draft yang sedang dikerjakan |
| `/generator` | Generator | JWT | Wizard 4 langkah pembuatan presentasi cerdas |
| `/history` | Riwayat Master | JWT | Daftar lengkap riwayat master + unduh ulang + hapus |
| `/profile` | Profil | JWT | Pengaturan data akun dan ubah kata sandi |
| `/admin` | Panel Admin | Admin JWT | Pemantauan kesehatan Supabase/Gemini, kelola API key, statistik 30 hari, & konten baca-saja |

---

## 🚀 Panduan Menjalankan Secara Lokal

### Prasyarat
- Node.js versi 20 ke atas
- NPM versi 10 ke atas
- API Key Google Gemini ([Google AI Studio](https://aistudio.google.com/))
- Akun Supabase (opsional jika menggunakan fitur auth & simpan cloud)

### 1. Kloning Repositori
```bash
git clone https://github.com/hizkiaa13/master-ppt-ai.git
cd master-ppt-ai
```

### 2. Konfigurasi Environment Variables
Salin contoh file `.env` di folder backend:
```bash
cp master-ppt-ai/backend/.env.example master-ppt-ai/backend/.env
```
Sesuaikan konfigurasi di `master-ppt-ai/backend/.env`:
```env
PORT=5000
NODE_ENV=development
GEMINI_API_KEY=AIzaSy...your_gemini_api_key_here
GEMINI_MODEL=gemini-3.5-flash-lite
SUPABASE_URL=https://your-project.supabase.co
SUPABASE_SERVICE_ROLE_KEY=your_service_role_key
JWT_SECRET=your_jwt_secret_key_here
```

### 3. Instalasi Dependensi & Menjalankan
Jalankan dari masing-masing folder proyek:
```bash
# Terminal 1 — Backend API (http://localhost:5000)
cd master-ppt-ai/backend && npm install && npm run dev

# Terminal 2 — Frontend Vite (http://localhost:5173)
cd master-ppt-ai/frontend && npm install && npm run dev
```

---

## 🚢 Panduan Deployment (Vercel)

Aplikasi telah dikonfigurasi untuk deployment seamless ke Vercel:
1. Pastikan seluruh environment variables telah diisi pada **Project Settings > Environment Variables** di Vercel:
   - `GEMINI_API_KEY`
   - `GEMINI_MODEL` (isi dengan `gemini-3.5-flash-lite`, dengan cadangan otomatis `gemini-3.1-flash-lite` dan `gemini-helium` terpusat di `backend/src/config/aiModels.js`)
   - `SUPABASE_URL`
   - `SUPABASE_SERVICE_ROLE_KEY`
   - `JWT_SECRET`
   - `NODE_ENV=production`
2. Jalankan perintah deploy:
   ```bash
   npx vercel --prod --yes
   ```
3. Domain aktif: `https://master-ppt-ai.vercel.app`

---

## 📝 Changelog

| Commit | Deskripsi |
|---|---|
| `0292146` | 🤖 Penyatuan daftar model Gemini di `backend/src/config/aiModels.js` (`gemini-3.5-flash-lite`, `gemini-3.1-flash-lite`, `gemini-helium`), penghapusan ID usang, penanganan terpisah error 404/429/5xx/timeout, serta pencatatan `meta.model` yang menjawab |
| `00726e7` | 🔐 Pengelolaan API Key & Model Google Gemini terenkripsi AES-256-GCM dari Panel Admin |
| `ccffb78` | 🛡️ Penambahan peran admin (`role`), halaman `/admin`, pemantauan kesehatan DB/AI, statistik, & ekspor CSV |
| `bb26395` | 🖼️ Perbaikan input upload gambar latar cover agar selalu terpasang di DOM & mendukung drag-and-drop |
| `e11a9f5` | 🎛️ Penataan ulang panel kanan Edit ke dalam 3 tab (`Layout`, `Latar & Logo`, `Teks`) & penyatuan daftar slide |
| `b840fda` | 📏 Penambahan keterangan ukuran logo dalam sentimeter (cm) & pengaturan latar belakang slide (warna/gambar cover) |
| `dc29a38` | 🏠 Beranda `/` sebagai halaman penyambut, pengaman navigasi pada logo, tipografi halaman konsisten, & ikon tab monokrom (`favicon.ico`/PNG/SVG) |
| `cf5ed96` | 🧭 Halaman ringkasan `/welcome` & pengembalian Navbar horizontal tetap di bagian atas pada semua halaman |
| `1e99476` | 📂 Penambahan halaman terpisah `/drafts` dan penyesuaian alur autentikasi |
| `800d533` | 📝 Pembaruan dokumentasi README fitur studio dan generator |
| `9059370` | 🔄 Sub-bab dinamis berbasis topik saat ganti layout (`topicSubtopicsGenerator.js`) & pembasmian dummy text |
| `83afae9` | 🖼️ Pratinjau visual sketsa thumbnail 16:9 monokrom pada seluruh pilihan layout (`LayoutThumbnail.jsx`) |
| `355db03` | 🔍 Preview slide lebih besar (70–75%) dan terpusat dengan skala dinamis, zoom mode, & fullscreen modal |
| `481a312` | 📜 Perbaikan penyimpanan riwayat master otomatis saat unduh PPTX & sinkronisasi database |
| `ef44404` | 📐 Penyetaraan tinggi kartu poin berjajar (`equalizePointCardHeights`) & token jarak spasi seragam |
| `40bf5cd` | 🔤 Sistem tipografi otomatis/manual & daftar isi agenda 5–6 poin dinamis |
| `a24f0e9` | 🖼️ Fitur Logo Presentasi terintegrasi pada wizard, live preview, safe-area detector, & PPTX |

---

## 📄 Lisensi
Hak Cipta © 2026 **Master PPT AI**. Seluruh hak cipta dilindungi undang-undang.  
Katalog layout didesain berbasis *Base Layout Presentasi by One Piece Design Studio*.  
Kamus teks demonstrasi dilindungi panduan *Placeholder Text Toolkit (Canva Ipsum)*.
