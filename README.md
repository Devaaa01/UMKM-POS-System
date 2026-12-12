# Ayam Cabe Ijo Semesta — Sistem Kasir POS & Manajemen Operasional UMKM

Aplikasi kasir Point of Sale (POS) dan manajemen operasional terpadu berbasis web responsif, dirancang khusus untuk digitalisasi operasional UMKM kuliner **"Ayam Cabe Ijo Semesta"**.

---

## 🚀 Fitur Utama

### 1. Kasir POS Responsif & Transaksi Cepat
- Katalog **24 menu resmi warung** (Ayam, Nila, Lele, Tahu, Tempe, Sate, Minuman) dengan filter kategori dinamis dan pencarian langsung.
- Pilihan tipe pesanan: **Makan di Tempat (Dine-in)** atau **Bungkus (Takeaway)**.
- **Pesan dulu, bayar belakangan (open bill)**: tombol *Proses Pesanan* langsung mengirim pesanan ke antrean dapur dengan status *Belum Bayar*. Pembatalan hanya bisa dari tab *Antrean Aktif*. Setelah diantarkan, tombol *Lanjut Pembayaran* memindahkan pesanan ke tab *Pembayaran* untuk dibayar.
- Kalkulator pembayaran tunai cerdas dengan tombol uang pas/pecahan cepat dan kalkulasi kembalian otomatis.
- Dukungan pembayaran non-tunai (QRIS statis).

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
- Fitur pembatalan transaksi (*void*) yang otomatis mengembalikan kuantitas bahan baku ke inventaris.
- Ekspor seluruh laporan transaksi ke format **CSV berstandar Excel (UTF-8 BOM)**.

### 6. Autentikasi & Keamanan (Offline-First)
- Halaman login mandiri dengan proteksi rute tertutup.
- Fitur *Remember Me* (Ingat Saya) berbasis `localStorage`.
- **Offline-First Fallback**: Kasir tetap dapat beroperasi dan masuk saat server backend offline.
- Popover akun pengguna di header dengan konfirmasi keluar aman.

### 7. Asisten AI (backend siap, tampilan menyusul)
- Backend menyediakan `/api/ai/insight`, `/api/ai/chat`, dan `/api/ai/recommendations` sebagai jembatan ke AI service (folder `ai-service`: Gemini dan model rekomendasi menu).
- Backend memeriksa login (token belum kedaluwarsa, khusus owner), merangkum penjualan dari database, lalu meneruskannya dengan kunci rahasia. Frontend tidak memanggil AI service secara langsung.
- Semua tanggal dan jam memakai WIB (Asia/Jakarta), termasuk di SQLite.

---

## 🛠️ Tech Stack

| Lapisan | Teknologi |
| :--- | :--- |
| **Frontend** | React 18, Vite 6, TypeScript, Tailwind CSS, Lucide Icons |
| **Backend** | PHP 8 Native (OOP & Modular Controllers), PDO |
| **Basis Data** | MySQL (Produksi) / SQLite (Fallback Otomatis Lokal) |
| **Arsitektur** | Decoupled Client-Server via REST API JSON |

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
│   └── test-e2e.ts         # Test suite E2E spesifikasi frontend (125 checks)
├── run-backend.ps1         # Skrip otomatis jalankan server PHP backend
├── run-dev.ps1             # Skrip otomatis jalankan Vite dev server
└── package.json            # Root task runner
```

---

## 🔑 Kredensial Default

- **Username**: `owner`
- **Password**: `semesta123`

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

Alurnya: Frontend → `POST /api/ai/*` (backend PHP) → AI service `/v1/*` → Gemini. Kontrak lengkapnya ada di `ai-service/docs/API_CONTRACT.md` (branch `feat/ae-ai-service`).

### Menjalankan bersama AI service
1. Jalankan AI service sesuai `ai-service/README.md` (port 8001), dengan `INTERNAL_API_KEY` terisi di `ai-service/.env`.
2. Isi `backend/.env`:
   ```env
   AI_SERVICE_URL=http://127.0.0.1:8001
   AI_INTERNAL_KEY=isi-sama-persis-dengan-INTERNAL_API_KEY
   ```
3. Jalankan ulang backend PHP.

Untuk produksi, `AI_SERVICE_URL` diisi domain Vercel AI service dan `AI_INTERNAL_KEY` diisi kunci produksi. Alamat HTTPS membutuhkan ekstensi PHP `curl` atau `openssl` (di cPanel biasanya sudah aktif). Simpan `.env` di folder `backend/` (sejajar `config/`), jangan di dalam `public/`.

### Endpoint
Semua endpoint memakai header `Authorization: Bearer <token>` dari login, dan khusus role `owner`.

| Endpoint | Body | Jawaban 200 |
| --- | --- | --- |
| `POST /api/ai/insight` | `{"period": "today"}`: `today`, `7days`, atau `month` (bawaan `today`) | `summary`, `highlights`, `recommendations`, `spoken_summary`, `in_scope`, `source`, `model`, `generated_at` |
| `POST /api/ai/chat` | `{"question": "Jam berapa paling sepi?", "period": "today"}`, pertanyaan maksimal 500 karakter | Sama dengan insight |
| `POST /api/ai/recommendations` | `{"product_ids": [4, 21], "limit": 3}`: isi keranjang, `limit` 1–5 | `{"items": [{"product_id", "name", "price", "category"}], "strategy", "generated_at"}` |

Catatan untuk tampilan:
- Setiap error berisi `message` berbahasa Indonesia yang bisa langsung ditampilkan. Untuk insight dan chat, error 429, 502, 503, dan 504 dari AI service juga membawa `fallback` (ringkasan otomatis) yang bisa ditampilkan sebagai gantinya.
- Error dari backend sendiri: `ai_service_unreachable` (503, AI service mati), `ai_service_timeout` (504), `ai_service_invalid_response` (502), `ai_service_rejected` (502, kunci tidak cocok), dan `ai_not_configured` (503).
- 401 berarti sesi login habis (perlu login ulang), 403 berarti bukan owner.
- AI service menyimpan insight selama sehari, tetapi setiap ada transaksi baru angkanya berubah sehingga Gemini dipanggil lagi. Panggil insight saat diminta (misalnya lewat tombol), jangan otomatis setiap halaman dibuka.
- Rekomendasi tidak memakai Gemini. Produk yang habis atau sudah dihapus dibuang oleh backend, dan `score` tidak dikirim ke frontend.
- `peak_hours` memakai jam buka `STORE_OPEN_HOUR` sampai `STORE_CLOSE_HOUR` (bawaan 10–21).

---

## 🧪 Pengujian Otomatis

Proyek ini dilengkapi dengan rangkaian pengujian menyeluruh:

```bash
# Pengujian Frontend E2E (125 assertions lolos 100%):
npm test --prefix frontend

# Kompilasi Produksi Frontend:
npm run build --prefix frontend

# Pengujian Backend REST API (48 endpoint checks lolos 100%):
php backend/tests/api_test.php

# Pengujian API Asisten AI, login, dan waktu WIB (42 checks lolos 100%).
# Memakai database sementara dan AI service tiruan, jadi tidak butuh Python atau kunci Gemini:
php backend/tests/ai_test.php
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
