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

## Belum ditangani

- Nomor antrean pesanan offline dihitung di perangkat dan bisa berubah setelah terkirim jika perangkat lain juga membuat pesanan.
- Perubahan menu, stok, dan opname saat offline tidak masuk antrean kirim ulang.
- Yang dimuat ulang otomatis hanya papan antrean. Stok dan rekap di perangkat lain perlu muat ulang halaman.
- Membuka atau memuat ulang aplikasi tetap butuh server frontend (belum PWA).
- Request yang menggantung (sinyal sangat lemah) belum punya batas waktu.
- Pesanan lama berawalan `LOCAL-` dari versi sebelumnya tidak dikirim.
- Role selain owner masih bisa mengubah menu dan stok. Belum ada akun kasir.
- Jika harga di browser sudah usang, server memakai harga terbaru; struk di browser bisa berbeda sampai data dimuat ulang.
- `backend/test_wave2.php` dan `backend/test_wave3.php` (skrip lama) masih memanggil API tanpa token sehingga akan gagal.
- Harga dan omset jalur aplikasi belum memperhitungkan markup atau komisi platform.
- Pesanan aplikasi baru tercatat sebagai transaksi setelah dilewatkan ke Pembayaran dan ditekan Bayar.
- Data sintetis DS hanya berisi `dine_in` dan `takeaway`.

