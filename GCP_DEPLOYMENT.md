# ScanMark: GCP Deployment Guide

Step-by-step instructions for deploying ScanMark (frontend + backend) to Google Cloud Run.

## Prerequisites

- Google Cloud account with billing enabled
- `gcloud` CLI installed and authenticated
- Firebase project (`micro-blog-2ff63`) with Email/Password auth enabled
- Firestore named database (`scanmark-db`) in `europe-west1`
- GitHub repository with the ScanMark monorepo pushed

## 1. GCP Project Setup

```bash
# Set project
gcloud config set project micro-blog-2ff63

# Enable required APIs
gcloud services enable \
  run.googleapis.com \
  artifactregistry.googleapis.com \
  cloudbuild.googleapis.com \
  secretmanager.googleapis.com \
  iam.googleapis.com
```

## 2. Create Artifact Registry Repository

```bash
gcloud artifacts repositories create scanmark \
  --repository-format=docker \
  --location=europe-west1 \
  --description="ScanMark Docker images"
```

## 3. Store Firebase Service Account Key in Secret Manager

```bash
# Create the secret from the service account JSON
gcloud secrets create scanmark-sa-key \
  --data-file=path/to/your-service-account.json

# Grant Cloud Run access to the secret
gcloud secrets add-iam-policy-binding scanmark-sa-key \
  --member="serviceAccount:$(gcloud iam service-accounts list --filter='displayName:Compute Engine default' --format='value(email)')" \
  --role="roles/secretmanager.secretAccessor"
```

## 4. Set Up Workload Identity Federation (for GitHub Actions)

This allows GitHub Actions to authenticate with GCP without storing a service account key.

```bash
# Create a Workload Identity Pool
gcloud iam workload-identity-pools create github-pool \
  --location="global" \
  --display-name="GitHub Actions Pool"

# Create an OIDC Provider for GitHub
gcloud iam workload-identity-pools providers create-oidc github-provider \
  --location="global" \
  --workload-identity-pool="github-pool" \
  --display-name="GitHub Provider" \
  --attribute-mapping="google.subject=assertion.sub,attribute.repository=assertion.repository" \
  --issuer-uri="https://token.actions.githubusercontent.com"

# Create a service account for CI/CD
gcloud iam service-accounts create scanmark-ci \
  --display-name="ScanMark CI/CD"

# Grant required roles to the CI service account
SA_EMAIL="scanmark-ci@micro-blog-2ff63.iam.gserviceaccount.com"

gcloud projects add-iam-policy-binding micro-blog-2ff63 \
  --member="serviceAccount:$SA_EMAIL" \
  --role="roles/run.admin"

gcloud projects add-iam-policy-binding micro-blog-2ff63 \
  --member="serviceAccount:$SA_EMAIL" \
  --role="roles/artifactregistry.writer"

gcloud projects add-iam-policy-binding micro-blog-2ff63 \
  --member="serviceAccount:$SA_EMAIL" \
  --role="roles/iam.serviceAccountUser"

# Allow GitHub Actions to impersonate the service account
# Replace YOUR_GITHUB_ORG/YOUR_REPO with your actual repo
gcloud iam service-accounts add-iam-policy-binding $SA_EMAIL \
  --role="roles/iam.workloadIdentityUser" \
  --member="principalSet://iam.googleapis.com/projects/$(gcloud projects describe micro-blog-2ff63 --format='value(projectNumber)')/locations/global/workloadIdentityPools/github-pool/attribute.repository/YOUR_GITHUB_ORG/YOUR_REPO"
```

Get the Workload Identity Provider resource name for GitHub secrets:

```bash
gcloud iam workload-identity-pools providers describe github-provider \
  --location="global" \
  --workload-identity-pool="github-pool" \
  --format="value(name)"
```

The output is the value for `GCP_WORKLOAD_IDENTITY_PROVIDER`.

## 5. Configure GitHub Repository Secrets

Go to **GitHub repo > Settings > Secrets and variables > Actions** and add:

### GCP Infrastructure Secrets

| Secret | Value | Example |
|--------|-------|---------|
| `GCP_PROJECT_ID` | GCP project ID | `micro-blog-2ff63` |
| `GCP_REGION` | Cloud Run region | `europe-west1` |
| `GCP_AR_REPO` | Artifact Registry repo name | `scanmark` |
| `GCP_WORKLOAD_IDENTITY_PROVIDER` | Full provider resource path | `projects/123.../providers/github-provider` |
| `GCP_SERVICE_ACCOUNT` | CI service account email | `scanmark-ci@micro-blog-2ff63.iam.gserviceaccount.com` |

### Backend Secrets

| Secret | Value |
|--------|-------|
| `FIREBASE_PROJECT_ID` | `micro-blog-2ff63` |
| `FIRESTORE_DATABASE` | `scanmark-db` |
| `CORS_ORIGINS` | The deployed frontend Cloud Run URL (e.g., `https://scanmark-frontend-xxxxx.run.app`) |
| `ADMIN_EMAILS` | Comma-separated admin emails |
| `ADMIN_PASSWORD` | Strong initial admin password |

### Frontend Secrets (build-time env vars)

| Secret | Value |
|--------|-------|
| `NEXT_PUBLIC_API_URL` | The deployed backend Cloud Run URL (e.g., `https://scanmark-backend-xxxxx.run.app`) |
| `NEXT_PUBLIC_FIREBASE_API_KEY` | Firebase client API key |
| `NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN` | `micro-blog-2ff63.firebaseapp.com` |
| `NEXT_PUBLIC_FIREBASE_PROJECT_ID` | `micro-blog-2ff63` |
| `NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET` | `micro-blog-2ff63.appspot.com` |
| `NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID` | Firebase sender ID |
| `NEXT_PUBLIC_FIREBASE_APP_ID` | Firebase app ID |

## 6. Deploy Firestore Rules and Indexes

From the repo root (one-time setup, or whenever rules/indexes change):

```bash
# Install Firebase CLI if not already installed
npm install -g firebase-tools

# Login to Firebase
firebase login

# Deploy rules and indexes
firebase deploy --only firestore:rules,firestore:indexes
```

## 7. First Manual Deployment (Before CI/CD)

If deploying before the GitHub Actions workflow is set up:

### Backend

```bash
cd backend

# Configure Docker auth
gcloud auth configure-docker europe-west1-docker.pkg.dev

# Build and push
docker build -t europe-west1-docker.pkg.dev/micro-blog-2ff63/scanmark/scanmark-backend:latest .
docker push europe-west1-docker.pkg.dev/micro-blog-2ff63/scanmark/scanmark-backend:latest

# Deploy to Cloud Run
gcloud run deploy scanmark-backend \
  --image europe-west1-docker.pkg.dev/micro-blog-2ff63/scanmark/scanmark-backend:latest \
  --region europe-west1 \
  --platform managed \
  --allow-unauthenticated \
  --port 8000 \
  --memory 512Mi \
  --set-env-vars "FIREBASE_PROJECT_ID=micro-blog-2ff63" \
  --set-env-vars "FIRESTORE_DATABASE=scanmark-db" \
  --set-env-vars "CORS_ORIGINS=http://localhost:3000" \
  --set-env-vars "ADMIN_EMAILS=todak2000@gmail.com,estherolagunju2000@gmail.com" \
  --set-env-vars "ADMIN_PASSWORD=YOUR_STRONG_PASSWORD" \
  --set-secrets "GOOGLE_APPLICATION_CREDENTIALS=scanmark-sa-key:latest"
```

Note the backend URL from the output (e.g., `https://scanmark-backend-xxxxx-ew.a.run.app`).

### Frontend

```bash
cd frontend

# Build with the backend URL from above
docker build \
  --build-arg NEXT_PUBLIC_API_URL=https://scanmark-backend-xxxxx-ew.a.run.app \
  --build-arg NEXT_PUBLIC_FIREBASE_API_KEY=YOUR_KEY \
  --build-arg NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN=micro-blog-2ff63.firebaseapp.com \
  --build-arg NEXT_PUBLIC_FIREBASE_PROJECT_ID=micro-blog-2ff63 \
  --build-arg NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET=micro-blog-2ff63.appspot.com \
  --build-arg NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID=YOUR_SENDER_ID \
  --build-arg NEXT_PUBLIC_FIREBASE_APP_ID=YOUR_APP_ID \
  -t europe-west1-docker.pkg.dev/micro-blog-2ff63/scanmark/scanmark-frontend:latest .

docker push europe-west1-docker.pkg.dev/micro-blog-2ff63/scanmark/scanmark-frontend:latest

gcloud run deploy scanmark-frontend \
  --image europe-west1-docker.pkg.dev/micro-blog-2ff63/scanmark/scanmark-frontend:latest \
  --region europe-west1 \
  --platform managed \
  --allow-unauthenticated \
  --port 3000 \
  --memory 256Mi
```

Note the frontend URL, then update the backend `CORS_ORIGINS` with it:

```bash
gcloud run services update scanmark-backend \
  --region europe-west1 \
  --set-env-vars "CORS_ORIGINS=https://scanmark-frontend-xxxxx-ew.a.run.app"
```

## 8. Seed Admin Accounts on Production

After the backend is deployed:

```bash
# Run the seed script inside the running Cloud Run container
gcloud run jobs create scanmark-seed \
  --image europe-west1-docker.pkg.dev/micro-blog-2ff63/scanmark/scanmark-backend:latest \
  --region europe-west1 \
  --set-env-vars "FIREBASE_PROJECT_ID=micro-blog-2ff63,FIRESTORE_DATABASE=scanmark-db,ADMIN_EMAILS=todak2000@gmail.com;estherolagunju2000@gmail.com,ADMIN_PASSWORD=YOUR_PASSWORD" \
  --set-secrets "GOOGLE_APPLICATION_CREDENTIALS=scanmark-sa-key:latest" \
  --command "python,-m,scripts.seed_admin"

gcloud run jobs execute scanmark-seed --region europe-west1
```

Alternatively, run the seed script locally while pointing `GOOGLE_APPLICATION_CREDENTIALS` to the production service account JSON.

## 9. Post-Deployment Verification

```bash
# Backend health check
curl https://scanmark-backend-xxxxx-ew.a.run.app/api/health

# Frontend loads
curl -s -o /dev/null -w "%{http_code}" https://scanmark-frontend-xxxxx-ew.a.run.app

# Firestore rules are locked
# Attempt a direct Firestore read from a client; it should fail
```

Verify in browser:
1. Open the frontend URL
2. Log in with the seeded admin credentials
3. Create a test student and lecturer
4. Issue a barcode
5. Create a course and session
6. Test barcode scanning

## 10. CI/CD Flow Summary

After initial setup, the GitHub Actions workflow handles everything automatically:

```
Push to main
    |
    +-- changes detected?
    |     |
    |     +-- backend/** changed --> pytest --> build image --> push to AR --> deploy to Cloud Run
    |     |
    |     +-- frontend/** changed --> typecheck + test --> build image --> push to AR --> deploy to Cloud Run
    |
    +-- PR opened --> run tests only (no deploy)
```

Each service is deployed independently based on which files changed. Both can deploy in the same push if both have changes.
