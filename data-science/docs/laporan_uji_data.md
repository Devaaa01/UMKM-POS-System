# Laporan uji fungsional — bagian data

Tanggal: 6 Desember 2026. Disusun Theon (AE) sebagai backup; uji ekspor awal oleh Awalin (5 Desember, `uji_ekspor_csv.md`).

"Sandbox" = lingkungan uji Linux terpisah dengan data buatan, bukan laptop tim dan bukan server. "Laptop" = laptop Theon (Windows, Python 3.13). Hasil Sandbox dan Laptop di laporan ini belum diverifikasi reviewer.

## Data dan analisis

| ID | Skenario | Diharapkan | Hasil | Status | Lingkungan |
| --- | --- | --- | --- | --- | --- |
| DATA-01 | Data bersih diperiksa otomatis (tipe, id unik, relasi, total, kembalian, void) | Tidak ada pelanggaran | Lolos (`sales_analysis.prepare`) | Lulus | Sandbox |
| DATA-02 | Sel kode `01_cleaning.ipynb` dijalankan berurutan | Tanpa error, hasil sama | 20 sel jalan; isi 7 CSV sama (beda akhir baris saja) | Lulus | Sandbox, tanpa Jupyter |
| DATA-03 | Sel kode `02_sales_analysis.ipynb` dijalankan berurutan | Tanpa error | 6 sel jalan | Lulus | Sandbox, tanpa Jupyter |
| DATA-04 | Kedua notebook dijalankan Jupyter (`nbconvert --execute`), output tersimpan | Tanpa error, `data/` tidak berubah | Sesuai | Lulus | Laptop |
| DATA-05 | Total harian, bulanan, per jam, per menu = KPI | Sama | Rp215.892.000 | Lulus | Sandbox |
| DATA-06 | Jam tersibuk sesuai use case (17.00–19.00); jam data sintetis memang digeser di backup fase 1 | 17–19 teratas | 18.00 (1.044), 17.00 (1.006), 19.00 (560), di atas 12.00 (520) | Lulus | Sandbox |
| DATA-07 | Peringkat menu terlaris | 24 menu, unit total 18.822 | Sesuai | Lulus | Sandbox |
| DATA-08 | Margin per kategori | Perhitungan benar, asumsi berlabel | Sesuai; HPP asumsi, belum dikonfirmasi pemilik | Lulus (hitungan) | Sandbox |
| DATA-09 | Unit test data | Semua lolos | 16/16 | Lulus | Sandbox |
| DATA-10 | Unit test data di laptop | Semua lolos | 15 lolos, 1 dilewati (uji TypeScript butuh `tsc`) | Lulus | Laptop |

## Total laporan = total database

Langkah: ekspor CSV per periode dari Rekap Penjualan, lalu `check_report_totals.py`. Di sandbox didahului tiga penjualan dan satu pembatalan lewat browser; di laptop memakai database pengembangan apa adanya.

| ID | Periode | Diharapkan | Hasil | Status | Lingkungan |
| --- | --- | --- | --- | --- | --- |
| REP-01 | Hari Ini | Omset, transaksi, unit, batal sama | Rp834.000, 24, 78, 1: sama | Lulus | Sandbox, SQLite |
| REP-02 | 7 Hari | Sama | Sama | Lulus | Sandbox, SQLite |
| REP-03 | Bulan Ini | Sama | Sama | Lulus | Sandbox, SQLite |
| REP-04 | Hari Ini (6 Des) | Sama | Rp213.000, 9, 12, 16: sama | Lulus | Laptop, SQLite |
| REP-05 | 7 Hari (30 Nov–6 Des) | Sama | Rp273.000, 11, 14, 16: sama | Lulus | Laptop, SQLite |
| REP-06 | Bulan Ini (1–6 Des) | Sama | Rp273.000, 11, 14, 16: sama | Lulus | Laptop, SQLite |
| REP-07 | Database MySQL | Sama | | Belum diuji | Skrip baru mendukung SQLite saja |

Urutan angka: omset, transaksi sah, unit, batal. Data uji sandbox hanya berisi transaksi hari itu, jadi ketiga periodenya sama. Di laptop, 7 Hari dan Bulan Ini sama karena tidak ada transaksi pada 30 November.

## Uji ulang temuan ekspor CSV (Awalin, 5 Desember)

| No | Temuan | Keadaan sekarang | Bukti | Sisa severity |
| --- | --- | --- | --- | --- |
| 1 | Transaksi batal tidak ditandai | Diperbaiki di PR #4 (kolom `Status`, `Omset`) | `test-reports.ts`, uji laptop fase 5 | - |
| 2 | Periode kosong mengekspor semua | Diperbaiki di PR #4 (pesan, tanpa file) | Uji browser sandbox fase 5 | - |
| 3 | Waktu tertulis UTC | Diperbaiki di PR #4 (WIB) | `test-reports.ts` | - |
| 4 | Nama file tidak memuat periode | Diperbaiki di PR #4 (nama memuat periode dan tanggal) | Kode `csvExporter.ts` (`reportFileName`) | - |
| 5 | "7 Hari" memuat 8 tanggal | Diperbaiki di PR #4 (hari kalender) | Kode `ReportsPage.tsx` | - |
| 6 | SQLite baru gagal membaca `seed.sql` | Diperbaiki di PR #4 | Database SQLite baru berhasil dibuat di uji sandbox | - |
| 7 | Klik dua kali di Excel tidak memisah kolom | Tergantung pengaturan Excel | Terpisah di laptop Theon; gagal di laptop Awalin (region Indonesia). Jalan lain: Data > From Text/CSV | Minor jika demo memakai impor |

## Belum diuji

Impor data demo ke MySQL (`import_demo.py` baru dry run), dan data penjualan asli (belum ada).