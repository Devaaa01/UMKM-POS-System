# Panduan Deployment cPanel IDwebhost (Paket Giga)
## POS Kasir & Dapur "Ayam Cabe Ijo Semesta"

Dokumen ini memandu proses deployment sistem POS lengkap (Frontend React Single Page Application + Backend PHP REST API + MySQL Database) ke shared hosting **IDwebhost Paket Giga** berbasis cPanel.

---

### Struktur Target Direktori di `public_html`

```
public_html/
├── assets/                     # File bundler React (JS, CSS, gambar dari frontend/dist/assets)
├── favicon.svg / vite.svg      # Aset statis frontend
├── index.html                  # Entry point React SPA (dari frontend/dist/index.html)
├── .htaccess                   # Konfigurasi routing SPA & redirect API root
└── api/                        # Backend REST API PHP
    ├── index.php               # Entry point API (dari backend/public/index.php)
    ├── .htaccess               # Rewrite rule API & header Authorization FastCGI
    ├── config/
    │   └── Database.php        # Konfigurasi koneksi MySQL
    ├── controllers/
    │   ├── AuthController.php
    │   ├── CategoryController.php
    │   ├── IngredientController.php
    │   ├── ProductController.php
    │   ├── OrderController.php
    │   ├── TransactionController.php
    │   └── BackupController.php
    └── database/
        ├── schema.sql
        └── seed.sql
```

---

### Langkah 1: Login ke cPanel IDwebhost

1. Buka browser dan akses URL cPanel Anda:
   * Format: `https://namadomain.com:2083` atau `https://cpanel.namadomain.com`
   * Atau login melalui Member Area IDwebhost -> Kelola Layanan -> Login ke cPanel.
2. Masukkan **Username** dan **Password** cPanel Anda.

---

### Langkah 2: Buat Database & User MySQL via MySQL Database Wizard

1. Pada dashboard cPanel, cari grup menu **Databases** dan klik **MySQL® Database Wizard**.
2. **Step 1: Create A Database**
   * Masukkan nama database, misalnya: `pos`
   * Nama lengkap database akan menjadi: `usernamecpanel_pos`
   * Klik **Next Step**.
3. **Step 2: Create Database Users**
   * Masukkan nama user database, misalnya: `posuser`
   * Nama lengkap user: `usernamecpanel_posuser`
   * Buat password yang kuat menggunakan tombol **Password Generator** (simpan password ini di notepad).
   * Klik **Create User**.
4. **Step 3: Add User to the Database**
   * Centang opsi **ALL PRIVILEGES** agar user memiliki izin penuh.
   * Klik **Make Changes**.
5. Catat 4 informasi penting berikut:
   * **DB Host**: `localhost`
   * **DB Name**: `usernamecpanel_pos`
   * **DB User**: `usernamecpanel_posuser`
   * **DB Pass**: `[password_yang_anda_buat]`

---

### Langkah 3: Import Schema & Seed Data via phpMyAdmin

1. Kembali ke dashboard utama cPanel, pada menu **Databases**, klik **phpMyAdmin**.
2. Di panel sebelah kiri phpMyAdmin, klik nama database yang baru dibuat (`usernamecpanel_pos`).
3. **Import `schema.sql`**:
   * Klik tab **Import** pada menu atas.
   * Pada bagian **File to import**, klik **Choose File** / **Browse** lalu pilih file `backend/database/schema.sql` dari komputer Anda.
   * Pastikan format **SQL** terpilih, lalu gulir ke bawah dan klik **Go** / **Kirim**.
   * Tunggu hingga muncul notifikasi hijau tanda semua tabel berhasil dibuat (7 tabel utama + users + tokens).
4. **Import `seed.sql`**:
   * Klik kembali tab **Import**.
   * Klik **Choose File** lalu pilih file `backend/database/seed.sql` dari komputer Anda.
   * Klik **Go** / **Kirim**.
   * Verifikasi bahwa tabel `products` berisi 24 menu resmi, `ingredients` berisi 9 bahan baku awal, dan `users` berisi akun default kasir/owner (`owner` / `semesta123`).

---

### Langkah 4: Konfigurasi `backend/config/Database.php`

1. Buka file `backend/config/Database.php` di editor lokal sebelum diunggah (atau edit melalui **File Manager** cPanel setelah diunggah).
2. Perbarui nilai default konfigurasi MySQL sesuai kredensial Step 2:

```php
        $connection = self::getConfig('DB_CONNECTION', 'mysql');
        $host       = self::getConfig('DB_HOST', 'localhost');
        $port       = self::getConfig('DB_PORT', '3306');
        $database   = self::getConfig('DB_NAME', 'usernamecpanel_pos');
        $user       = self::getConfig('DB_USER', 'usernamecpanel_posuser');
        $pass       = self::getConfig('DB_PASS', 'PasswordDatabaseAnda123!');
```

3. Simpan perubahan file.

---

### Langkah 5: Build Frontend React & Upload ke `public_html`

1. Di komputer lokal Anda, buka terminal PowerShell/Bash pada folder proyek:
   ```bash
   cd frontend
   npm install
   npm run build
   ```
2. Pastikan proses build selesai tanpa error dan menghasilkan folder `frontend/dist/`.
3. Buka **File Manager** di cPanel, lalu masuk ke direktori **`public_html`**.
4. Kompresi seluruh isi di dalam folder `frontend/dist/` (bukan foldernya, melainkan isinya: folder `assets/`, file `index.html`, `favicon.svg`, dll.) menjadi format `.zip`.
5. Di File Manager cPanel, klik tombol **Upload** di menu atas, pilih file zip tersebut.
6. Setelah upload selesai (indikator 100% hijau), kembali ke File Manager, klik kanan file zip lalu pilih **Extract** ke `/public_html`.
7. Hapus file zip setelah selesai diekstrak.

---

### Langkah 6: Upload Backend ke `public_html/api/`

1. Di dalam `public_html`, buat folder baru bernama **`api`** jika belum ada.
2. Siapkan file backend lokal:
   * Salin `backend/public/index.php` menjadi `public_html/api/index.php`
   * Salin `backend/public/.htaccess` menjadi `public_html/api/.htaccess`
   * Salin seluruh folder `backend/config/` ke `public_html/api/config/`
   * Salin seluruh folder `backend/controllers/` ke `public_html/api/controllers/`
   * Salin seluruh folder `backend/database/` ke `public_html/api/database/`
3. Kompresi struktur di atas menjadi `backend.zip`, unggah ke `public_html/api/`, lalu ekstrak.
4. Periksa file `public_html/api/index.php` untuk memastikan path require sesuai dengan struktur:
   ```php
   require_once __DIR__ . '/config/Database.php';
   require_once __DIR__ . '/controllers/AuthController.php';
   require_once __DIR__ . '/controllers/CategoryController.php';
   require_once __DIR__ . '/controllers/IngredientController.php';
   require_once __DIR__ . '/controllers/ProductController.php';
   require_once __DIR__ . '/controllers/OrderController.php';
   require_once __DIR__ . '/controllers/TransactionController.php';
   require_once __DIR__ . '/controllers/BackupController.php';
   ```

---

### Langkah 7: Konfigurasi `.htaccess`

#### A. File `public_html/.htaccess` (Root Direktori untuk React SPA & API Bridge)
Buat atau edit file `.htaccess` di root `public_html/`:

```apache
<IfModule mod_rewrite.c>
    RewriteEngine On
    RewriteBase /

    # Pastikan header Authorization diteruskan ke FastCGI / PHP-FPM
    RewriteCond %{HTTP:Authorization} .
    RewriteRule .* - [E=HTTP_AUTHORIZATION:%{HTTP:Authorization}]

    # Arahkan semua request /api/* langsung ke folder api/
    RewriteRule ^api/(.*)$ api/$1 [L]

    # Jangan rewrite jika file atau folder fisik memang ada
    RewriteCond %{REQUEST_FILENAME} -f [OR]
    RewriteCond %{REQUEST_FILENAME} -d
    RewriteRule ^ - [L]

    # Semua route frontend diarahkan ke index.html (SPA Fallback)
    RewriteRule ^ index.html [L]
</IfModule>

# Security Headers & Caching Statis
<IfModule mod_headers.c>
    Header set X-Content-Type-Options "nosniff"
    Header set X-Frame-Options "SAMEORIGIN"
    Header set X-XSS-Protection "1; mode=block"
    Header set Referrer-Policy "strict-origin-when-cross-origin"
</IfModule>
```

#### B. File `public_html/api/.htaccess` (Routing REST API PHP)
Pastikan file `public_html/api/.htaccess` berisi:

```apache
<IfModule mod_rewrite.c>
    RewriteEngine On
    RewriteBase /api/

    # Meneruskan Authorization header ke PHP runtime
    RewriteCond %{HTTP:Authorization} .
    RewriteRule .* - [E=HTTP_AUTHORIZATION:%{HTTP:Authorization}]

    # Jika file ada secara fisik, akses langsung
    RewriteCond %{REQUEST_FILENAME} -f [OR]
    RewriteCond %{REQUEST_FILENAME} -d
    RewriteRule ^ - [L]

    # Tangkap semua request endpoint API dan teruskan ke index.php
    RewriteRule ^ index.php [QSA,L]
</IfModule>
```

---

### Langkah 8: Verifikasi & Testing di Domain Live

Lakukan pengujian langsung melalui browser:

1. **Test Health Endpoint:**
   Buka URL: `https://namadomain.com/api/health`
   Respon yang diharapkan:
   ```json
   {
     "status": "ok",
     "timestamp": "2026-11-02T...",
     "driver": "mysql"
   }
   ```
   *Jika driver adalah `mysql`, koneksi database telah 100% aktif dan berjalan optimal.*

2. **Test Frontend SPA:**
   * Buka `https://namadomain.com`
   * Halaman Kasir / Dashboard harus tampil bersih dengan 24 katalog menu lengkap.
   * Refresh browser pada halaman apapun (misal `https://namadomain.com/queue`) untuk memastikan tidak terjadi 404 (SPA routing berjalan benar).

3. **Test Transaksi Kasir & Sinkronisasi DB:**
   * Tambahkan produk ke keranjang belanja.
   * Tekan tombol Bayar (Checkout), pilih Tunai / QRIS, dan selesaikan transaksi.
   * Buka tab **Antrean Dapur**: pesanan harus langsung muncul di antrean aktif.
   * Buka phpMyAdmin di cPanel: periksa tabel `orders` dan `transactions` untuk memastikan data tersimpan secara permanen di database MySQL.

---

### Troubleshooting & Solusi Praktis

| Masalah | Penyebab Umum | Solusi |
|---|---|---|
| **500 Internal Server Error** saat membuka `/api/health` | Kredensial MySQL salah atau ekstensi PDO MySQL nonaktif | Buka cPanel -> **Select PHP Version** (PHP 8.1 - 8.3), pastikan modul `pdo_mysql` dicentang. Cek kembali `DB_NAME`, `DB_USER`, `DB_PASS` di `Database.php`. |
| **401 Unauthorized** pada endpoint yang butuh token | Apache/cPanel FastCGI memotong header `Authorization` | Pastikan baris `RewriteRule .* - [E=HTTP_AUTHORIZATION:%{HTTP:Authorization}]` ada pada `.htaccess` di root maupun di folder `/api/`. |
| **404 Not Found** saat refresh halaman di frontend | File `.htaccess` root belum mengarahkan ke `index.html` | Pastikan baris `RewriteRule ^ index.html [L]` aktif di `public_html/.htaccess`. |
| Perubahan kode tidak muncul di browser | Cache browser atau Cloudflare aktif | Tekan `Ctrl + Shift + R` (Hard Reload) di browser, atau purge cache jika menggunakan Cloudflare. |
