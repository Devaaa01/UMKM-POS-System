# Uji Ekspor CSV

Penguji: Awalin Nisa'Ul Mufidah
Tanggal uji: 5 Des 2026
Kode: branch feat/raw-sales-dataset, commit (isi dari git log -1 --oneline)
Sumber data: data demo bawaan aplikasi (sintetis), disimpan di browser

## Hasil per periode

Data diekspor dan dibuka di Microsoft Excel oleh penguji (region Indonesia). Pemeriksaan encoding dilakukan dengan bantuan AI pada file hasil ekspor penguji.

| Pemeriksaan | Harian | Mingguan | Bulanan |
| --- | --- | --- | --- |
| File berhasil terunduh | LULUS | LULUS | LULUS |
| Encoding UTF-8 BOM | LULUS | LULUS | LULUS |
| Jumlah baris data | 35 | 200 | 133 |
| SUM kolom Total (lewat impor) | 827000 | 4644000 | 3166000 |
| SUM sesuai dengan jumlah di aplikasi | LULUS | LULUS | LULUS |
| Rentang tanggal | 5 Des | 28 Nov - 5 Des | 1 - 5 Des |
| Klik dua kali di Excel, kolom terpisah rapi | GAGAL | GAGAL | GAGAL |
| Impor Data > From Text/CSV, kolom terpisah rapi | LULUS | LULUS | LULUS |

## Bug

Bug 1 sudah diulang manual oleh penguji (layar Rp 807.000, SUM CSV 827000). Bug 2 dan 6 ditemukan lewat uji otomatis dengan bantuan AI dan belum diulang manual.

| No | Langkah mengulang | Seharusnya | Yang terjadi | Usulan label |
| --- | --- | --- | --- | --- |
| 1 | Batalkan 1 transaksi di Hari Ini, lalu ekspor | Transaksi batal ditandai atau tidak ikut | Layar 807000, SUM CSV 827000; tidak ada kolom status | Major |
| 2 | Pilih periode tanpa transaksi, lalu ekspor | File kosong atau ada pesan | Layar Rp 0, CSV berisi 690 baris (semua transaksi) | Major |
| 3 | Klik dua kali file CSV, lihat kolom Waktu | Jam WIB yang mudah dibaca | Tertulis UTC (2026-12-05T03:15:00.000Z untuk 10:15 WIB). Lewat impor, Excel menampilkan 10.15 | Major |
| 4 | Ekspor tiap periode | Nama file memuat periode dan tanggal | Nama selalu rekap-penjualan-ayam-cabe-ijo.csv | Minor |
| 5 | Pilih 7 Hari pada pagi hari, lalu ekspor | 7 tanggal | 8 tanggal (28 Nov - 5 Des) | Minor |
| 6 | Jalankan backend tanpa MySQL dengan database SQLite baru, buka /api/health | Database terisi, status ok | Permintaan pertama error SQL (near "10"); seed.sql memakai sintaks MySQL | Major (untuk FS) |
| 7 | Klik dua kali file CSV di Excel (region Indonesia) | Kolom terpisah | Data menumpuk di kolom A, sebagian terpotong ke kolom lain pada tanda titik koma. Jalan sementara: Data > From Text/CSV | Major |
