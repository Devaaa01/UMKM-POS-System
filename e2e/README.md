# Tes E2E (Playwright)

Disiapkan Theon (AE) sebagai cadangan untuk pengujian tim FS. Pemilik bagian ini tetap tim FS.

Tiga alur diuji di browser Chromium:

1. Login, pesanan dari kasir ke antrean dapur, lalu dibayar.
2. Rekap penjualan diekspor ke CSV.
3. Owner meminta ringkasan penjualan dari asisten AI.

## Menjalankan secara lokal

Butuh PHP 8 (dengan `pdo_sqlite`), Node.js, dan dependensi frontend sudah terpasang. Dari root repository:

```powershell
npm install --prefix frontend
cd e2e
npm install
npx playwright install chromium
npm test
npm run report
```

Tes menyalakan server sendiri di port 8010, 8097, dan 5180, memakai database SQLite sementara dan AI tiruan. Database pengembangan tidak tersentuh dan kuota Gemini tidak terpakai. Python tidak diperlukan.

## Menjalankan terhadap situs yang sudah di-deploy

Tes ini **membuat pesanan dan transaksi** di database situs tersebut, jadi hanya untuk data dummy. Satu panggilan Gemini bisa terpakai.

```powershell
$env:E2E_BASE_URL = "https://NAMA-POS.vercel.app"
$env:E2E_PASSWORD = Read-Host "Password owner"
npm test
Remove-Item Env:E2E_BASE_URL, Env:E2E_PASSWORD
```

Folder `test-results/` dan `playwright-report/` tidak di-commit. Keduanya bisa berisi data dari situs yang diuji.

## Yang tidak diuji

GrabFood, ShopeeFood, GoFood, void transaksi, kelola menu dan stok, tampilan ponsel, mode offline, dan Gemini asli pada uji lokal.
