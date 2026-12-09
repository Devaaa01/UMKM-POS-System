# Sales Analytics — A26-CS217

Kontribusi Data Science: Arga Bona Simarmata. Dataset penjualan sintetis untuk Ayam Cabe Ijo Semesta. Menggunakan data bersih dari Awalin Nisa'Ul Mufidah tanpa mengubah file mentah, referensi, hasil cleaning, notebook, atau catatan cleaning miliknya.

## Isi kontribusi

| Path | Kegunaan |
| --- | --- |
| `docs/business_questions.md` | Lima pertanyaan bisnis, temuan, definisi KPI |
| `notebooks/02_sales_analysis.ipynb` | EDA, grafik tren penjualan, Peak Hours, distribusi, validasi |
| `scripts/sales_analysis.py` | Validasi input dan agregasi yang dapat direproduksi |
| `analysis_outputs/` | CSV agregat historis (UTF-8 BOM); bukan tabel transaksi untuk impor |
| `scripts/menu_margin_analysis.py` | Peringkat menu, margin per kategori (HPP **asumsi**), pemakaian bahan harian |
| `reference/hpp_assumption.csv` | Asumsi HPP per kategori; ubah lalu jalankan ulang skrip di atas |
| `scripts/check_report_totals.py` | Cocokkan CSV ekspor aplikasi dengan database SQLite |
| `docs/rekomendasi_bisnis.md`, `docs/laporan_uji_data.md` | Rekomendasi satu halaman dan laporan uji bagian data |
| `scripts/import_demo.py` | Validasi dan impor opsional riwayat ke MySQL demo |
| `integration/` | Helper KPI, komponen React Peak Hours, petunjuk integrasi FS |
| `tests/` | Uji Python, pembanding query SQLite, dan parity TypeScript |
| `requirements-analytics.txt` | Dependensi analitik dan impor opsional |

File Awalin (`01_cleaning.ipynb`, `docs/daftar_pemeriksaan_data.md`, dan `data/processed/`) tetap berada pada lokasi semula. Paket kontribusi tidak menduplikasinya.

## Menjalankan analisis

Dari root repository yang telah memiliki data bersih Awalin:

```bash
python3 -m venv .venv-analytics
source .venv-analytics/bin/activate
python -m pip install -r data-science/requirements-analytics.txt
python data-science/scripts/sales_analysis.py
python data-science/scripts/menu_margin_analysis.py
python -m unittest discover -s data-science/tests -v
jupyter notebook data-science/notebooks/02_sales_analysis.ipynb
```

Untuk tes TypeScript, siapkan Node.js dan `tsc` pada PATH (misalnya gunakan `export PATH="$PWD/frontend/node_modules/.bin:$PATH"` setelah FS menginstal dependensi frontend). Jika tidak ada, tes TypeScript ditandai skip, bukan lulus. Lingkungan pengujian paket: Python 3, pandas 2.2.3, matplotlib 3.10.8, Node 22.16.0. Notebook dieksekusi enam sel kode pada salinan lokal. Untuk filter khusus tanpa menimpa CSV snapshot:

```bash
python data-science/scripts/sales_analysis.py --start 2026-11-01 --end 2026-11-30 --output /tmp/sales-november
```

Hindari memasukkan `.venv-analytics/`, `__pycache__/`, atau `.ipynb_checkpoints/` ke commit. Stage hanya file kontribusi yang tercantum di paket. Jangan stage perubahan cleaning yang tidak berkaitan.

## Hasil snapshot

1 Juni–30 November 2026, WIB: Rp215.892.000 omzet, 5.476 transaksi sah, 18.822 seluruh unit menu, 9.359 porsi utama, Rp39.425 rata-rata belanja. 53 transaksi void dikecualikan dari metrik. Agustus tertinggi Rp39.021.000; jam 18.00–18.59 tersibuk (1.044 transaksi), disusul 17.00–17.59 (1.006). Hasil sintetis hanya untuk pengujian dan demonstrasi.

## Impor demo — koordinasi Irwanto

**Jangan impor ke database bisnis nyata.** Siapkan database terpisah, nama berakhiran `_demo`, dengan schema MySQL InnoDB dan master data yang kompatibel, tetapi tiga tabel riwayat (`orders`, `order_items`, `transactions`) kosong. `seed.sql` lengkap berisi histori contoh; minta FS menyiapkan database master-only atau schema baru, jangan menghapus riwayat database aktif. Jangan menjalankan aplikasi/penulis lain pada database demo selama impor. Jangan menjalankan kembali transaksi melalui endpoint checkout karena dapat mengurangi stok aktif. Tidak ada histori restock, sehingga stok awal tidak direkonstruksi. Nonaktifkan void atas histori impor pada demo atau koordinasikan dengan FS: endpoint void yang ada dapat mengembalikan stok historis yang tidak pernah dipotong oleh impor.

Validasi lokal saja, tanpa koneksi:

```bash
python data-science/scripts/import_demo.py
```

Jika Irwanto sudah menyiapkan database demo dan izin akses yang sesuai, gunakan variabel lingkungan berikut (isi sendiri secara lokal; jangan commit kredensial): `DS_DEMO_DB_NAME`, `DS_DEMO_DB_USER`, `DS_DEMO_DB_PASSWORD`, opsional `DS_DEMO_DB_HOST` dan `DS_DEMO_DB_PORT`. Jalankan:

```bash
python data-science/scripts/import_demo.py --apply
```

Skrip menolak database yang tidak berakhiran `_demo`, tabel histori tidak kosong, engine tidak sesuai, master katalog berbeda, dan trigger pada tabel histori. Mengimpor tiga tabel dalam satu transaksi, memeriksa jumlah baris, tiga KPI inti, dan stok, lalu commit; kegagalan memicu rollback. Penamaan database hanya guard tambahan; tetap harus dipastikan oleh FS bahwa koneksi benar-benar menuju database demo terisolasi. Session MySQL impor menggunakan `+07:00`; FS perlu memastikan session pembacaan aplikasi juga WIB karena `TIMESTAMP` dikonversi oleh MySQL. Pengujian MySQL asli dan izin database belum dilakukan; dry run lokal lulus. Jangan menganggap skrip ini sudah terverifikasi pada server.

## Integrasi dan status

Lihat `integration/README.md`. Helper TypeScript diuji terhadap data bersih dengan enam periode, termasuk kosong dan batas WIB. Helper KPI dan komponen Peak Hours sudah dipakai di dashboard (`frontend/src/pages/dashboard/`, PR #4). Validasi Python/SQLite meniru logika `TransactionController::getSummary`, bukan uji API PHP/MySQL/E2E aktual. Dashboard dan UAT tetap memerlukan FS. Forecasting belum dikerjakan karena status wajib belum dikonfirmasi. Margin, pencocokan total, dan rekomendasi akhir dikerjakan lewat backup AE (lihat `docs/BACKUP_LOG.md`).

Margin per kategori tidak ditampilkan di dashboard karena HPP masih asumsi dan belum dikonfirmasi pemilik. Hasilnya ada di `analysis_outputs/category_margin_assumed.csv`.