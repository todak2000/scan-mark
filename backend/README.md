# ScanMark Backend

FastAPI backend for **ScanMark: Web-Based Student Attendance Monitoring System Using Code 128 Barcode Technology**. All Firestore reads and writes are owned by this service using the Firebase Admin SDK.

## Prerequisites

- Python 3.11+
- Firebase project (`micro-blog`) with Email/Password Auth enabled
- Firestore named database (`scanmark-db`)
- Firebase Admin SDK service account JSON file

## Setup

```bash
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env    # fill in your values
```

## Seed Initial Admin Accounts

Run once after configuring `.env` (safe to re-run; existing admins are skipped):

```bash
python -m scripts.seed_admin
```

## Start Development Server

```bash
uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
```

- **Health check:** http://localhost:8000/api/health
- **Swagger docs:** http://localhost:8000/docs

## Run Tests

```bash
pytest -v
```

## Docker

```bash
docker build -t scanmark-backend .
docker run -p 8000:8000 --env-file .env scanmark-backend
```

## Project Structure

```
backend/
├── app/
│   ├── main.py           # FastAPI app factory, CORS, router registration
│   ├── config.py         # Pydantic BaseSettings environment config
│   ├── constants.py      # Error codes, roles, document ID prefixes
│   ├── dependencies.py   # JWT verification, role & ownership guards
│   ├── exceptions.py     # Custom exceptions & uniform error envelope
│   ├── firebase_admin.py # Singleton Firebase Admin SDK & Firestore client
│   ├── id_generator.py   # Prefixed ID generator (STU-, LEC-, CRS-, SES-)
│   ├── routers/          # API endpoints by domain
│   ├── schemas/          # Pydantic v2 request/response models
│   └── services/         # Business logic & Firestore operations
├── scripts/
│   └── seed_admin.py     # Idempotent admin account provisioning
├── tests/                # Pytest suite (TC01-TC18 including concurrency)
├── Dockerfile            # Multi-stage build for Cloud Run
└── requirements.txt      # Pinned Python dependencies
```

## Environment Variables

| Variable | Description | Default |
|----------|-------------|---------|
| `FIREBASE_PROJECT_ID` | Firebase project ID | `micro-blog` |
| `FIRESTORE_DATABASE` | Named Firestore database | `scanmark-db` |
| `GOOGLE_APPLICATION_CREDENTIALS` | Path to service account JSON | — |
| `CORS_ORIGINS` | Comma-separated allowed origins | `http://localhost:3000` |
| `ADMIN_EMAILS` | Comma-separated admin seed emails | — |
| `ADMIN_PASSWORD` | Initial admin password | — |
| `ADMIN_SCAN_OVERRIDE_ENABLED` | Allow admin barcode scanning | `false` |
