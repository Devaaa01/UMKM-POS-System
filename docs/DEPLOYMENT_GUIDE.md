# Panduan Deploy (layanan gratis, untuk demo)

Disiapkan Theon (AE) sebagai cadangan untuk pekerjaan deploy tim FS. Pemilik bagian ini tetap tim FS.

| Bagian | Tempat | Alamat |
| --- | --- | --- |
| AI service (FastAPI) | Vercel Hobby | `https://NAMA-AI.vercel.app` |
| Backend (PHP) dan database (MariaDB) | alwaysdata Free | `https://AKUN.alwaysdata.net` |
| Frontend (React) | Vercel Hobby | `https://NAMA-POS.vercel.app` |

Ganti `AKUN`, `NAMA-AI`, dan `NAMA-POS` dengan nama Anda. Kerjakan berurutan.

**Aturan:** hanya data dummy. Jangan menaruh key atau password di git, chat, atau screenshot. Paket Hobby Vercel hanya untuk non-komersial, dan paket gratis alwaysdata hanya untuk non-profit.

## 0. Persiapan (laptop, PowerShell)

```powershell
cd "D:\Capstone Dicoding\UMKM-POS-System"
git status
git switch main
git pull --ff-only
node -v
php -v
npm install --global vercel@latest
vercel login
```

Jika `git switch` ditolak, jangan hapus apa pun. Baca pesannya dulu.

## 1. AI service ke Vercel

Rinciannya ada di `ai-service/docs/DEPLOY.md`.

1. Buat key internal **baru** khusus produksi. Simpan di password manager; dipakai lagi di langkah 2.5.

   ```powershell
   python -c "import secrets; print(secrets.token_hex(32))"
   ```

2. Buat project:

   ```powershell
   cd "D:\Capstone Dicoding\UMKM-POS-System\ai-service"
   vercel link
   ```

   Project baru, lokasi kode `./`, tanpa mengubah pengaturan, tanpa menghubungkan Git, tanpa menarik environment variables.

3. Di dashboard Vercel, **sebelum deploy pertama**:
   - Team Settings > Data Preferences: matikan pemakaian data untuk training.
   - Project > Settings > Environment Variables (Production):

   | Nama | Nilai |
   | --- | --- |
   | `GEMINI_API_KEY` | key Google AI Studio (tipe Sensitive) |
   | `INTERNAL_API_KEY` | key dari langkah 1 (tipe Sensitive) |
   | `GEMINI_MODEL` | `gemini-3.5-flash-lite` |
   | `GEMINI_TIMEOUT_SECONDS` | `20` |

4. Deploy dan uji:

   ```powershell
   vercel --prod
   Invoke-RestMethod "https://NAMA-AI.vercel.app/health" -TimeoutSec 60
   ```

   Pakai domain production (lihat halaman project), bukan URL deployment yang berisi kode acak.

**Berhasil jika:** `/health` menjawab JSON, dan tab **Source** pada deployment tidak memuat `.env`. Jika ada `.env`, hapus deployment itu dan ganti kedua key.

## 2. Backend dan database ke alwaysdata

Semua nama persis (database, user, host) lihat di panel `https://admin.alwaysdata.com`.

### 2.1 Database

1. **Databases > MySQL**: tambah database bernama `pos`. Panel biasanya memberi awalan, misalnya `AKUN_pos`. Catat nama lengkapnya.
2. **Databases > MySQL > Users**: pakai user yang ada atau buat baru, beri hak penuh pada database itu, dan set password.

### 2.2 Akses SSH

**Remote access > SSH**: edit user SSH, aktifkan login dengan password. Uji dari laptop:

```powershell
ssh AKUN@ssh-AKUN.alwaysdata.net
```

Ketik `exit` untuk keluar.

### 2.3 Upload backend

`git archive` hanya mengemas file yang ter-commit, jadi `.env` dan `pos.sqlite` dari laptop tidak ikut.

```powershell
cd "D:\Capstone Dicoding\UMKM-POS-System"
git archive --format=tar.gz -o "$HOME\pos-backend.tar.gz" origin/main backend
scp "$HOME\pos-backend.tar.gz" AKUN@ssh-AKUN.alwaysdata.net:
ssh AKUN@ssh-AKUN.alwaysdata.net
```

Di server:

```bash
mkdir -p ~/pos && tar -xzf ~/pos-backend.tar.gz -C ~/pos
ls -a ~/pos/backend/public
```

Harus terlihat `.htaccess` dan `index.php`.

### 2.4 Impor skema dan data contoh (di server)

```bash
cd ~/pos/backend/database
mysql -h mysql-AKUN.alwaysdata.net -u AKUN -p --init-command="SET time_zone='+07:00'" AKUN_pos < schema.sql
mysql -h mysql-AKUN.alwaysdata.net -u AKUN -p --init-command="SET time_zone='+07:00'" AKUN_pos < seed.sql
```

Ganti `-u AKUN` bila Anda membuat user lain. Impor `seed.sql` cukup sekali.

### 2.5 File `.env` di server

```bash
nano ~/pos/backend/.env
```

Isi (tanpa komentar di akhir baris):

```env
DB_CONNECTION=mysql
DB_HOST=mysql-AKUN.alwaysdata.net
DB_PORT=3306
DB_NAME=AKUN_pos
DB_USER=AKUN
DB_PASS=password-database-anda
AI_SERVICE_URL=https://NAMA-AI.vercel.app
AI_INTERNAL_KEY=key-dari-langkah-1
AI_TIMEOUT_SECONDS=30
STORE_OPEN_HOUR=10
STORE_CLOSE_HOUR=21
```

```bash
chmod 600 ~/pos/backend/.env
```

### 2.6 Ganti password `owner` (wajib, sebelum situs dibuka)

Password bawaan tertulis di README publik.

1. Di laptop, jalankan perintah ini, ketik password baru, lalu Enter. Salin hasilnya (diawali `$2y$`).

   ```powershell
   php -r "echo password_hash(trim(fgets(STDIN)), PASSWORD_DEFAULT), PHP_EOL;"
   ```

2. Di server, masuk ke MariaDB:

   ```bash
   mysql -h mysql-AKUN.alwaysdata.net -u AKUN -p AKUN_pos
   ```

3. Di prompt `MariaDB>`:

   ```sql
   UPDATE users SET password_hash = 'TEMPEL-HASH-DI-SINI' WHERE username = 'owner';
   exit
   ```

### 2.7 Hapus `seed.sql` di server (wajib)

```bash
rm ~/pos/backend/database/seed.sql
rm -f ~/pos/backend/database/pos.sqlite
```

Alasannya: bila MariaDB tidak tersambung, backend memakai SQLite dan mengisinya dari `seed.sql`, termasuk password bawaan. Tanpa file itu tidak ada akun yang bisa dipakai di database cadangan.

### 2.8 Aktifkan situs

**Web > Sites**: edit situs bawaan `AKUN.alwaysdata.net` (atau tambah situs):

| Isian | Nilai |
| --- | --- |
| Addresses | `AKUN.alwaysdata.net` |
| Type | PHP |
| Root directory | `pos/backend/public/` (relatif terhadap home) |
| PHP version | 8.3 atau lebih baru |

Jika ada opsi paksa HTTPS, aktifkan.

### 2.9 Uji backend (laptop)

```powershell
$api = "https://AKUN.alwaysdata.net/api"
Invoke-RestMethod "$api/health"

$pw = Read-Host "Password owner baru"
$body = @{ username = "owner"; password = $pw } | ConvertTo-Json
$token = (Invoke-RestMethod -Method Post "$api/auth/login" -ContentType "application/json" -Body $body).token
$auth = @{ Authorization = "Bearer $token" }

Invoke-RestMethod "$api/auth/me" -Headers $auth
Invoke-RestMethod -Method Post "$api/ai/insight" -Headers $auth -ContentType "application/json" -Body '{"period":"7days"}'
```

**Berhasil jika:**
- `health` berisi `driver: mysql` dan `database_fallback: False`.
- `auth/me` menampilkan `owner`.
- `ai/insight` berisi `source: gemini` atau `cache`.
- Membuka `$api/products` tanpa token ditolak (401).
- Login dengan password bawaan ditolak.

## 3. Frontend ke Vercel

```powershell
cd "D:\Capstone Dicoding\UMKM-POS-System\frontend"
vercel link
vercel env add VITE_API_BASE_URL production
vercel --prod
```

- Saat `vercel link`: project baru, lokasi `./`, framework Vite terdeteksi, tanpa Git, tanpa menarik environment variables.
- Nilai `VITE_API_BASE_URL`: `https://AKUN.alwaysdata.net/api` (tanpa `/` di akhir). Ini bukan rahasia.
- Nilai ini dibaca saat build. Setiap mengubahnya, jalankan `vercel --prod` lagi.

`vercel link` dapat membuat folder `.vercel` dan mengubah `.gitignore`. Jangan di-commit.

## 4. Uji publik (dari HP atau jendela incognito)

| No | Langkah | Hasil yang diharapkan |
| --- | --- | --- |
| 1 | Login `owner` dengan password baru | Masuk |
| 2 | Kasir: pilih menu, Proses Pesanan, bayar | Nota tampil |
| 3 | Tab antrean | Pesanan muncul |
| 4 | Rekap, ekspor CSV | File terunduh, kolom terpisah di Excel |
| 5 | Dashboard, Asisten AI | Ringkasan berlabel "Dibuat AI" atau "Tersimpan hari ini" |
| 6 | Peringatan database di layar | Tidak muncul |

Catat hasilnya. Ini bahan laporan uji.

## 5. Jika bermasalah

| Gejala | Periksa |
| --- | --- |
| `health` berisi `driver: sqlite` | `DB_HOST`, `DB_NAME`, `DB_USER`, `DB_PASS` di `.env` server |
| 404 untuk semua `/api/...` | Root directory situs harus `pos/backend/public/` |
| Login berhasil, lalu semua 401 | `.htaccess` ada di `public/` |
| Login ditolak setelah ganti password | Hash terpotong saat ditempel; ulangi 2.6 |
| Frontend memanggil `vercel.app/api` | `VITE_API_BASE_URL` belum diisi saat build; isi lalu `vercel --prod` |
| `ai_not_configured` | `AI_SERVICE_URL` atau `AI_INTERNAL_KEY` kosong |
| `ai_service_unreachable` | Alamat AI service salah |
| `ai_service_rejected` | `AI_INTERNAL_KEY` beda dengan `INTERNAL_API_KEY` di Vercel |
| `upstream_unavailable` / `rate_limited` | Gemini sibuk atau kuota habis; ringkasan otomatis tetap tampil |
| Halaman "Authentication Required" | Pakai domain production Vercel |

## 6. Memperbarui backend

Ulangi 2.3, lalu **hapus lagi `seed.sql`** (langkah 2.7), karena arsip baru membawanya kembali. `.env` di server tidak tertimpa.

## 7. Batasan yang diketahui

- Jika server tidak terjangkau, layar login masih menerima mode offline di perangkat itu. Mode ini tidak bisa membaca atau mengubah data server.
- Login belum membatasi jumlah percobaan. Pakai password panjang.
- Data contoh bertanggal hari saat diimpor. Sebelum demo, masukkan beberapa transaksi lewat kasir.
