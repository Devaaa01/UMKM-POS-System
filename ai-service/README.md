# AI Service — Ayam Cabe Ijo Semesta POS

Microservice FastAPI untuk AI Business Assistant dan rekomendasi menu.

**Status (Fase 2):** `/v1/insight` dan `/v1/chat` tersedia dengan secret header, penanganan error, cache harian, fallback rule-based, prompt few-shot, dan guardrails.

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

## Kontrak API

Lihat [docs/API_CONTRACT.md](docs/API_CONTRACT.md). Sumber kebenarannya `app/schemas.py`.
