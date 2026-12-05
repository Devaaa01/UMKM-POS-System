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

## Belum ditangani

- Login darurat (offline) memakai token lokal. Begitu server bisa dihubungi lagi, request pertama ditolak dan pengguna diminta login ulang; transaksi yang memicu penolakan itu tidak tersimpan di server. Direncanakan bersama kirim ulang transaksi offline.
- Role selain owner masih bisa mengubah menu dan stok. Belum ada akun kasir.
- Jika harga di browser sudah usang, server memakai harga terbaru; struk di browser bisa berbeda sampai data dimuat ulang.
- `backend/test_wave2.php` dan `backend/test_wave3.php` (skrip lama) masih memanggil API tanpa token sehingga akan gagal.
- Build frontend dan uji di browser belum dijalankan.
