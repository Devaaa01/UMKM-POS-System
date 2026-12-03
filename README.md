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
- Tiga tab antrean: **Antrean Aktif** → **Sudah Diantarkan** → **Pembayaran**. Pesanan yang sudah diantarkan tidak bisa dibatalkan; tombol *Bayar* hanya muncul di tab Pembayaran.
- Penomoran antrean dinamis bersih (`#1`, `#2`, `#3`) dengan promosi otomatis saat pesanan selesai.
- Notifikasi audio bel (*chime*) otomatis saat pesanan baru masuk dari kasir.
- Tab riwayat pesanan selesai dengan fitur pemulihan (*restore*) tiket antrean.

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
│   ├── config/             # Konfigurasi database PDO (MySQL & SQLite fallback)
│   ├── controllers/        # REST API controllers (Auth, Products, Orders, Stock, dll.)
│   ├── database/           # Skema database MySQL (schema.sql & seed.sql)
│   ├── public/             # Entry point API (index.php, .htaccess)
│   └── tests/              # Pengujian unit & REST API backend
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

### Langkah 3: Menjalankan Aplikasi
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

## 🧪 Pengujian Otomatis

Proyek ini dilengkapi dengan rangkaian pengujian menyeluruh:

```bash
# Pengujian Frontend E2E (125 assertions lolos 100%):
npm test --prefix frontend

# Kompilasi Produksi Frontend:
npm run build --prefix frontend

# Pengujian Backend REST API (48 endpoint checks lolos 100%):
php backend/tests/api_test.php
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
