# Daftar pemeriksaan data penjualan

Tim A26-CS217, Ayam Cabe Ijo Semesta. Disusun Awalin, 4 Desember 2026. Untuk dikirim ke Arga (target Jumat 4 di `04_DS_Awalin.md`).

Dasar aturan: `data/data_dictionary.csv` dan `data/README.md`. Data sintetis, jadi semua temuan hanya untuk pengujian pipeline dan dashboard, bukan bukti performa bisnis nyata.

Angka di kolom "Temuan di data mentah" hasil profiling data mentah per 4 Desember (setelah duplikat dibuang kecuali disebut lain). Kolom terakhir diisi setelah notebook `01_cleaning.ipynb` dijalankan.

## A. Sebelum mulai

* [X] File di `raw/` tidak diubah, hasil hanya ditulis ke `processed/`
* [X] CSV dibaca sebagai teks, encoding `utf-8-sig`
* [X] Jumlah baris mentah sama dengan README: orders 5.598, order_items 16.763, transactions 5.587
* [X] Data dan hasilnya diberi label sintetis
* [X] `customer_note` tidak dikirim ke AI

## B. Per tabel

|No|Pemeriksaan|Aturan (kamus data)|Temuan di data mentah|Penanganan|Lolos?|
|-|-|-|-|-|-|
|1|Duplikat persis|`id` unik|orders 69, order_items 193, transactions 58. Semua isinya identik, tidak ada id sama dengan isi beda|Dibuang, baris pertama dipertahankan|[X]|
|2|Kosong tersamar|Kolom wajib tidak boleh kosong|Kosong ditulis `''`, `-`, `NULL`, `N/A`|Disamakan sebagai kosong, lalu diisi dari sumber lain|[X]|
|3|`order_type`|`dine_in` atau `takeaway`|Varian: `Makan di tempat`, `Bungkus`, `Take Away`, `DINE_IN`, dan kosong|Dipetakan; kosong diisi dari tabel pasangan|[X]|
|4|`payment_method`|`cash` atau `qris`|Varian: `Tunai`, `Cash`, `CASH`, `Qris`, dan kosong|Sama seperti di atas|[X]|
|5|`status` dan `is_voided`|`cancelled` jika void|Varian `Selesai`, `Completed`; `is_voided` ada nilai `Tidak`|Dipetakan; konsistensi status dan void dicek|[X]|
|6|Format tanggal|`YYYY-MM-DD HH:MM:SS`|4 format campur, 35 kosong tersamar di `created_at` orders|Hari/bulan/tahun (dibuktikan dari id); kosong diisi dari pasangan|[X]|
|7|Format nominal|Bilangan bulat rupiah|`Rp47.000`, `29.000`, nilai ber-spasi|Awalan Rp dan titik ribuan dibuang|[X]|
|8|Nama produk|Sama dengan katalog|Salah ketik (`Tmpe`, `Aam Paket Lengkap`), huruf/spasi tidak seragam, kosong|Dicocokkan ke katalog (voting id, nama, harga)|[X]|
|9|`product_id`|1 sampai 24|Kosong atau tidak cocok dengan nama dan harga|Voting; id diganti jika dua petunjuk lain sepakat|[X]|
|10|`product_price`|Sama dengan harga katalog|Harga ngawur, kosong, format Rp|Diambil dari katalog|[X]|
|11|`quantity`|Bilangan positif|`-1`, `-2`, `0`, `101`, `102`, `1 porsi`, kosong, `-`, `N/A`|Dihitung balik dari total pesanan; tidak ada yang dibuang|[X]|
|12|`total` orders dan transactions|Sama dengan jumlah harga x kuantitas|Ada yang kosong dan nominal salah di kedua tabel|Dihitung ulang dari detail|[X]|
|13|Uang diterima dan kembalian|Tunai: diterima - total. QRIS: diterima = total, kembalian 0|Kosong, bentrok antara diterima dan kembalian|Aturan di notebook langkah 8|[X]|
|14|Void|`void_reason` dan `voided_at` wajib jika void|53 transaksi void|Dipertahankan, dikecualikan dari omzet|[X]|
|15|`completed_at`|Wajib jika completed, kosong jika cancelled, tidak sebelum `created_at`|Format campur|Diseragamkan; urutan waktu dicek|[X]|

## C. Lintas tabel

* [X] Setiap order punya tepat satu transaksi (Q-SYN-... berpasangan dengan TX-SYN-...)
* [X] Setiap baris `order_items` punya order induk, dan setiap order punya detail
* [X] `order_number`, `order_type`, `payment_method`, `created_at`, `customer_note` sama antara orders dan transactions
* [X] Total orders sama dengan total transactions dan sama dengan jumlah detail
* [X] `order_number` unik per tanggal dan sama dengan sufiks id
* [X] Tanggal `created_at` sama dengan tanggal di id

## D. Cek masuk akal (bukan aturan kamus data)

* [X] 180 hari ada transaksi, tutup 13 Juli, 14 September, 9 November
* [X] Jam transaksi 10.00 sampai 20.59
* [X] Rata-rata porsi menu utama (produk 1 sampai 12) per hari mendekati 50
* [X] Pesanan besar dan transaksi void tidak dibuang otomatis, dicek lewat detailnya
* [X] Jumlah baris diperbaiki dan dibuang tercatat (`cleaning_summary.csv`, `cleaning_log.csv`)

