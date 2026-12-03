# Deploy AI service ke Vercel (paket Hobby, untuk demo)

Deploy dilakukan dari laptop dengan Vercel CLI, dari folder `ai-service`. Repo GitHub tidak perlu dihubungkan, jadi bisa deploy langsung dari branch `feat/ae-ai-service`.

Vercel mendeteksi `app` FastAPI di `app/main.py` secara otomatis, jadi tidak perlu `vercel.json`. Versi Python diambil dari `.python-version`.

## Sebelum mulai

- Node.js terpasang di laptop.
- Branch sudah di-commit. Yang di-upload adalah isi folder di laptop, bukan isi GitHub.
- File `.vercelignore` ada di folder `ai-service`. Tanpa file ini `.env` bisa ikut ter-upload.
- Siapkan `GEMINI_API_KEY`.
- Buat `INTERNAL_API_KEY` baru khusus produksi, jangan sama dengan yang di laptop:

```powershell
python -c "import secrets; print(secrets.token_hex(32))"
```

## 1. Buat project (belum deploy)

```powershell
cd ai-service
npm install --global vercel@latest
vercel login
vercel link
```

Jawaban `vercel link` (urutan pertanyaan bisa beda antar versi CLI):

- Link ke project yang sudah ada: **tidak**
- Nama project: misalnya `pos-acis-ai`
- Lokasi kode: `./`
- Ubah pengaturan: **tidak**
- Hubungkan repo Git: **tidak**
- Tarik environment variables: **tidak**

## 2. Atur di dashboard Vercel

1. **Team Settings > Data Preferences**: matikan pemakaian data untuk training model AI. Di paket Hobby opsi ini aktif secara default. Lakukan sebelum deploy pertama.
2. **Project > Settings > Environment Variables**, environment **Production**. Dua key pertama dibuat bertipe Secret/Sensitive:

| Nama | Nilai |
| --- | --- |
| `GEMINI_API_KEY` | key dari Google AI Studio |
| `INTERNAL_API_KEY` | key produksi yang baru dibuat |
| `GEMINI_MODEL` | `gemini-3.5-flash-lite` |
| `GEMINI_TIMEOUT_SECONDS` | `20` |

## 3. Deploy

```powershell
vercel --prod
```

Setiap mengubah kode atau environment variables, jalankan perintah ini lagi.

Setelah selesai, buka deployment di dashboard, tab **Source**: pastikan tidak ada `.env`. Jika ada, hapus deployment itu dan ganti kedua key.

## 4. Uji (PowerShell, dari folder `ai-service`)

Pakai **domain production** (lihat bagian Domains di halaman project, bentuknya `nama.vercel.app`). URL deployment yang berisi kode acak bisa dilindungi login Vercel.

```powershell
$base = "https://NAMA-PROJECT.vercel.app"   # ganti dengan domain production
$key = Read-Host "INTERNAL_API_KEY produksi"
$auth = @{ "X-Internal-Key" = $key }

# 1. Health
Invoke-RestMethod "$base/health" -TimeoutSec 60

# 2. Tanpa key harus ditolak: tampil 401
try { Invoke-RestMethod -Method Post -Uri "$base/v1/recommendations" -ContentType "application/json" -InFile examples\recommendation_request.json }
catch { $_.Exception.Response.StatusCode.value__ }

# 3. Rekomendasi (tidak memakai kuota Gemini): product_id 19 di urutan pertama
Invoke-RestMethod -Method Post -Uri "$base/v1/recommendations" -Headers $auth -ContentType "application/json" -InFile examples\recommendation_request.json | ConvertTo-Json -Depth 5

# 4. Insight (memakai 1 request Gemini)
Invoke-RestMethod -Method Post -Uri "$base/v1/insight" -Headers $auth -ContentType "application/json" -InFile examples\insight_request.json | ConvertTo-Json -Depth 5
```

Jika `/health` menampilkan halaman HTML "Authentication Required", yang dipakai bukan domain production, atau proteksi diatur ke **All Deployments** (Settings > Deployment Protection).

Swagger tersedia di `$base/docs`. Halaman itu publik, tetapi endpoint `/v1/*` tetap meminta key.

## Keterbatasan

- Paket Hobby hanya untuk pemakaian pribadi atau non-komersial. Jika POS dipakai untuk operasional UMKM yang sebenarnya, paket hosting harus dievaluasi ulang.
- Cache insight disimpan di memori. Di Vercel instance bisa mati atau berjumlah lebih dari satu, jadi cache bisa hilang dan Gemini terpanggil lebih sering.
- Runtime log hanya disimpan 1 jam.
- Jika batas pemakaian Hobby habis, umumnya harus menunggu sampai 30 hari.
- Kuota Gemini free tier dipakai bersama laptop (dihitung per project Google).
- Data di free tier Gemini dapat dipakai Google untuk meningkatkan produk: kirim data dummy saja.

## Untuk FS

- `AI_SERVICE_URL` (domain production) dan `INTERNAL_API_KEY` disimpan di konfigurasi server PHP, bukan di frontend atau GitHub.
- Vercel ini hanya meng-host AI service, bukan backend PHP atau frontend.
- Usulan: PHP menyimpan insight per hari, supaya tidak bergantung pada cache di memori AI service.
- Rekomendasi menu jangan sampai menahan proses kasir: panggil tanpa memblokir, pakai timeout pendek, dan sembunyikan jika gagal.

## Sumber

- FastAPI di Vercel: https://vercel.com/docs/frameworks/backend/fastapi
- Paket Hobby: https://vercel.com/docs/plans/hobby
- Deployment Protection: https://vercel.com/docs/deployment-protection
- File yang diabaikan saat upload: https://vercel.com/docs/builds/build-features
- Terms of Service: https://vercel.com/legal/terms
