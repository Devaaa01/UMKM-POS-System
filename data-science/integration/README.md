
**Status 9 Desember 2026:** `dashboardMetrics.ts` dan `PeakHoursChart.tsx` sudah dipakai di `frontend/src/pages/dashboard/` (PR #4). Catatan di bawah adalah handoff awal sebelum integrasi.

# Handoff dashboard — untuk Filip dan Irwanto

Usulan integrasi, **belum mengubah `frontend/` atau `backend/`**. Basis: ZIP branch `feat/ds-data-cleaning`. Kode sumber cabang FS lain belum tersedia, jadi lakukan review terhadap main terbaru sebelum integrasi.

## Temuan dari kode saat ini

- `KpiCards.tsx`: fallback angka contoh dan indikator pertumbuhan 14% tetap; label status 100% juga tidak dihitung. Hilangkan angka contoh dan label yang tidak didukung data.
- `SalesOverviewChart.tsx`: total omzet sudah dinamis ketika ada transaksi, tetapi `data.bars` selalu berasal dari `timeframeChartData`. Buat grafik tren aktual dengan agregasi interval jam/hari/bulan yang sesuai filter.
- `PosContext.tsx`: transaksi dari server hanya menggantikan cache ketika array tidak kosong. Jika respons server sukses dan kosong, gunakan array kosong, bukan data lama. Saat offline, beri label cache; perhatikan login dan refresh dengan FS.
- `api.ts`: backend mengirim `is_voided` sebagai integer pada controller yang tersedia; adapter harus menangani angka maupun string dengan eksplisit (jangan memakai `Boolean('0')`). `items.product.category` dikosongkan oleh adapter; klasifikasi menu utama perlu join katalog produk jika diperlukan.
- Backend menghubungkan transaksi dan detail dengan tanggal + order_number. Fallback nomor saja pada `getTransactions` bisa salah jika nomor berulang lintas hari. Data bersih lolos join tanggal + nomor; jangan mengandalkan fallback untuk data demo.

## Penggunaan komponen usulan

1. Setelah disepakati, salin `dashboardMetrics.ts` dan `PeakHoursChart.tsx` ke `frontend/src/pages/dashboard/`. Tambahkan import pada `DashboardPage.tsx`:

```tsx
import { dashboardMetrics, timeframeRange } from './dashboardMetrics';
import { PeakHoursChart } from './PeakHoursChart';
```

2. Ambil `transactions` dari `usePos()` di samping `setActiveTab`. Dalam render gunakan rentang yang sama pada KPI dan Peak Hours:

```tsx
const range = timeframeRange(timeframe);
const metrics = dashboardMetrics(transactions, range);
// Letakkan setelah bagian grafik dan KPI, sebelum bagian menu terlaris.
<PeakHoursChart transactions={transactions} range={range} />
```

3. Gunakan `metrics.totalOmset`, `metrics.orderCount`, `metrics.portionsSold`, `metrics.avgOrder` untuk KPI. `invalidRows > 0` harus memunculkan peringatan kualitas. Untuk periode kosong semua KPI nol, grafik kosong. Jangan menampilkan data historis sebagai data hari ini. Helper menerima tanggal WIB inklusif; `24h` mengikuti perilaku lama (hari ini) sehingga sebaiknya label UI menjadi Hari Ini. Untuk tanggal khusus, kirim `{start:'2026-06-01', end:'2026-11-30'}`. `12m` memakai tanggal yang sama setahun sebelumnya dengan penyesuaian akhir bulan.
4. Grafik Peak Hours menggunakan daftar transaksi dari server yang tersedia di context. Refresh data setelah transaksi atau perubahan tanggal mengikuti kebijakan sync FS. Ini belum polling real-time. Komponen hanya menampilkan jam berdasarkan jumlah transaksi, dengan tabel aksesibel.
5. Jalankan build frontend pada branch FS aktual, uji desktop/mobile, dan uji rentang kosong, transaksi void, dan batas tengah malam WIB. Jika UI mendukung periode historis, tampilkan label data sintetis pada database demo. Jangan kirim `customer_note` ke AI.

## Angka kontrol

Filter 2026-06-01 s.d. 2026-11-30: Rp215.892.000; 5.476 transaksi; 18.822 unit; rata-rata Rp39.425; 1.044 transaksi pukul 18. Filter 2026-12-04: semua nol untuk dataset ini. Angka periode lain tersedia di `../analysis_outputs/`. Uji Python/SQLite dan helper TypeScript telah dijalankan; komponen React dan web aktual masih menunggu review dan build FS.
