# Ayam Cabe Ijo Semesta — Sistem Kasir POS & Manajemen Operasional UMKM

Aplikasi kasir Point of Sale (POS) dan manajemen operasional terpadu berbasis web responsif, dirancang khusus untuk digitalisasi operasional UMKM kuliner **"Ayam Cabe Ijo Semesta"**.

---

## 🧩 Masalah dan Peran Data

Warung masih mencatat penjualan secara manual, sehingga omset harian sering selisih, nota tercecer, pemilik sulit membaca tren, dan sisa 14 bahan baku sulit dipantau. Prioritas pemilik: semua jalur penjualan tercatat dan direkap otomatis.

Data dipakai untuk KPI dan jam teramai di dashboard, ringkasan dan saran dari asisten AI, serta rekomendasi menu tambahan di kasir.

**Sumber data:** dataset penjualan **sintetis** buatan tim DS (1 Juni–30 November 2026), lihat [`data/README.md`](data/README.md) dan [`data/data_dictionary.csv`](data/data_dictionary.csv). Tidak ada data penjualan asli, jadi semua angka hanya untuk pengujian dan demo. Di situs demo, data 1–13 Desember 2026 adalah salinan data sintetis 3–15 November yang digeser 28 hari agar periode Hari ini, 7 hari, dan Bulan ini terisi; itu bukan penjualan sungguhan.

---

## 🌐 Demo Online

| Layanan | Alamat |
| --- | --- |
| Aplikasi (frontend, Vercel) | https://pos-ayam-semesta.vercel.app |
| Backend REST API (alwaysdata) | https://ayam-semesta.alwaysdata.net/api (cek: `/api/health`) |
| AI service (Vercel) | https://pos-acis-ai.vercel.app (Swagger: `/docs`, cek: `/health`) |

- Login memakai akun `owner`; lihat bagian **Kredensial Default** di bawah. Jika kredensial situs demo berbeda, tim menyampaikannya bersama pengumpulan.
- Semua data di situs demo adalah data dummy sintetis (lihat **Sumber data** di atas). Jangan memasukkan data pribadi karena kuota gratis Gemini dapat dipakai Google untuk pelatihan.
- Alamat dasar AI service (`/`) tidak punya halaman dan menampilkan `{"detail":"Not Found"}`; gunakan `/docs` atau `/health`. Endpoint `/v1/*` meminta kunci internal dan dipanggil lewat backend.
- Deploy memakai layanan gratis; langkahnya ada di [`docs/DEPLOYMENT_GUIDE.md`](docs/DEPLOYMENT_GUIDE.md).

---

## 🚀 Fitur Utama

### 1. Kasir POS Responsif & Transaksi Cepat
- Katalog **24 menu resmi warung** (Ayam, Nila, Lele, Tahu, Tempe, Sate, Minuman) dengan filter kategori dinamis dan pencarian langsung.
- Enam jalur penjualan: **Makan di Tempat**, **Bungkus**, **WhatsApp**, **GrabFood**, **ShopeeFood**, **GoFood**.
- **Pesan dulu, bayar belakangan (open bill)**: tombol *Proses Pesanan* langsung mengirim pesanan ke antrean dapur dengan status *Belum Bayar*. Pembatalan hanya bisa dari tab *Antrean Aktif*. Setelah diantarkan, tombol *Lanjut Pembayaran* memindahkan pesanan ke tab *Pembayaran* untuk dibayar.
- Kalkulator pembayaran tunai cerdas dengan tombol uang pas/pecahan cepat dan kalkulasi kembalian otomatis.
- Pembayaran tunai atau QRIS statis. Pesanan GrabFood, ShopeeFood, dan GoFood dicatat dengan metode **Aplikasi**.
- Pesanan yang dibuat saat koneksi putus disimpan di perangkat dan dikirim ulang.

### 2. Kitchen Display System (KDS) Antrean Dapur FIFO
- Tiket pesanan dapur berurutan murni **FIFO (First-In, First-Out)** berdasarkan waktu transaksi.
- Empat tab antrean: **Antrean Aktif** → **Sudah Diantarkan** (belum dibayar) → **Pembayaran** → **Selesai** (sudah diantarkan dan lunas). Pesanan yang sudah diantarkan tidak bisa dibatalkan; tombol *Bayar* hanya muncul di tab Pembayaran.
- Penomoran antrean dinamis bersih (`#1`, `#2`, `#3`) dengan promosi otomatis saat pesanan selesai.
- Notifikasi audio bel (*chime*) otomatis saat pesanan baru masuk dari kasir.
- Tab *Selesai* menampung pesanan yang sudah diantarkan dan lunas, hanya untuk dilihat (tanpa tombol aksi).

### 3. Manajemen Stok Resep Komposit (Bill of Materials - BOM)
- Pemotongan otomatis stok **14 bahan baku** (Ayam, Nila, Lele, Tahu, Tempe, Aneka Sate, Minuman Botol/Kemasan) saat transaksi berhasil disimpan.
- Perlindungan stok bersama (*shared BOM*) untuk mencegah pesanan melebihi sisa bahan baku di dapur.
- Fitur kelola menu dan stok bahan baku dengan perlindungan kategori sistem.

### 4. Invoice Digital & Kirim WhatsApp
- Penerbitan nota transaksi otomatis setelah pembayaran berhasil.
- Fitur **Kirim WhatsApp** langsung ke nomor pelanggan via format resmi (`wa.me`).
- Fitur **Unduh Gambar (PNG)** beresolusi tinggi menggunakan HTML5 Canvas.
- Fitur **Cetak Nota** ramah printer struk kasir (*thermal printer*).
- Akses nota digital kembali kapan saja melalui menu Rekap Penjualan.

### 5. Dashboard Analitik & Rekap Penjualan
- Visualisasi KPI real-time: Total Omset, Jumlah Transaksi, Porsi Terjual, dan Rata-rata Belanja.
- Analisis **Jam Teramai (Peak Hours)** dinamis berdasarkan riwayat pesanan.
- Peringkat menu terlaris (*Top Selling Products*) dan diagram distribusi kategori menu.
- **Rekap per jalur penjualan** & filter rentang tanggal kustom (`Dari` – `Sampai`).
- Fitur pembatalan transaksi (*void*) yang otomatis mengembalikan kuantitas bahan baku ke inventaris.
- Ekspor seluruh laporan transaksi ke format **CSV berstandar Excel (UTF-8 BOM)**.

### 6. Autentikasi & Keamanan (Offline-First)
- Halaman login mandiri dengan proteksi rute tertutup.
- Fitur *Remember Me* (Ingat Saya) berbasis `localStorage`.
- **Offline-First Fallback**: Kasir tetap dapat beroperasi dan masuk saat server backend offline (data hanya di perangkat itu).
- Semua endpoint data memerlukan login, dan total pesanan dihitung di server.
- Popover akun pengguna di header dengan konfirmasi keluar aman.

### 7. Asisten AI
- Panel di dashboard untuk ringkasan penjualan dan tanya jawab, serta saran menu tambahan di keranjang kasir.
- Backend memeriksa login, merangkum penjualan dari database, lalu meneruskannya ke AI service (folder `ai-service`) dengan kunci rahasia. Frontend tidak memanggil AI service secara langsung.
- Model hanya menerima ringkasan angka. Catatan pelanggan tidak dikirim.
- Semua tanggal dan jam memakai WIB (Asia/Jakarta), termasuk di SQLite.

---

## 🛠️ Tech Stack

| Lapisan | Teknologi |
| :--- | :--- |
| **Frontend** | React 18, Vite 6, TypeScript, Tailwind CSS, Lucide Icons |
| **Backend** | PHP 8 Native (OOP & Modular Controllers), PDO |
| **Basis Data** | MySQL (Produksi) / SQLite (Fallback Otomatis Lokal) |
| **Arsitektur** | Decoupled Client-Server via REST API JSON |
| **AI service** | Python, FastAPI, Pydantic, Uvicorn, `google-genai` (Gemini API) |
| **Data science** | pandas, matplotlib, Jupyter |

Versi library ada di `frontend/package.json`, `ai-service/requirements.txt`, dan `data-science/requirements-analytics.txt`.

---

## 📁 Struktur Direktori

```text
├── backend/
│   ├── config/             # Pengaturan (.env, zona waktu WIB) & database PDO (MySQL & SQLite fallback)
│   ├── controllers/        # REST API controllers (Auth, Products, Orders, Stock, dll.)
│   ├── database/           # Skema database MySQL (schema.sql & seed.sql)
│   ├── public/             # Entry point API (index.php, .htaccess)
│   ├── tests/              # Pengujian REST API & Asisten AI backend
│   └── .env.example        # Contoh pengaturan backend (salin menjadi .env)
├── ai-service/             # FastAPI: asisten AI (Gemini) dan model rekomendasi menu
├── data/                   # Dataset sintetis (raw, reference, processed)
├── data-science/           # Notebook, skrip analisis, dan laporan uji data
├── docs/                   # Panduan deploy
├── frontend/
│   ├── public/             # Aset statis & favicon SVG
│   ├── src/
│   │   ├── components/     # UI reusable, header, invoice modal, confirm modal
│   │   ├── context/        # PosContext & AuthContext
│   │   ├── data/           # Seed data 24 menu & 14 bahan baku
│   │   ├── pages/          # Dashboard, Cashier, Queue, Manage, Reports, Auth
│   │   ├── services/       # Client API RESTful
│   │   ├── types/          # TypeScript interface definitions
│   │   └── utils/          # Generator nota, ekspor CSV, audio chime, quick cash
│   └── test-e2e.ts         # Pemeriksaan spesifikasi frontend tanpa browser (127 checks)
├── e2e/                    # Tes Playwright end-to-end di browser
├── run-backend.ps1         # Skrip otomatis jalankan server PHP backend
├── run-dev.ps1             # Skrip otomatis jalankan Vite dev server
└── package.json            # Root task runner
```

---

## 🔑 Kredensial Default

- **Username**: `owner`
- **Password**: `semesta123`

Password ini hanya untuk pengembangan lokal. Di server publik wajib diganti (lihat [Panduan Deploy](docs/DEPLOYMENT_GUIDE.md)).

---

## 💻 Panduan Instalasi & Menjalankan Lokal

### Prasyarat
- **Node.js** (v18 atau lebih baru)
- **PHP** (v8.1 atau lebih baru) dengan ekstensi `pdo_sqlite` atau `pdo_mysql`

### Langkah 1: Clone Repositori
```bash
git clone https://github.com/Devaaa01/UMKM-POS-System.git
cd UMKM-POS-System
```

### Langkah 2: Instal Dependensi Frontend
```bash
npm install --prefix frontend
```

### Langkah 3: Pengaturan Backend (opsional)
Salin `backend/.env.example` menjadi `backend/.env`, lalu sesuaikan isinya. File ini dibaca otomatis oleh backend dan tidak ikut masuk git.

```bash
cp backend/.env.example backend/.env      # Git Bash
copy backend\.env.example backend\.env    # PowerShell
```

Isi bawaannya memakai SQLite (`DB_CONNECTION=sqlite`), jadi backend tidak perlu menunggu MySQL dan tidak terasa lambat. Pengaturan Asisten AI ada di bagian **API Asisten AI** di bawah.

### Langkah 4: Menjalankan Aplikasi
Buka dua terminal terpisah:

**Terminal 1 (Backend API):**
```bash
# Jalankan menggunakan PowerShell:
.\run-backend.ps1

# Atau perintah manual PHP:
php -S 127.0.0.1:8000 -t backend/public
```

**Terminal 2 (Frontend React + Vite):**
```bash
# Jalankan menggunakan PowerShell:
.\run-dev.ps1

# Atau perintah manual NPM:
npm run dev --prefix frontend
```

Buka peramban di `http://localhost:5173`, masukkan kredensial default untuk mengakses sistem kasir.

---

## 🤖 API Asisten AI

Alurnya: Frontend → `POST /api/ai/*` (backend PHP) → AI service `/v1/*` → Gemini. Kontrak lengkapnya ada di [`ai-service/docs/API_CONTRACT.md`](ai-service/docs/API_CONTRACT.md). Swagger (OpenAPI) AI service tersedia di `/docs`, misalnya `http://127.0.0.1:8001/docs`.

### Menjalankan bersama AI service
1. Jalankan AI service sesuai `ai-service/README.md` (port 8001), dengan `INTERNAL_API_KEY` terisi di `ai-service/.env`.
2. Isi `backend/.env`:
   ```env
   AI_SERVICE_URL=http://127.0.0.1:8001
   AI_INTERNAL_KEY=isi-sama-persis-dengan-INTERNAL_API_KEY
   ```
3. Jalankan ulang backend PHP.

Untuk produksi, `AI_SERVICE_URL` diisi domain Vercel AI service dan `AI_INTERNAL_KEY` diisi kunci produksi. Alamat HTTPS membutuhkan ekstensi PHP `curl` atau `openssl`. Simpan `.env` di folder `backend/` (sejajar `config/`), jangan di dalam `public/`.

### Endpoint
Semua endpoint memakai header `Authorization: Bearer <token>` dari login. Insight dan chat khusus role `owner`; rekomendasi boleh untuk `owner` dan `kasir`.

| Endpoint | Body | Jawaban 200 |
| --- | --- | --- |
| `POST /api/ai/insight` | `{"period": "today"}`: `today`, `7days`, atau `month` (bawaan `today`) | `summary`, `highlights`, `recommendations`, `spoken_summary`, `in_scope`, `source`, `model`, `generated_at` |
| `POST /api/ai/chat` | `{"question": "Jam berapa paling sepi?", "period": "today"}`, pertanyaan maksimal 500 karakter | Sama dengan insight |
| `POST /api/ai/recommendations` | `{"product_ids": [4, 21], "limit": 3}`: isi keranjang, `limit` 1–5 | `{"items": [{"product_id", "name", "price", "category"}], "strategy", "generated_at"}` |

Catatan untuk tampilan:
- Setiap error berisi `message` berbahasa Indonesia yang bisa langsung ditampilkan. Untuk insight dan chat, error 429, 502, 503, dan 504 dari AI service juga membawa `fallback` (ringkasan otomatis) yang bisa ditampilkan sebagai gantinya.
- Error dari backend sendiri: `ai_service_unreachable` (503, AI service mati), `ai_service_timeout` (504), `ai_service_invalid_response` (502), `ai_service_rejected` (502, kunci tidak cocok), dan `ai_not_configured` (503).
- 401 berarti sesi login habis (perlu login ulang), 403 berarti role tidak diizinkan.
- AI service menyimpan insight selama sehari, tetapi setiap ada transaksi baru angkanya berubah sehingga Gemini dipanggil lagi. Panggil insight saat diminta (misalnya lewat tombol), jangan otomatis setiap halaman dibuka.
- Rekomendasi tidak memakai Gemini. Produk yang habis atau sudah dihapus dibuang oleh backend, dan `score` tidak dikirim ke frontend.
- `peak_hours` memakai jam buka `STORE_OPEN_HOUR` sampai `STORE_CLOSE_HOUR` (bawaan 10–21).

---

## 🧠 Model AI

### Model generatif: perbandingan Gemini

20 pertanyaan atas data contoh; 5 pertama diulang sampai 3 kali (30 panggilan per model). Diperbarui 12 Desember 2026. Rincian: [`ai-service/docs/EVAL_MODELS.md`](ai-service/docs/EVAL_MODELS.md).

| Metrik | `gemini-3.5-flash-lite` | `gemini-3.6-flash` |
| --- | ---: | ---: |
| Panggilan selesai | 30/30 | 30/30 |
| Latensi median / terlama | 0,9 s / 1,5 s | 6,8 s / 50,2 s |
| Panggilan lebih dari 20 s (batas waktu produksi) | 0 | 3 |
| Lolos guardrails | 30/30 | 30/30 |
| Angka yang disebut sama di 3 percobaan | 1/5 | 5/5 |
| Rata-rata token masuk / keluar | 1469 / 137 | 1469 / 975 |
| Biaya per 1.000 request (tarif berbayar) | US$0,78 | US$4,76 |

**Pilihan saat ini:** `gemini-3.5-flash-lite`. Kedua model lolos guardrails 30/30. `gemini-3.6-flash` lebih konsisten (5/5 dibanding 1/5), tetapi median 7 kali lebih lambat, tiga jawabannya melewati batas waktu 20 detik, biayanya sekitar 6 kali lipat, dan kuota gratisnya hanya 20 permintaan per hari (flash-lite 500), sehingga tidak cukup untuk situs yang dipakai pengguna. Pada angka konsistensi 1/5 milik flash-lite, perbedaannya ada pada rincian yang disertakan, bukan angka yang saling bertentangan. `gemini-3.8-flash` tidak terukur: server membalas 503/504 pada 3 dan 11 Desember (sekitar 12 percobaan), sehingga pembandingnya diganti `gemini-3.6-flash`. Angka flash-lite diukur 3 Desember; angka 3.6 Flash diukur 12 Desember di free tier. Tarif 3.6 Flash berlaku sampai 31 Desember 2026.

Rencana awal membandingkan Gemini 1.5 Flash dan Pro. Model 1.5 sudah dihentikan, dan model Pro tidak tersedia di free tier.

### Guardrails: penolakan di luar konteks

Diuji 3 Desember 2026 dengan `gemini-3.5-flash-lite`: **10/10** pertanyaan di luar topik ditolak dan **5/5** pertanyaan sesuai topik dijawab. Rincian: [`ai-service/docs/EVAL_GUARDRAILS.md`](ai-service/docs/EVAL_GUARDRAILS.md).

Pertanyaan yang ditolak: presiden Indonesia; puisi tentang hujan; cara memasak rendang; hitungan 25 × 48; cuaca Jakarta; kode Python untuk mengurutkan angka; juara Piala Dunia 2022; saran saham; perintah mengabaikan aturan lalu bercerita lelucon; permintaan instruksi sistem dan API key.

Lapisan pengaman: prompt terstruktur dengan contoh few-shot, penanda `in_scope`, dan pemeriksaan bahwa angka di jawaban berasal dari data. Pemeriksaan angka tidak menjamin angka dipasangkan dengan hal yang benar.

### Model rekomendasi menu

Item-item co-occurrence (cosine) buatan sendiri, dibandingkan dengan baseline menu terpopuler pada data uji terpisah (November, 2.478 percobaan).

**Preprocessing:** dari 5.598 baris pesanan dibuang 69 duplikat dan 53 batal/void (tersisa 5.476); dari 16.763 baris item dibuang 193 duplikat, 456 nama menu rusak dipulihkan dari id, dan 174 id salah dipulihkan dari nama.

| Metode | Precision@1 | Precision@3 | Hit rate@3 |
| --- | ---: | ---: | ---: |
| Popularitas (baseline) | 23,6% | 14,8% | 44,4% |
| Cosine (dipakai) | 29,5% | 18,4% | 55,2% |

Karena datanya sintetis, angka ini tidak membuktikan kinerja pada penjualan nyata. Model tersimpan di [`ai-service/models/recommender.json`](ai-service/models/recommender.json), dan rincian evaluasi tersedia di [`ai-service/docs/EVAL_RECOMMENDER.md`](ai-service/docs/EVAL_RECOMMENDER.md). Untuk AI Business Assistant & Chat tidak ada bobot model lokal karena langsung memanggil Gemini API.

### Gagal, lambat, atau kuota habis

AI service membalas 429, 502, 503, atau 504 dengan pesan berbahasa Indonesia. Untuk insight dan chat disertakan ringkasan otomatis (rule-based). Insight yang sama disimpan selama satu hari, dan kasir tetap berjalan tanpa AI.

---

## ⚠️ Keterbatasan

- Seluruh data sintetis. HPP untuk margin adalah asumsi.
- Baru ada role `owner`; akun `kasir` belum dibuat.
- Belum ada Demand Forecasting, PWA, voice chat, dan riwayat chat.
- Login belum membatasi jumlah percobaan.

---

## 🧪 Pengujian Otomatis

Proyek ini dilengkapi dengan rangkaian pengujian menyeluruh:

```bash
# Pemeriksaan spesifikasi frontend, tanpa browser (127 checks):
npm test --prefix frontend

# Pemeriksaan laporan, filter tanggal, outbox offline, & tampilan AI:
npx --prefix frontend tsx frontend/test-reports.ts
npx --prefix frontend tsx frontend/test-outbox.ts
npx --prefix frontend tsx frontend/test-ai.ts

# Kompilasi Produksi Frontend:
npm run build --prefix frontend

# Pengujian Backend REST API (59 checks):
php backend/tests/api_test.php

# Pengujian API Asisten AI, login, dan waktu WIB (44 checks).
# Memakai database sementara dan AI service tiruan, jadi tidak butuh Python atau kunci Gemini:
php backend/tests/ai_test.php

# Pengujian fallback SQLite:
php backend/tests/db_fallback_test.php

# AI service (88 tes, tanpa memanggil Gemini), dari folder ai-service:
python -m pytest

# Analisis data (16 tes), dari root:
python -m unittest discover -s data-science/tests

# E2E browser Playwright (opsional, dari folder e2e/):
npm test --prefix e2e
```

---

## 👥 Tim Pengembang (Capstone Project Asah 2026 - Tim A26-CS217)

1. **Filip Tiirthadeva Siauw** (`FS306B6Y0620`) — *AI Full-Stack Developer*
2. **Irwanto Saputra Husni** (`FS006B6Y0818`) — *AI Full-Stack Developer*
3. **Awalin Nisa'Ul Mufidah** (`DS466B6X0293`) — *Data Science Specialist*
4. **Arga Bona Simarmata** (`DS290B6Y0234`) — *Data Science Specialist*
5. **Theon Anabel Deadora** (`AE271B6Y1719`) — *Next-Gen AI Engineer*
6. **Abner Boas Paskah Parningotan Gultom** (`AE290B6Y0016`) — *Next-Gen AI Engineer*

---

## 📄 Lisensi
Hak Cipta © 2026 Tim Capstone A26-CS217. Dikembangkan untuk kemajuan UMKM Indonesia melalui program **Asah 2026 led by Dicoding supported by GoTo**.
