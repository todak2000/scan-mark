# ScanMark Backend

FastAPI backend for **ScanMark: Web-Based Student Attendance Monitoring System Using Code 128 Barcode Technology**. All Firestore reads and writes are owned by this service using the Firebase Admin SDK.

## Prerequisites

- Python 3.11+
- Firebase project (`micro-blog`) with Email/Password Auth enabled
- Firestore named database (`scanmark-db`)
- Firebase Admin SDK service account JSON file

## 1. Setup Virtual Environment

From the `backend/` directory:

```bash
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
```

## 2. Configure Environment Variables

Copy `.env.example` to `.env` and fill in your values:

```bash
cp .env.example .env
```

Required / supported variables:

| Variable | Description | Example |
|---|---|---|
| `FIREBASE_PROJECT_ID` | Firebase project ID | `micro-blog` |
| `FIRESTORE_DATABASE` | Named Firestore database | `scanmark-db` |
| `GOOGLE_APPLICATION_CREDENTIALS` | Path to service account JSON (never commit this file) | `./service-account.json` |
| `CORS_ORIGINS` | Comma-separated allowed frontend origins | `http://localhost:3000` |
| `ADMIN_EMAILS` | Comma-separated emails for admin seeding | `admin1@example.com,admin2@example.com` |
| `ADMIN_PASSWORD` | Initial password used by `seed_admin.py` | (strong password) |
| `ADMIN_SCAN_OVERRIDE_ENABLED` | Optional flag allowing admins to scan (default `false`) | `false` |

## 3. Seed Initial Admin Accounts

Run once after configuring `.env` (safe to re-run; existing admins are skipped):

```bash
./.venv/bin/python -m scripts.seed_admin
```

## 4. Start the Development Server

```bash
./.venv/bin/uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
```

Once running:
- **API Base URL:** `http://localhost:8000`
- **Health Check:** `http://localhost:8000/api/health`
- **Swagger UI (Docs):** `http://localhost:8000/docs`

## 5. Run Tests

```bash
./.venv/bin/pytest -v
```

## 6. Deploy Firestore Rules & Indexes

From `backend/`:

```bash
firebase deploy --only firestore:rules,firestore:indexes
```

## Project Structure

```text
backend/
├── app/
│   ├── main.py              # FastAPI app factory, CORS, router registration
│   ├── config.py            # Environment settings (Pydantic BaseSettings)
│   ├── constants.py         # Error codes, roles, document ID prefixes
│   ├── dependencies.py      # JWT verification, role & ownership guards
│   ├── exceptions.py        # Custom exceptions & uniform error envelope
│   ├── firebase_admin.py    # Singleton Firebase Admin SDK & Firestore client
│   ├── id_generator.py      # Prefixed ID generator (STU-, LEC-, CRS-, SES-)
│   ├── routers/             # API endpoints by domain
│   ├── schemas/             # Pydantic v2 request/response models
│   └── services/            # Business logic & Firestore operations
├── scripts/
│   └── seed_admin.py        # Idempotent admin account provisioning CLI
├── tests/                   # Pytest suite (unit, router, concurrency)
├── firestore.rules          # Locked client rules (allow read, write: if false)
├── firestore.indexes.json   # Composite Firestore indexes
└── requirements.txt         # Pinned Python dependencies
```
