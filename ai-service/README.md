# AI Service — Ayam Cabe Ijo Semesta POS

Microservice FastAPI untuk AI Business Assistant dan rekomendasi menu.

**Status (Fase 1):** `/v1/insight` dan `/v1/chat` tersedia dengan secret header, penanganan error, cache harian, dan fallback rule-based. Prompt masih versi dasar; few-shot dan guardrails lengkap menyusul di Fase 2.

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

## Kontrak API

Lihat [docs/API_CONTRACT.md](docs/API_CONTRACT.md). Sumber kebenarannya `app/schemas.py`.
