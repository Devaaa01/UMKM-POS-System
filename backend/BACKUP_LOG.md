# Catatan backup pekerjaan Full-Stack

Backup dilakukan karena tenggat proyek. Hasil kerja pemilik tetap di branch mereka; perubahan di sini masuk lewat branch `feat/ae-backup-fs` dan Pull Request.

## Siapa mengerjakan apa

| Bagian | Dikerjakan oleh |
| --- | --- |
| Rilis awal aplikasi POS (25 November) | Filip |
| Backend API, antrean, open bill, endpoint AI, tes backend | Irwanto |
| Backup di bawah ini | Theon (AE) |

## Backup 6 Desember 2026: keamanan

- Semua endpoint selain health dan login sekarang butuh token (`Authorization: Bearer ...`). Tanpa token: 401.
- `GET /api/backup` dan `POST /api/backup/restore` hanya untuk owner.
- Restore menolak file kosong atau tidak lengkap **sebelum** menghapus data, dan menolak nama kolom yang tidak wajar.
- Harga, nama menu, dan total pesanan dihitung server. Nilai dari browser diabaikan. `order_type` hanya `dine_in` atau `takeaway`.
- Frontend: token dipasang sebelum request pertama, data server dimuat setelah login, dan 401 mengembalikan pengguna ke halaman login.
- Tes `backend/tests/` disesuaikan dan ditambah pemeriksaan keamanan.

## Backup 6 Desember 2026: antrean otomatis dan kirim ulang saat offline

- Papan antrean dimuat ulang tiap 5 detik, sehingga pesanan dari perangkat lain muncul sendiri.
- Bel berbunyi untuk setiap pesanan aktif baru (hanya saat halaman Antrean terbuka).
- Aksi pesanan (buat, bayar, batal, selesai, antar, tagih, kembalikan, void) yang gagal terkirim disimpan di browser (`localStorage`, kunci `pos_outbox`) dan dikirim ulang otomatis, berurutan per pesanan.
- Penanda di atas halaman menampilkan jumlah perubahan yang belum terkirim dan alasan jika server menolak.
- Kontrak API bertambah empat field **opsional**: `client_id` dan `created_at` pada `POST /api/orders`; `client_tx_id` dan `paid_at` pada `POST /api/orders/{id}/pay`. Request lama tetap berlaku.
- Kiriman ulang dengan id yang sama tidak membuat pesanan atau transaksi kedua dan tidak mengurangi stok dua kali.
- Waktu dari browser hanya diterima jika paling lama 7 hari ke belakang; selain itu dipakai waktu server.
- Tes: `backend/tests/api_test.php` (suite "Offline resend") dan `frontend/test-outbox.ts`.

## Backup 6 Desember 2026: enam jalur penjualan

- `order_type` menerima `dine_in`, `takeaway`, `whatsapp`, `grabfood`, `shopeefood`, `gofood`. Tidak ada perubahan struktur database maupun kontrak AI.
- `payment_method` hanya `cash`, `qris`, atau `platform` (tampil sebagai "Aplikasi"). Nilai lain sekarang ditolak.
- GrabFood, ShopeeFood, dan GoFood wajib `platform`; jalur lain tidak boleh memakainya.
- Kasir: pilihan enam jalur, kembali ke Makan Sini setelah pesanan diproses. Antrean, nota, CSV, dan tabel rekap memakai nama jalur.
- Rekap Penjualan: omset dan jumlah order per jalur, serta total per metode bayar, mengikuti filter periode.
- Keputusan Theon: harga jalur aplikasi sama dengan harga menu.
- Tes: suite "Sales channels" di `backend/tests/api_test.php`.

## Backup 6 Desember 2026: angka dashboard, jam ramai, dan CSV

- Angka contoh dihapus dari dashboard (KPI, grafik tren, donut, menu terlaris), termasuk label tetap "14%" dan "100% Selesai". Periode tanpa penjualan tampil nol.
- Filter "24 Jam" diganti "Hari Ini" (sejak pukul 00.00 WIB). Semua kartu mengikuti tanggal WIB.
- Grafik "Jam Tersibuk" ditambahkan. `dashboardMetrics.ts` dan `PeakHoursChart.tsx` disalin tanpa perubahan dari usulan **Arga (DS)** di `data-science/integration/`.
- Aplikasi tidak lagi mulai dengan transaksi contoh di browser. Daftar kosong dari server menggantikan data lama.
- Dashboard dan Rekap memuat ulang data server saat dibuka.
- Pendapatan menu terlaris memakai harga saat terjual, bukan harga menu sekarang.
- CSV: kolom `Status` dan `Omset` (0 untuk yang dibatalkan), semua waktu dalam WIB, sel teks yang bisa dibaca Excel sebagai rumus diberi tanda `'`.
- Rekap: "7 Hari" berarti hari ini dan 6 hari sebelumnya (sama dengan server). Ekspor periode kosong tidak lagi mengunduh seluruh riwayat.
- Tes: `frontend/test-reports.ts`. Di `frontend/test-e2e.ts`, dua pemeriksaan halaman Rekap sekarang menyiapkan transaksi contohnya sendiri.
- Tidak ada perubahan backend, database, atau kontrak API.

## Backup 6 Desember 2026: tampilan Asisten AI

Dibuat mengikuti arahan UI dari Theon (`UI_ASISTEN_AI.md`).

- Dashboard (hanya owner): panel Asisten AI dengan ringkasan dan tanya jawab untuk hari ini, 7 hari, atau bulan ini. AI hanya dipanggil saat diminta.
- Kasir (owner dan kasir): saran menu di keranjang. Tidak memakai Gemini. Jika gagal, disembunyikan dan baru dicoba lagi setelah 60 detik.
- Perubahan akses API: `POST /api/ai/recommendations` sekarang juga boleh untuk role `kasir`. Insight dan chat tetap hanya owner.
- Frontend hanya memanggil backend PHP; tidak ada API key di frontend.
- Beda dari arahan UI: tidak ada tombol "Masuk ulang" untuk 401 karena aplikasi sudah otomatis keluar saat sesi berakhir.
- Tes: `frontend/test-ai.ts` dan satu pemeriksaan baru di `backend/tests/ai_test.php`.

## Backup 6 Desember 2026: peringatan database cadangan dan nama file CSV

- Jika database yang diatur (default MySQL) tidak tersambung, backend tetap memakai SQLite seperti sebelumnya, tetapi sekarang mencatatnya di log server dan aplikasi menampilkan peringatan.
- Perubahan kontrak API (tambahan saja): `GET /api/health` punya field `database_fallback` (true/false).
- `DB_CONNECTION=sqlite` dianggap pilihan sengaja, jadi tidak ada peringatan.
- Nama file ekspor Rekap sekarang `rekap-penjualan-<periode>-<tanggal WIB>.csv`.
- Tes: `backend/tests/db_fallback_test.php` dan dua pemeriksaan baru di `frontend/test-reports.ts`.

## Belum ditangani

- Nomor antrean pesanan offline dihitung di perangkat dan bisa berubah setelah terkirim jika perangkat lain juga membuat pesanan.
- Perubahan menu, stok, dan opname saat offline tidak masuk antrean kirim ulang.
- Yang dimuat ulang berkala hanya papan antrean. Dashboard dan Rekap memuat ulang saat dibuka; stok di perangkat lain perlu muat ulang halaman.
- `backend/database/seed.sql` mengisi database baru dengan transaksi contoh bertanggal hari ini. Dashboard menampilkannya sebagai penjualan.
- Kartu jam ramai di Rekap memakai zona waktu perangkat; dashboard selalu WIB.
- Server bawaan PHP (`php -S`, dipakai di laptop) melayani satu request sekaligus: selama AI menjawab, request lain menunggu.
- Membuka atau memuat ulang aplikasi tetap butuh server frontend (belum PWA).
- Request yang menggantung (sinyal sangat lemah) belum punya batas waktu.
- Pesanan lama berawalan `LOCAL-` dari versi sebelumnya tidak dikirim.
- Role selain owner masih bisa mengubah menu dan stok. Belum ada akun kasir.
- Jika harga di browser sudah usang, server memakai harga terbaru; struk di browser bisa berbeda sampai data dimuat ulang.
- `backend/test_wave2.php` dan `backend/test_wave3.php` (skrip lama) masih memanggil API tanpa token sehingga akan gagal.
- Harga dan omset jalur aplikasi belum memperhitungkan markup atau komisi platform.
- Pesanan aplikasi baru tercatat sebagai transaksi setelah dilewatkan ke Pembayaran dan ditekan Bayar.
- Data sintetis DS hanya berisi `dine_in` dan `takeaway`.

