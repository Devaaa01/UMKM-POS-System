# Pertanyaan Bisnis dan Hasil Analisis Penjualan

**Proyek:** A26-CS217 — Ayam Cabe Ijo Semesta  
**Sumber:** `data/processed/*_clean.csv` hasil cleaning Awalin, 1 Juni–30 November 2026 (WIB). Seluruh transaksi historis ini sintetis, bukan data penjualan riil.

| Pertanyaan bisnis | Metrik / pendekatan | Temuan simulasi | Penggunaan di dashboard |
| --- | --- | --- | --- |
| Bagaimana perkembangan penjualan dari waktu ke waktu? | Omzet dan jumlah transaksi sah per hari/bulan | Agustus tertinggi: Rp39.021.000 dari 994 transaksi | Tren penjualan dengan filter tanggal |
| Kapan permintaan paling ramai? | Jumlah transaksi sah dikelompokkan berdasarkan jam WIB | 18.00–18.59: 1.044 transaksi; 17.00–17.59: 1.006; 17.00–19.59 memuat 2.610 (47,7%) | Peak Hours; dasar simulasi persiapan dapur |
| Berapa volume penjualan dan rata-rata belanja? | Jumlah seluruh unit menu, porsi utama, omzet/jumlah transaksi | 18.822 unit; 9.359 porsi utama; Rp39.425 per transaksi | Empat KPI; porsi utama sebagai metrik tambahan |
| Menu apa yang paling banyak dipesan? | Kuantitas dari detail transaksi sah, tidak menghitung transaksi void | Es Teh Manis dan Ayam Paket Lengkap menempati dua posisi tertinggi | Referensi untuk Awalin; pemeringkatan final menjadi bagian tugasnya |
| Bagaimana distribusi metode pembayaran dan jenis layanan? | Frekuensi dan omzet berdasarkan `payment_method` dan `order_type` | Tunai 3.613; QRIS 1.863 transaksi | Distribusi pembayaran dan layanan |

## Definisi metrik

- Omzet = jumlah `transactions.total` dengan `is_voided = 0`; jangan menjumlahkan omzet dari hasil join detail tanpa agregasi per transaksi.
- Jumlah transaksi = jumlah ID transaksi sah, bukan jumlah baris item atau hanya pesanan dapur selesai.
- `portions_sold` = jumlah semua `order_items.quantity` pada transaksi sah, sama dengan `TransactionController::getSummary`. Termasuk minuman dan tambahan; tampilkan label yang tidak menyesatkan, misalnya Unit Menu Terjual.
- Porsi utama = jumlah kuantitas menu kategori `ayam`, `nila`, `lele` berdasarkan katalog. Bukan jumlah komponen BOM.
- Rata-rata belanja = omzet/jumlah transaksi sah, dibulatkan ke rupiah terdekat; 0 jika tidak ada transaksi.
- Peak Hours = jam dengan jumlah transaksi sah terbesar dalam rentang tanggal inklusif, bukan jam dengan omzet terbesar. Jika seri, tampilkan semua jam yang sama tinggi. Grafik memiliki 24 jam (nol jika tidak ada transaksi). Jam sepi operasional hanya dinilai dalam jam simulasi 10–20.
- Hari tanpa transaksi bukan bukti hari tutup untuk data riil. Pada simulasi ini 183 hari kalender, 180 hari dengan penjualan sah.

## Batasan dan implikasi

Pola permintaan dihasilkan dari asumsi generator. Jam transaksi disesuaikan pada Desember 2026 mengikuti asumsi use case (ramai pukul 17.00–19.00); lihat `data/README.md`. Gunakan angka untuk menguji fitur, bukan mengklaim rekomendasi bisnis riil. HPP tidak tersedia; kontribusi omzet berbeda dari margin. Awalin tetap menangani analisis margin, ekspor dan rekomendasi akhir. Tidak ada perubahan dataset bersih. Forecasting belum dibuat karena status wajibnya belum dikonfirmasi dalam jadwal tim.
