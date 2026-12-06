# AI Service — Ayam Cabe Ijo Semesta POS

Microservice FastAPI untuk AI Business Assistant dan rekomendasi menu.

**Status (Fase 3):** insight dan chat (Gemini, dengan prompt few-shot, guardrails, cache harian, dan fallback) serta rekomendasi menu (model sendiri).

## Menjalankan (Python 3.10 atau lebih baru)

Windows (PowerShell):

```powershell
cd ai-service
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements-dev.txt
copy .env.example .env
uvicorn app.main:app --reload --port 8001
```

macOS / Linux:

```bash
cd ai-service
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements-dev.txt
cp .env.example .env
uvicorn app.main:app --reload --port 8001
```

Port 8001 dipakai karena backend PHP berjalan di 8000.

- Health check: http://127.0.0.1:8001/health
- Swagger: http://127.0.0.1:8001/docs

## Konfigurasi (`.env`)

| Variabel | Keterangan |
| --- | --- |
| `GEMINI_API_KEY` | API key dari Google AI Studio |
| `GEMINI_MODEL` | Default `gemini-3.5-flash-lite` |
| `GEMINI_TIMEOUT_SECONDS` | Default 20, jangan di bawah 10 |
| `INTERNAL_API_KEY` | Secret bersama dengan backend PHP. Jika kosong, semua request AI ditolak |

Setelah mengubah `.env`, hentikan lalu jalankan ulang uvicorn.

## Mencoba dengan Gemini asli (PowerShell)

Jalankan uvicorn, lalu di terminal lain dari folder `ai-service`:

```powershell
$key = (Select-String -Path .env -Pattern '^INTERNAL_API_KEY=').Line.Split('=', 2)[1]
Invoke-RestMethod -Method Post -Uri http://127.0.0.1:8001/v1/insight `
  -Headers @{ "X-Internal-Key" = $key } -ContentType "application/json" `
  -InFile examples\insight_request.json
```

Di Swagger (`/docs`), klik **Authorize** dan isi `INTERNAL_API_KEY`.

## Pengujian

```bash
pytest -v
```

Tes tidak memanggil Gemini asli dan tidak memakai kuota.

## Guardrails

1. **Prompt** (`app/prompts.py`): cakupan dibatasi pada warung, ada template penolakan dan contoh few-shot.
2. **`in_scope`**: jika model menilai pertanyaan di luar topik, seluruh jawabannya diganti template penolakan.
3. **Pemeriksaan angka** (`app/guardrails.py`): angka di jawaban harus ada di data atau di pertanyaan. Jika tidak, jawaban dibuang dan dikirim fallback rule-based (error `upstream_invalid_response`).

`customer_note` tidak pernah sampai ke model karena field yang tidak dikenal ditolak.

**Keterbatasan:** pemeriksaan angka hanya memastikan angkanya ada, bukan dipasangkan dengan hal yang benar, dan tidak membaca angka yang ditulis dengan huruf.

### Uji dengan model asli

```bash
python -m scripts.eval_guardrails
```

Memakai 16 request. Hasilnya ditulis ke `docs/EVAL_GUARDRAILS.md`.

## Model rekomendasi menu

**Masalah:** saat kasir menginput pesanan, sistem menyarankan menu tambahan yang sering dibeli bersama isi keranjang.

**Model:** item-item co-occurrence yang dibuat sendiri (`app/recommender.py`), dilatih dari data penjualan tim DS. Tiga cara memberi skor (confidence, cosine, lift) dibandingkan dengan baseline menu terpopuler. Hasil dan langkah pembersihan data ada di [docs/EVAL_RECOMMENDER.md](docs/EVAL_RECOMMENDER.md).

Latih ulang (folder data DS berisi `raw/` dan `reference/`):

```bash
python -m training.train_recommender --data path/ke/data
```

Hasilnya `models/recommender.json`, hanya berisi jumlah kemunculan produk, tanpa data pelanggan.

**Sumber data:** dataset penjualan sintetis buatan tim DS proyek ini (1 Juni–30 November 2026). **Library:** pelatihan dan inferensi hanya memakai pustaka standar Python.

**Keterbatasan:** karena datanya sintetis, model hanya mempelajari pola yang ditanam saat data dibuat. Angka evaluasinya tidak membuktikan kinerja pada penjualan nyata, dan model perlu dilatih ulang dengan data POS asli.

## Perbandingan model Gemini

```bash
python -m scripts.compare_models
```

Membandingkan `gemini-3.5-flash-lite` dan `gemini-3.8-flash` dengan 30 panggilan per model: latensi, konsistensi, lolos guardrails, token, dan biaya. Hasil ditulis ke `docs/EVAL_MODELS.md`. Jika kuota habis, jalankan lagi setelah kuota direset (15.00 WIB); panggilan yang sudah berhasil tidak diulang.

Rencana awal membandingkan Flash dan Pro, tetapi model Pro tidak tersedia di free tier.

## Deploy

Langkah deploy ke Vercel (paket Hobby) dan cara mengujinya ada di [docs/DEPLOY.md](docs/DEPLOY.md).

## Kontrak API

Lihat [docs/API_CONTRACT.md](docs/API_CONTRACT.md). Sumber kebenarannya `app/schemas.py`.
