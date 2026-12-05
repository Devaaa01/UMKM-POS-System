# Catatan backup pekerjaan Data Science

Backup dilakukan karena tenggat proyek. Hasil kerja pemilik tetap di branch mereka; perubahan di sini masuk lewat branch `feat/ae-backup-ds` dan Pull Request.

## Siapa mengerjakan apa

| Bagian | Dikerjakan oleh |
| --- | --- |
| Data mentah awal, cleaning, daftar pemeriksaan data | Awalin (`01_cleaning.ipynb`, `data/processed/`) |
| Pertanyaan bisnis, analisis penjualan, Peak Hours, usulan integrasi | Arga (`02_sales_analysis.ipynb`, `data-science/`) |
| Backup di bawah ini | Theon (AE) |

## Backup 6 Desember 2026: jam ramai 17.00–19.00

- Skrip baru `data-science/scripts/retime_peak_hours.py` menggeser jam pada `data/raw/` mengikuti asumsi use case. Ini asumsi simulasi, bukan hasil observasi.
- `data/processed/` dan `data-science/analysis_outputs/` dibuat ulang. Angka omzet, transaksi, unit, dan menu tidak berubah; yang berubah hanya jam.
- `01_cleaning.ipynb`: folder data juga dicari di `../../data`, sehingga bisa dijalankan dari folder notebook.
- Output kedua notebook dikosongkan karena memuat jam lama; jalankan ulang untuk mengisinya.
- Teks temuan jam ramai di README dan dokumen diperbarui.

## Cara mengulang

Dari root repository:

```bash
python data-science/scripts/retime_peak_hours.py
jupyter nbconvert --to notebook --execute --inplace data-science/notebooks/01_cleaning.ipynb
python data-science/scripts/sales_analysis.py
jupyter nbconvert --to notebook --execute --inplace data-science/notebooks/02_sales_analysis.ipynb
```

Jangan stage `processed_clean.zip` yang dibuat notebook cleaning.
