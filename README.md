# ScanMark

**Web-Based Student Attendance Monitoring System Using Code 128 Barcode Technology**

A monorepo containing the Next.js frontend and FastAPI backend for ScanMark, a barcode-based attendance system built for a B.Sc. Computer Science thesis project (NOUN Lagos Study Centre).

## Repository Structure

```
scan-mark/
├── frontend/          # Next.js 15, React 19, TypeScript, Tailwind, shadcn/ui, PWA
├── backend/           # FastAPI, Python 3.11+, Firebase Admin SDK, Pydantic v2
├── .github/workflows/ # CI/CD pipeline (build, test, deploy)
├── firebase.json      # Firebase CLI config (Firestore rules & indexes)
├── firestore.rules    # Locked Firestore rules (deny all client access)
├── firestore.indexes.json  # Composite Firestore indexes
├── prd.md             # Product Requirements Document
└── implementation_guide.md # Phase-by-phase implementation guide
```

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Frontend | Next.js 15 (App Router), React 19, TypeScript (strict), Tailwind CSS, shadcn/ui, TanStack Query, @serwist/next (PWA) |
| Backend | Python 3.11+, FastAPI, Pydantic v2, Uvicorn |
| Auth & Data | Firebase Auth (email/password), Cloud Firestore (scanmark-db) |
| Barcode | python-barcode + Pillow (server-side Code 128 generation), @zxing/browser (client-side decoding) |
| Infrastructure | Google Cloud Run (frontend + backend), GitHub Actions CI/CD |

## Quick Start (Local Development)

### Prerequisites

- Node.js 18+ and Yarn
- Python 3.11+
- Firebase project with Email/Password auth enabled
- Firebase Admin SDK service account JSON

### 1. Backend

```bash
cd backend
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env    # fill in your values
python -m scripts.seed_admin
uvicorn app.main:app --reload --port 8000
```

API docs at http://localhost:8000/docs

### 2. Frontend

```bash
cd frontend
yarn install
cp .env.example .env.local    # fill in your values
yarn dev
```

App at http://localhost:3000

### 3. Deploy Firestore Rules & Indexes

From the repo root:

```bash
firebase deploy --only firestore:rules,firestore:indexes
```

## Running Tests

```bash
# Backend (from backend/)
pytest -v

# Frontend unit tests (from frontend/)
yarn test

# Frontend E2E tests (from frontend/)
yarn test:e2e
```

## CI/CD

A single GitHub Actions workflow (`.github/workflows/ci-cd.yml`) handles both services:

- **Triggers independently:** frontend jobs run only when `frontend/**` files change; backend jobs run only when `backend/**` files change.
- **Pipeline stages:** Lint/typecheck, test, build Docker image, push to Artifact Registry, deploy to Cloud Run.
- **Secrets:** All sensitive values are stored as GitHub repository secrets (see `GCP_DEPLOYMENT.md` for the full list).

## Deployment

See **[GCP_DEPLOYMENT.md](GCP_DEPLOYMENT.md)** for the complete Google Cloud Platform deployment guide.

## Environment Variables

### Backend (`backend/.env`)

| Variable | Description |
|----------|-------------|
| `FIREBASE_PROJECT_ID` | Firebase project ID |
| `FIRESTORE_DATABASE` | Named Firestore database |
| `GOOGLE_APPLICATION_CREDENTIALS` | Path to service account JSON |
| `CORS_ORIGINS` | Comma-separated allowed origins |
| `ADMIN_EMAILS` | Comma-separated admin emails for seeding |
| `ADMIN_PASSWORD` | Initial admin password |
| `ADMIN_SCAN_OVERRIDE_ENABLED` | Allow admin to scan (default: false) |

### Frontend (`frontend/.env.local`)

| Variable | Description |
|----------|-------------|
| `NEXT_PUBLIC_API_URL` | Backend API base URL |
| `NEXT_PUBLIC_FIREBASE_API_KEY` | Firebase client API key |
| `NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN` | Firebase auth domain |
| `NEXT_PUBLIC_FIREBASE_PROJECT_ID` | Firebase project ID |
| `NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET` | Firebase storage bucket |
| `NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID` | Firebase messaging sender ID |
| `NEXT_PUBLIC_FIREBASE_APP_ID` | Firebase app ID |
