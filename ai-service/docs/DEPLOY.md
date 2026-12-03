# Deploy AI service ke Render (free tier, untuk demo)

Pengaturan dilakukan di dashboard Render, tanpa file konfigurasi di root repo.

## Sebelum mulai

- Kode terbaru sudah di-push ke branch yang akan dipakai (`feat/ae-ai-service`, nanti `main` setelah merge).
- Siapkan `GEMINI_API_KEY`.
- Buat `INTERNAL_API_KEY` baru khusus produksi, jangan sama dengan yang di laptop:

```bash
python -c "import secrets; print(secrets.token_hex(32))"
```

## Membuat service

1. Daftar atau masuk di https://render.com, lalu **New > Web Service**.
2. Pilih sumber kode:
   - Jika repo muncul di daftar **Git Provider**, pilih repo itu (auto-deploy aktif).
   - Jika tidak muncul (repo milik anggota lain), pakai **Public Git Repository** dan tempel URL repo. Cara ini hanya untuk repo publik, dan deploy harus dipicu manual.
3. Isi:

| Pengaturan | Nilai |
| --- | --- |
| Branch | `feat/ae-ai-service` |
| Region | Singapore |
| Root Directory | `ai-service` |
| Runtime / Language | Python 3 |
| Build Command | `pip install -r requirements.txt` |
| Start Command | `uvicorn app.main:app --host 0.0.0.0 --port $PORT` |
| Instance Type | Free |
| Health Check Path | `/health` |

4. Environment variables (isi di dashboard, jangan di file):

| Nama | Nilai |
| --- | --- |
| `PYTHON_VERSION` | `3.13.14` |
| `GEMINI_API_KEY` | key dari Google AI Studio |
| `INTERNAL_API_KEY` | key produksi yang baru dibuat |
| `GEMINI_MODEL` | `gemini-3.5-flash-lite` |
| `GEMINI_TIMEOUT_SECONDS` | `20` |

5. **Deploy**, lalu tunggu status **Live**.

## Uji setelah deploy (PowerShell, dari folder `ai-service`)

```powershell
$base = "https://NAMA-SERVICE.onrender.com"   # ganti dengan URL dari Render
$key = Read-Host "INTERNAL_API_KEY produksi"
$auth = @{ "X-Internal-Key" = $key }

# 1. Health (bisa sekitar 1 menit jika service sedang tidur)
Invoke-RestMethod "$base/health" -TimeoutSec 120

# 2. Tanpa key harus ditolak: tampil 401
try { Invoke-RestMethod -Method Post -Uri "$base/v1/recommendations" -ContentType "application/json" -InFile examples\recommendation_request.json }
catch { $_.Exception.Response.StatusCode.value__ }

# 3. Rekomendasi (tidak memakai kuota Gemini)
Invoke-RestMethod -Method Post -Uri "$base/v1/recommendations" -Headers $auth -ContentType "application/json" -InFile examples\recommendation_request.json | ConvertTo-Json -Depth 5

# 4. Insight (memakai 1 request Gemini)
Invoke-RestMethod -Method Post -Uri "$base/v1/insight" -Headers $auth -ContentType "application/json" -InFile examples\insight_request.json | ConvertTo-Json -Depth 5
```

Swagger tersedia di `$base/docs`. Halaman itu publik, tetapi endpoint `/v1/*` tetap meminta key.

## Keterbatasan free tier

- Service tidur setelah 15 menit tanpa request, dan bangunnya sekitar 1 menit.
- Cache insight disimpan di memori, jadi hilang setiap service tidur atau restart.
- Render menyatakan instance free bukan untuk produksi. Ini hanya untuk demo.
- Kuota Gemini free tier dipakai bersama laptop (dihitung per project Google).
- Data di free tier Gemini dapat dipakai Google untuk meningkatkan produk: kirim data dummy saja.

**Sebelum demo:** buka `/health` beberapa menit sebelumnya supaya service sudah bangun.

## Untuk FS

- `AI_SERVICE_URL` dan `INTERNAL_API_KEY` disimpan di konfigurasi server PHP, bukan di frontend atau GitHub.
- Request pertama setelah service tidur bisa melewati timeout 30 detik. Tampilkan pesan "asisten sedang disiapkan, coba lagi".
- Rekomendasi menu jangan sampai menahan proses kasir: panggil tanpa memblokir, pakai timeout pendek, dan sembunyikan jika gagal.
