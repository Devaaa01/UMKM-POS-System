# AI Service — Ayam Cabe Ijo Semesta POS

Microservice FastAPI untuk AI Business Assistant dan rekomendasi menu.

**Status (Fase 0):** hanya `/health` dan skema kontrak. Endpoint AI menyusul di Fase 1.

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

## Pengujian

```bash
pytest -v
```

## Kontrak API

Lihat [docs/API_CONTRACT.md](docs/API_CONTRACT.md). Sumber kebenarannya `app/schemas.py`.
