# Dataset Penjualan — Ayam Cabe Ijo Semesta

Dataset penjualan sintetis untuk proyek UMKM POS System (Asah 2026, A26-CS217). Dataset digunakan untuk data cleaning, preprocessing, analisis penjualan, dan pengujian dashboard.

## Sumber dan cakupan

- Periode: 1 Juni–30 November 2026 (WIB / Asia/Jakarta).
- Simulasi 183 hari kalender, termasuk 180 hari berjualan dan tiga hari tutup (13 Juli, 14 September, dan 9 November).
- Target simulasi sekitar 50 porsi menu utama per hari. Pola permintaan, jam operasional (10.00–20.59), popularitas menu, dan distribusi pembayaran merupakan asumsi, bukan hasil observasi UMKM.
- Jam ramai diatur ke 17.00–19.59 mengikuti asumsi use case. Penyesuaian dilakukan dengan `data-science/scripts/retime_peak_hours.py` (seed tetap, bobot per jam ada di skrip): hanya jam yang berubah, sedangkan tanggal, ID, jumlah baris, nominal, durasi selesai/void, format tanggal, dan cacat data yang disengaja tetap.
- Struktur data mengikuti `backend/database/schema.sql`; katalog, harga, kategori, bahan baku, dan resep mengacu pada `backend/database/seed.sql`.
- Data transaksi bersifat sintetis, belum dibersihkan, dan tidak memuat identitas pelanggan. Stok pada data referensi merupakan stok awal contoh dari seed, bukan riwayat stok.

## Struktur direktori

```text
data/
├── raw/
│   ├── orders_raw.csv
│   ├── order_items_raw.csv
│   └── transactions_raw.csv
├── reference/
│   ├── categories.csv
│   ├── ingredients.csv
│   ├── product_recipes.csv
│   └── products.csv
├── data_dictionary.csv
└── README.md
```

## Dataset

| File | Baris | Deskripsi |
| --- | ---: | --- |
| `orders_raw.csv` | 5.598 | Pesanan, status, dan waktu pemesanan |
| `order_items_raw.csv` | 16.763 | Detail menu, harga satuan, dan kuantitas |
| `transactions_raw.csv` | 5.587 | Pembayaran, nominal, dan pembatalan |
| `categories.csv` | 6 | Lima kategori menu dan kategori filter `semua` |
| `ingredients.csv` | 14 | Referensi bahan baku |
| `product_recipes.csv` | 41 | Komposisi bahan baku per produk (BOM) |
| `products.csv` | 24 | Katalog menu dan harga |

Jumlah baris data mentah mencakup duplikat. Definisi kolom, tipe data tujuan, dan aturan validasi tersedia dalam [data_dictionary.csv](data_dictionary.csv).

## Skema dan aturan bisnis

- `orders.id` berelasi satu-ke-banyak dengan `order_items.order_id`.
- `products.id` menjadi referensi logis `order_items.product_id`.
- `orders` dan `transactions` berelasi satu-ke-satu melalui tanggal `created_at` dan `order_number`, sesuai logika backend. Nomor pesanan unik per tanggal setelah cleaning. Sufiks ID sintetis `Q-SYN-YYYYMMDD-NNN` dan `TX-SYN-YYYYMMDD-NNN` mengacu pada pesanan yang sama.
- Total pesanan dan transaksi harus sama dengan jumlah `product_price * quantity` dari detail terkait.
- Pembayaran tunai (`cash`): kembalian = uang diterima dikurangi total. Pembayaran QRIS (`qris`): uang diterima = total dan kembalian = 0.
- Jenis pesanan: `dine_in` atau `takeaway`. Transaksi historis memiliki status `completed` atau `cancelled`.
- Omzet, jumlah transaksi sah, dan rata-rata belanja mengecualikan transaksi dengan `is_voided = 1`. Transaksi void tetap disimpan bersama detailnya.
- Target 50 porsi mengacu pada produk ID 1–12 (ayam, nila, lele). KPI `portions_sold` pada backend menghitung semua unit menu, termasuk minuman dan tambahan. Kedua metrik tidak identik.

## Kualitas data

Data mentah memuat kesalahan pencatatan yang disengaja, antara lain duplikat, nilai kosong, format tanggal dan nominal yang tidak konsisten, salah ketik, kategori tidak seragam, kuantitas tidak valid, serta kesalahan harga, referensi, dan perhitungan. Data referensi tidak dikotorkan.

Nilai kosong pada catatan pelanggan/menu, `completed_at` untuk pembatalan sebelum selesai, serta `void_reason` dan `voided_at` pada transaksi sah dapat merupakan kondisi yang valid. Pesanan besar dan transaksi void tidak otomatis merupakan outlier yang harus dihapus.

## Penggunaan

1. Baca CSV dengan encoding UTF-8 BOM (`utf-8-sig`), delimiter koma, dan header. Baca data mentah sebagai teks sebelum normalisasi tipe data.
2. Gunakan data referensi dan kamus data untuk cleaning, preprocessing, dan validasi relasi serta nominal. Pertahankan file pada `raw/` (relatif terhadap folder ini) tanpa perubahan.
3. Simpan hasil preprocessing secara terpisah dalam `processed/` (relatif terhadap folder ini) jika diperlukan.
4. Setelah validasi, impor data bersih ke database pengujian dengan master data yang kompatibel, diikuti `orders`, `order_items`, lalu `transactions`. Pertahankan timestamp historis dan zona waktu yang konsisten; periksa konflik nomor pesanan dengan seed demo.

Jangan memasukkan data mentah langsung ke database production atau menjalankan ulang riwayat transaksi melalui endpoint POS karena dapat memengaruhi stok aktif. Data sintetis tidak dapat digunakan sebagai bukti performa penjualan riil atau akurasi forecasting pada bisnis nyata. HPP dan riwayat restock tidak tersedia.
