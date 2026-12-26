# Phase-by-Phase Implementation Guide
## ScanMark: Web-Based Student Attendance Monitoring System Using Code 128 Barcode Technology

**Companion to PRD v1.1 | Ordered from Least Intrusive to Most Intrusive**

This guide sequences every implementation step so that each phase builds strictly on completed foundations. Shared utilities, reusable patterns, and security boundaries are established before any feature code touches them. Every PRD requirement (FR01-FR16) and test case (TC01-TC18) maps to a specific phase with a completion checklist.

---

## Non-Negotiable Engineering Principles

These principles govern every line of code across all phases. No phase exits review without satisfying all seven.

### P1: Zero Redundancy and Maximum Reusability

- Extract every repeated pattern into a shared utility on first encounter. Never copy-paste logic across files.
- Backend: single `services/` layer consumed by all routers. No router contains direct Firestore calls.
- Frontend: single `lib/api.ts` HTTP client consumed by all hooks and pages. No component contains raw `fetch` calls.
- Shared TypeScript types generated from or mirrored against Pydantic schemas. One source of truth for every data shape.
- Reusable React hooks (`useAuth`, `useBarcodeScanner`, `useBenchmark`) encapsulate complex stateful logic once.
- Reusable FastAPI dependencies (`get_current_user`, `require_role`, `require_resource_owner`) compose into route-level guards.

### P2: Performance and Speed

- Every Firestore read uses direct document ID lookup (O(1)) on the scan-validation hot path. No collection scans during attendance recording.
- Frontend bundles stay minimal: dynamic imports for scanner components, no unnecessary dependencies.
- Backend response times target < 500ms median for `/api/attendance/scan` under normal network conditions.
- Pydantic v2 model validation (compiled Rust core) for all request/response schemas.
- No N+1 query patterns: batch reads where multiple documents are needed in a single request.

### P3: Security at Every Layer

- Firebase JWT verification on every protected route, implemented once in a shared dependency, never bypassed.
- Role and resource-ownership checks enforced in FastAPI dependencies, never in frontend-only guards.
- Firestore Security Rules locked (`allow read, write: if false`) from Phase 0 and never relaxed.
- Service account credentials exist only on the backend, excluded from Git via `.gitignore` from the first commit.
- All user input validated through Pydantic models before reaching any business logic.
- HTTPS enforced on all deployed environments. No sensitive data in URL query parameters.
- No `localStorage` token storage; prefer HttpOnly cookies via Next.js Route Handlers or in-memory Firebase SDK token retrieval.

### P4: Strict Type Safety

- TypeScript `"strict": true` with zero `any` types across the entire frontend.
- Pydantic v2 models for every FastAPI request body, response body, and internal data transfer object.
- No untyped dictionaries passed between service functions; every return value has a defined schema.

### P5: Modular File Structure

- Every source file stays under 300 lines with a single responsibility.
- Backend: separate files for routers, services, schemas, dependencies, and configuration.
- Frontend: separate files for pages, components, hooks, API client, types, and utilities.
- Tests mirror the source structure: `tests/routers/`, `tests/services/` on backend; `__tests__/` co-located on frontend.

### P6: Testability from Day One

- Every service function is independently testable with injected Firestore client (no global state).
- Pytest fixtures provide authenticated test clients for each role (admin, lecturer, student).
- Frontend components receive data through props or hooks, never through direct global imports that block testing.
- No implementation phase merges without its corresponding test cases passing.

### P7: Mobile-First PWA Architecture

- Every layout and component is styled mobile-first: base CSS targets 375px viewports, with `min-width` media queries progressively enhancing for tablet (768px) and desktop (1024px+).
- Touch targets on all interactive elements (buttons, links, form inputs, table rows) maintain 44px minimum dimension.
- The application is a Progressive Web App: installable via manifest, offline-capable via service worker, and behaves like a native mobile app in standalone mode.
- Form inputs declare appropriate `inputmode` attributes (`email`, `numeric`, `tel`) to trigger correct mobile keyboards.
- Fixed UI elements (bottom tab bar, banners, modals) respect device safe areas via `env(safe-area-inset-*)` padding.
- Performance budget: app shell loads in under 2 seconds on 3G after initial install (service worker precaching).

---

## Project Directory Structure

The project uses a **split-root layout**: `frontend/` and `backend/` are independent root directories, each with their own `.gitignore`, `.env.example`, dependency files, and deployment configuration. There is no shared monorepo root. Firebase configuration files (`firestore.rules`, `firestore.indexes.json`) live inside `backend/` because the backend owns all Firestore access.

Established in Phase 0, extended incrementally. Every new file created in subsequent phases slots into this structure.

```
frontend/                            # Independent root (Next.js project)
+-- src/
|   +-- app/                         # Next.js 15 App Router pages
|   |   +-- (auth)/                  # Login route group
|   |   +-- admin/                   # Administrator dashboard routes
|   |   +-- lecturer/                # Lecturer dashboard routes
|   |   +-- student/                 # Student dashboard routes
|   |   +-- layout.tsx               # Root layout (Inter + Geist Mono fonts, ThemeProvider)
|   |   +-- page.tsx
|   |   +-- icon.svg                 # Next.js auto-generated favicon source
|   |   +-- globals.css              # ScanMark design tokens (CSS variables, light/dark)
|   +-- components/
|   |   +-- ui/                      # shadcn/ui primitives (Button, Input, Table, etc.)
|   |   +-- shared/                  # Cross-role reusable components
|   |   |   +-- StatusBadge.tsx      # Reusable status dot + text badge (all variants)
|   |   |   +-- Sidebar.tsx          # Collapsible sidebar (desktop) / bottom tabs (mobile)
|   |   |   +-- ThemeToggle.tsx      # Light/dark mode toggle
|   |   |   +-- Skeleton.tsx         # Skeleton loader for data-dependent screens
|   |   +-- admin/                   # Admin-specific components
|   |   +-- lecturer/                # Lecturer-specific components
|   |   +-- student/                 # Student-specific components
|   +-- hooks/                       # Reusable React hooks
|   |   +-- use-auth.ts
|   |   +-- use-barcode-scanner.ts
|   |   +-- use-benchmark.ts
|   |   +-- use-api.ts
|   +-- lib/
|   |   +-- api.ts                   # Single HTTP client (axios/fetch wrapper)
|   |   +-- firebase.ts              # Firebase client SDK init
|   |   +-- constants.ts             # Shared constants
|   |   +-- utils.ts                 # Shared utility functions
|   +-- types/                       # TypeScript interfaces mirroring Pydantic schemas
|   |   +-- user.ts
|   |   +-- student.ts
|   |   +-- lecturer.ts
|   |   +-- barcode.ts
|   |   +-- course.ts
|   |   +-- enrolment.ts
|   |   +-- session.ts
|   |   +-- attendance.ts
|   |   +-- api.ts                   # Request/response envelope types
|   +-- styles/
+-- public/
|   +-- logo.svg                     # ScanMark logo mark
|   +-- favicon.ico                  # ScanMark favicon
|   +-- favicon-16x16.png            # 16x16 favicon PNG
|   +-- favicon-32x32.png            # 32x32 favicon PNG
|   +-- android-chrome-192x192.png   # Android home screen icon (192x192)
|   +-- android-chrome-512x512.png   # Android splash / maskable icon (512x512)
|   +-- apple-touch-icon.png         # iOS home screen icon (180x180)
|   +-- manifest.json                # PWA Web App Manifest
|   +-- sw.js                        # Service worker (generated by @serwist/next)
+-- components.json                  # shadcn/ui configuration
+-- Dockerfile                       # Multi-stage build for Cloud Run deployment
+-- next.config.ts
+-- tailwind.config.ts               # ScanMark design tokens (colours, fonts, spacing)
+-- tsconfig.json
+-- package.json
+-- .gitignore                       # Excludes node_modules/, .next/, .env, .env.local
+-- .env.example                     # Template for NEXT_PUBLIC_* Firebase keys (no secrets)
+-- .env.local                       # Actual keys (never committed)

backend/                             # Independent root (FastAPI project)
+-- app/
|   +-- main.py                      # FastAPI app factory, CORS, lifespan
|   +-- config.py                    # Environment-based settings (Pydantic BaseSettings)
|   +-- constants.py                 # Centralised error codes and shared constants
|   +-- id_generator.py              # Reusable prefixed document ID generator
|   +-- dependencies.py              # Shared FastAPI dependencies (auth, role, ownership)
|   +-- firebase_admin.py            # Firebase Admin SDK init (micro-blog project)
|   +-- exceptions.py                # Custom exception classes and handlers
|   +-- routers/
|   |   +-- __init__.py
|   |   +-- health.py                # GET /api/health (Phase 0 baseline router)
|   |   +-- auth.py
|   |   +-- students.py
|   |   +-- lecturers.py
|   |   +-- barcodes.py
|   |   +-- courses.py
|   |   +-- enrolments.py
|   |   +-- sessions.py
|   |   +-- attendance.py
|   |   +-- reports.py
|   +-- services/                    # Business logic (Firestore operations)
|   |   +-- user_service.py
|   |   +-- student_service.py
|   |   +-- lecturer_service.py
|   |   +-- barcode_service.py
|   |   +-- course_service.py
|   |   +-- enrolment_service.py
|   |   +-- session_service.py
|   |   +-- attendance_service.py
|   |   +-- report_service.py
|   +-- schemas/                     # Pydantic v2 request/response models
|   |   +-- user.py
|   |   +-- student.py
|   |   +-- lecturer.py
|   |   +-- barcode.py
|   |   +-- course.py
|   |   +-- enrolment.py
|   |   +-- session.py
|   |   +-- attendance.py
|   |   +-- report.py
|   |   +-- common.py                # Shared error envelope, pagination, etc.
+-- scripts/
|   +-- seed_admin.py                # One-time admin provisioning CLI
+-- tests/
|   +-- conftest.py                  # Pytest fixtures (auth clients, Firebase emulator)
|   +-- routers/
|   +-- services/
+-- firestore.rules                  # Locked: allow read, write: if false
+-- firestore.indexes.json           # Composite indexes for all collections
+-- Dockerfile                       # Multi-stage build for Cloud Run deployment
+-- requirements.txt                 # Pinned (==) dependency versions
+-- pyproject.toml
+-- .gitignore                       # Excludes .env, __pycache__/, *.pyc, credentials.json, service account files
+-- .env.example                     # Template for backend env vars (no secrets)
+-- .env                             # Actual secrets (never committed)
```

---

## Phase 0: Project Scaffolding and Shared Infrastructure

**Goal:** Establish the split-root project skeleton (`frontend/` and `backend/` as independent roots), all shared utilities, type foundations, linting rules, testing infrastructure, and security boundaries before writing any feature code. This phase produces zero user-facing features but prevents every class of redundancy and security debt in later phases.

**Depends on:** Nothing (starting point).

### 0.1 Project Initialisation (Split-Root Layout)

- [x] Create `frontend/` and `backend/` as independent root directories (no shared monorepo root).
- [x] Initialise `frontend/` with Next.js 15 (App Router, React 19, TypeScript strict mode): `yarn create next-app frontend --typescript --app --tailwind`.
- [x] Verify `tsconfig.json` has `"strict": true` and `"noImplicitAny": true`.
- [x] Install and configure Tailwind CSS and shadcn/ui (with `@radix-ui/react-slot`, `class-variance-authority`, and `components.json`).
- [x] Initialise `backend/` with Python 3.11+ virtual environment.
- [x] Install core backend dependencies: `fastapi`, `uvicorn`, `pydantic`, `firebase-admin`, `python-barcode`, `Pillow`, `pytest`, `httpx`.
- [x] Create `backend/requirements.txt` with pinned (`==`) versions.
- [x] Create `frontend/.gitignore` (excludes `node_modules/`, `.next/`, `.env`, `.env.local`) and `backend/.gitignore` (excludes `.env`, `__pycache__/`, `*.pyc`, `credentials.json`, service account files).
- [x] Create `frontend/.env.example` (documents `NEXT_PUBLIC_*` Firebase keys) and `backend/.env.example` (documents all backend env vars). No actual secrets in either file.

### 0.2 Firebase Project and Security Lockdown

- [x] Create Firebase project (or confirm existing `micro-blog` project).
- [x] Enable Firebase Authentication (Email/Password provider).
- [x] Use the existing `scanmark-db` named Firestore database within the `micro-blog` Firebase project (`FIRESTORE_DATABASE=scanmark-db`). No dev/prod database splitting.
- [x] Deploy `backend/firestore.rules` with `match /{document=**} { allow read, write: if false; }`.
- [x] Create `backend/firestore.indexes.json` with all composite indexes required by PRD Table 6:
  - `students`: `(department, level)` (supports filtered student listing by department and academic level)
  - `barcodes`: `(student_id, is_active)`
  - `courses`: `(lecturer_id, academic_session)`
  - `enrolments`: `(course_id, is_active)`, `(student_id, is_active)`
  - `attendance_sessions`: `(course_id, status, start_time)`
  - `attendance_records`: `(course_id, student_id)`, `(session_id, recorded_at)`
  - Deploy indexes via `firebase deploy --only firestore:indexes` from the `backend/` directory. Indexes must be deployed before any phase that queries on those fields.
- [x] Generate Firebase Admin SDK service account key; store in `backend/.env` (never committed, covered by `backend/.gitignore`).
- [x] Configure Firebase client SDK keys in `frontend/.env.local` (public keys only, no service account).

### 0.3 Backend Shared Infrastructure

These files are written once and reused by every router and service in all subsequent phases. All paths are relative to `backend/`.

- [x] `app/config.py`: Pydantic `BaseSettings` loading `FIREBASE_PROJECT_ID`, `FIRESTORE_DATABASE`, `CORS_ORIGINS`, `ADMIN_EMAILS` (comma-separated), `ADMIN_PASSWORD` from environment variables. `CORS_ORIGINS` defaults to `["http://localhost:3000"]` in development; production value set to the Cloud Run frontend service URL.
- [x] `app/constants.py`: Centralised error code constants used across all services and matched by frontend toast handlers:
  - `DUPLICATE_ATTENDANCE = "DUPLICATE_ATTENDANCE"`
  - `REVOKED_BARCODE = "REVOKED_BARCODE"`
  - `SESSION_NOT_ACTIVE = "SESSION_NOT_ACTIVE"`
  - `STUDENT_NOT_ACTIVE = "STUDENT_NOT_ACTIVE"`
  - `NOT_ENROLLED = "NOT_ENROLLED"`
  - `INVALID_TRANSITION = "INVALID_TRANSITION"`
  - `DUPLICATE_MATRIC = "DUPLICATE_MATRIC"`
  - `DUPLICATE_STAFF_NUMBER = "DUPLICATE_STAFF_NUMBER"`
  - `DUPLICATE_ENROLMENT = "DUPLICATE_ENROLMENT"`
  - `DUPLICATE_COURSE = "DUPLICATE_COURSE"`
- [x] `app/firebase_admin.py`: Singleton Firebase Admin SDK initialisation using the `micro-blog` Firebase project. Returns `firestore.Client` configured for the `scanmark-db` database (`FIRESTORE_DATABASE` env var). All services receive the Firestore client through dependency injection, never through global import.
- [x] `app/dependencies.py`: Three reusable FastAPI dependency functions:
  - `get_current_user(token)`: Verifies Firebase ID token, extracts `uid` and `role` from custom claims, returns a `CurrentUser` dataclass. Returns HTTP 401 on missing/expired/invalid tokens.
  - `require_role(*roles)`: Factory returning a dependency that checks `current_user.role in roles`, raising HTTP 403 otherwise.
  - `require_active_user(current_user, db)`: Checks `users/{uid}.is_active == True`, raising HTTP 403 if deactivated.
- [x] `app/id_generator.py`: Reusable document ID generation utility. All prefixed IDs (`STU-`, `LEC-`, `CRS-`, `SES-`) use a consistent strategy: `{prefix}{uuid4_short}` where `uuid4_short` is the first 12 characters of a UUID4 hex string (yielding 2^48 unique values). This utility is called by every service that creates domain documents, ensuring uniform ID format across the codebase.
- [x] `app/exceptions.py`: Custom exception classes (`NotFoundError`, `ConflictError`, `ForbiddenError`) and a FastAPI exception handler that maps them to the uniform JSON error envelope `{"error_code": "...", "message": "..."}`. Each exception accepts an `error_code` parameter sourced from `constants.py`.
- [x] `app/schemas/common.py`: Shared Pydantic models: `ErrorResponse`, `PaginatedResponse`, `SuccessMessage`.
- [x] `app/main.py`: FastAPI app factory with CORS middleware (configured from `config.py`), exception handlers from `exceptions.py`, and router inclusion. Phase 0 baseline router: `health.router` (`GET /api/health`). Feature routers added incrementally per phase.

### 0.4 Frontend Shared Infrastructure

These files are written once and reused by every page and component in all subsequent phases. All paths are relative to `frontend/src/`.

- [x] `lib/firebase.ts`: Firebase client SDK initialisation (singleton pattern with `getFirebaseApp()` and `getFirebaseAuth()`).
- [x] `lib/api.ts`: Single HTTP client wrapper. Every API call flows through this module. It automatically attaches the Firebase ID token as `Authorization: Bearer <token>`, handles error response parsing into typed `ApiError` objects, and provides typed methods (`api.get<T>()`, `api.post<T>()`, `api.patch<T>()`, `api.delete<T>()`).
- [x] `lib/constants.ts`: Backend API base URL, role constants, route paths.
- [x] `lib/utils.ts`: Shared utilities (cn() for Tailwind class merging, and `formatTimestamp(isoString)` that converts UTC ISO-8601 timestamps to `Africa/Lagos` WAT (UTC+1) display format). **Data handling rule (PRD Table 6, note iii):** all timestamps are stored in Firestore as UTC (via `SERVER_TIMESTAMP`); the frontend renders every timestamp in `Africa/Lagos` timezone using this single utility. No component performs its own timezone conversion.
- [x] `types/api.ts`: `ApiErrorPayload` interface matching the backend error envelope. `ApiResponse<T>` generic wrapper. `PaginatedResponse<T>` and `SuccessMessage` types.
- [x] `hooks/use-auth.ts`: Authentication hook managing Firebase Auth state, token retrieval, role extraction, sign-in, sign-out, and automatic redirect based on role. Every protected page consumes this single hook.
- [x] `components/shared/`: `ErrorBanner`, `LoadingSpinner`, `ConfirmDialog`, `DataTable` (generic typed table component wrapping shadcn/ui Table).

### 0.4.3 Server State Management (TanStack Query)

**Architectural decision:** TanStack Query (React Query v5) is the sole state management solution for all server state. No Zustand, Redux, or additional client-state libraries. Auth state remains in `useAuth` (Firebase SDK). Every other data-fetching concern (students, lecturers, courses, sessions, attendance, reports) flows through TanStack Query from Phase 2 onward.

- [x] **Install `@tanstack/react-query`:** `yarn add @tanstack/react-query`. No devtools in production; devtools dependency is optional dev-only.
- [x] **`lib/query-client.ts`:** Singleton `QueryClient` factory with project-wide defaults:
  - `staleTime: 30_000` (30s; data considered fresh for 30 seconds, preventing redundant refetches on rapid navigation).
  - `gcTime: 5 * 60_000` (5 min; unused cache entries garbage-collected after 5 minutes).
  - `retry: 1` (one automatic retry on failure; avoids masking persistent errors).
  - `refetchOnWindowFocus: true` (PWA returning from background silently refreshes stale data).
  - `throwOnError: false` (errors handled via `onError` callbacks, not React error boundaries).
- [x] **`components/shared/Providers.tsx`:** Client component wrapping `QueryClientProvider` and `ThemeProvider`. Replaces the inline `ThemeProvider` in `app/layout.tsx` so the root layout stays a server component with zero client-side imports.
- [x] **`app/layout.tsx` update:** Replace inline `ThemeProvider` with `<Providers>` wrapper. The layout itself remains a server component.
- [x] **`components/shared/Toast.tsx` and `hooks/use-toast.ts`:** Minimal failure-only toast system matching ScanMark design tokens.
  - Renders in a fixed viewport position (bottom-right desktop, bottom-center mobile).
  - Variants: `error` (crimson left border, `#FEF2F2` background) and `warning` (amber left border, `#FFFBEB` background). No `success` variant exists: successful mutations are silent.
  - Auto-dismiss after 5 seconds with manual dismiss button.
  - `useToast()` hook returns `{ toast(opts), dismiss(id) }`. Consumed by optimistic mutation helpers.
  - ToastProvider mounted inside `Providers.tsx` so toasts render globally.
- [x] **`hooks/use-api.ts`:** Shared TanStack Query utilities consumed by all feature hooks from Phase 2 onward:
  - `queryKeys` factory object: centralised query key generators for every entity (`queryKeys.students.list(filters)`, `queryKeys.students.detail(id)`, etc.). Prevents key string drift across hooks.
  - `useOptimisticMutation<TData, TVariables>(opts)`: Generic mutation wrapper implementing the project-wide optimistic update contract:
    1. `onMutate`: snapshots the target query cache entry, applies the optimistic update function, returns the snapshot as rollback context.
    2. `onSuccess`: does nothing (no toast, no UI change; the optimistic state is already correct). Optionally invalidates related queries for background consistency.
    3. `onError`: reverts the cache to the snapshot, fires `useToast().toast({ variant: "error", message })` with the backend error message.
    4. `onSettled`: optionally invalidates queries to reconcile any server-side effects not captured by the optimistic function.
  - Type-safe: `TData` constrains the cache shape, `TVariables` constrains the mutation input. The optimistic updater function receives `(oldData: TData, variables: TVariables) => TData`.

**Design rules for state management (enforced from Phase 2 onward):**
- **Create (POST) operations** do NOT use optimistic updates (the server generates IDs, timestamps, and computed fields). They use standard `useMutation` with `onSuccess` cache invalidation and show a loading spinner during the request.
- **Update (PATCH) operations** use `useOptimisticMutation`: UI updates immediately; on failure, reverts and toasts.
- **Delete (DELETE) operations** use `useOptimisticMutation`: item removed from the list cache immediately; on failure, restores and toasts.
- **Read (GET) operations** use `useQuery` with server-side pagination, filtering, and sorting encoded in query keys. Skeleton loaders during initial fetch; stale-while-revalidate on subsequent visits.
- No raw `useState` + `useEffect` data-fetching patterns anywhere from Phase 2 onward.

### 0.4.1 ScanMark Design System and Brand Tokens

All design tokens are established in Phase 0 and enforced across every component and page. The design philosophy follows a "Linear meets institutional clarity" approach: calm, dense, precise, with colour reserved exclusively for status and meaning (PRD Section 10).

- [x] **Font installation:** Configure Inter (body) and Geist Mono (data) in `layout.tsx` using `next/font/google`. Set Inter as the default `--font-sans` and Geist Mono as `--font-mono` CSS variables.
- [x] **Tailwind CSS theme extension** in `tailwind.config.ts`:
  - Extend `colors` with ScanMark palette (PRD **Table 13**):
    - `navy: { DEFAULT: '#0F172A', 800: '#1E293B', 700: '#334155' }`
    - `success: { DEFAULT: '#10B981', light: '#ECFDF5' }`
    - `warning: { DEFAULT: '#F59E0B', light: '#FFFBEB' }`
    - `destructive: { DEFAULT: '#EF4444', light: '#FEF2F2' }`
  - Extend `fontFamily` with `sans: ['Inter', ...defaultTheme.fontFamily.sans]` and `mono: ['Geist Mono', ...defaultTheme.fontFamily.mono]`.
  - Extend `spacing` to enforce 8px grid increments.
  - Set `borderRadius` default to `8px`.
- [x] **shadcn/ui CSS variable overrides** in `globals.css`:
  - Map `--background`, `--foreground`, `--card`, `--border`, `--primary`, `--destructive`, `--muted`, `--accent` to ScanMark palette values for both `:root` (light) and `.dark` (dark mode).
  - Set `--radius` to `0.5rem` (8px).
- [x] **Dark mode support:** Installed `next-themes` with `attribute="class"` and `defaultTheme="system"`. Theme toggle component at `components/shared/ThemeToggle.tsx`.
- [x] **Skeleton loaders:** Reusable `Skeleton` component at `components/shared/Skeleton.tsx` matching shadcn/ui pattern. All data-dependent screens use skeleton loaders (not spinners) during initial data fetch. Spinners are reserved only for in-flight mutations (form submissions, scan requests).
- [x] **Status badge component** (`components/shared/StatusBadge.tsx`): Reusable badge rendering dot + text on a coloured pill background. Variants: `present` (emerald), `absent` (crimson), `late` (amber), `duplicate` (amber), `active` (emerald), `closed` (slate), `cancelled` (crimson), `scheduled` (blue). Every status indicator in the system uses this single component.
- [x] **ScanMark logo and favicon:** `public/logo.svg` (logo mark), `public/favicon.ico` (16x16 Deep Navy), and `src/app/icon.svg` (Next.js auto-favicon). The login page and sidebar header both render the logo mark. The page title is set to "ScanMark" in `app/layout.tsx` metadata.

**Design rules enforced from Phase 0 onward (PRD Section 10):**
- Cards use 1px border and 8px radius. No `box-shadow` (or `shadow-sm` at most).
- Tables use 40 to 48px row height, hover highlight (`#F9FAFB`), sticky headers, no alternating row colours.
- Buttons: 36px height desktop, 44px minimum mobile. Primary buttons use Deep Navy fill with white text.
- All matric numbers, barcode IDs, and timestamps render in Geist Mono.
- Negative letter-spacing at display sizes (24px and above): -0.96px at 24px, -1.28px at 32px.
- Navigation: collapsible sidebar on desktop (240px expanded, 64px rail), bottom tab bar on mobile (below 768px).

### 0.4.2 Progressive Web App (PWA) Configuration

All PWA infrastructure is established in Phase 0 so that every subsequent phase benefits from installability, caching, and mobile-native behaviour from the start.

- [x] **Web App Manifest (`public/manifest.json`):** Populate the existing `site.webmanifest` (rename to `manifest.json`) with ScanMark brand values:
  - `name`: "ScanMark: Barcode Attendance"
  - `short_name`: "ScanMark"
  - `description`: "Student Attendance Monitoring System Using Code 128 Barcode Technology"
  - `start_url`: "/"
  - `display`: "standalone"
  - `orientation`: "portrait"
  - `theme_color`: "#0F172A" (Deep Navy)
  - `background_color`: "#FAFAFA"
  - `scope`: "/"
  - `icons`: reference existing `android-chrome-192x192.png` (192x192, purpose: "any"), `android-chrome-512x512.png` (512x512, purpose: "any maskable"), and `apple-touch-icon.png` (180x180).
- [x] **Install `@serwist/next`** (service worker framework for Next.js):
  - `yarn add @serwist/next` and `yarn add -D serwist`
  - Configure `next.config.ts` to wrap the Next.js config with `withSerwist()`, enabling service worker generation with precaching of the app shell (HTML, CSS, JS bundles).
  - Create `app/sw.ts` (service worker source) with Serwist defaults: precache manifest injection, runtime caching for Google Fonts (cache-first, 365 days), static assets (cache-first, 30 days), and API routes (network-first).
- [x] **PWA meta tags in `app/layout.tsx`:** Add the following to the `<head>` via Next.js `metadata` export:
  - `<meta name="theme-color" content="#0F172A">`
  - `<meta name="apple-mobile-web-app-capable" content="yes">`
  - `<meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">`
  - `<meta name="apple-mobile-web-app-title" content="ScanMark">`
  - `<link rel="apple-touch-icon" href="/apple-touch-icon.png">`
  - `<link rel="manifest" href="/manifest.json">`
  - Update viewport meta to include `viewport-fit=cover` for notched device safe areas.
- [x] **Offline indicator component** (`components/shared/OfflineIndicator.tsx`):
  - Listens to `navigator.onLine` and `online`/`offline` window events.
  - Renders a persistent amber banner ("You are offline. Data may not be current.") with wifi-off icon when offline.
  - Auto-dismisses on reconnection.
  - Mounted in `app/layout.tsx` so it appears globally across all pages.
- [x] **Mobile-first CSS baseline:** Verify all existing components (Sidebar, StatusBadge, DataTable, ErrorBanner, LoadingSpinner, ConfirmDialog) use mobile-first responsive classes (base styles for mobile, `md:` prefix for desktop enhancements). Audit and fix any desktop-first patterns.

### 0.5 Testing Infrastructure

- [x] Backend `tests/conftest.py`: Pytest fixtures providing:
  - A mock Firestore client (`mock_db` via `MagicMock`).
  - `admin_client`, `lecturer_client`, `student_client`: authenticated `TestClient` instances with dependency overrides for each role.
  - Database cleanup fixtures (teardown after each test module).
- [x] Frontend: Vitest configured (`vitest.config.ts`) with `jsdom` environment, `globals: true`, `@testing-library/jest-dom` setup, and `@testing-library/react`.
- [x] Trivial passing tests on each side: backend `tests/test_phase0.py` (health check, error codes, ID generator); frontend `components/shared/__tests__/StatusBadge.test.tsx`.

### Phase 0 Exit Criteria

- [x] `yarn dev` starts the Next.js frontend without errors (run from `frontend/`).
- [x] `uvicorn app.main:app --reload` starts the FastAPI backend without errors (run from `backend/`).
- [x] `GET /docs` returns the FastAPI Swagger UI.
- [x] `GET /api/health` returns 200 OK (baseline router).
- [x] Firestore rules reject all direct client read/write attempts (`backend/firestore.rules`).
- [x] `pytest` runs and passes (run from `backend/`).
- [x] All shared utilities importable without circular dependencies.
- [x] `backend/firestore.indexes.json` contains all 8 composite indexes (deployed separately via `firebase deploy`).
- [x] `constants.py` importable with all error codes defined.
- [x] `id_generator.py` generates correctly prefixed unique IDs.
- [x] ScanMark design tokens (colours, typography, spacing) render correctly in Tailwind and shadcn/ui components.
- [x] Dark mode toggle switches between light and dark themes without layout shift.
- [x] Sidebar navigation renders on desktop; bottom tab bar renders on mobile viewport (below 768px).
- [x] `StatusBadge` component renders all variants (present, absent, active, closed, cancelled, scheduled) with correct colours.
- [x] Logo and favicon display on login page and sidebar header.
- [x] `manifest.json` contains all required fields (name, icons, display, theme_color, background_color).
- [x] Service worker registers successfully on page load (`@serwist/next` configured).
- [x] Application passes Chrome Lighthouse PWA audit (installable, service worker registered, manifest valid).
- [x] PWA meta tags render in page source (theme-color, apple-mobile-web-app-capable, apple-touch-icon).
- [x] Offline indicator banner appears when network is disconnected and dismisses on reconnection.
- [x] Application is installable via "Add to Home Screen" on Android Chrome.
- [x] On iOS Safari, "Add to Home Screen" produces a standalone app with ScanMark icon and splash screen.
- [x] `QueryClientProvider` wraps the app; TanStack Query DevTools render in development only.
- [x] `useToast()` hook triggers failure toasts; no success toasts fire.
- [x] `useOptimisticMutation` helper snapshots, updates, and reverts cache correctly (unit-testable in Phase 2+).
- [x] `queryKeys` factory exports centralised key generators for all planned entities.

**PRD Requirements Addressed:** Foundation for all FRs. Security lockdown (Section 5.3, 5.4 controls 3-4). Engineering standards (Section 5.3). Mobile-first design philosophy (Section 5.3.1). Brand identity and design system (Section 10). Progressive Web App infrastructure (Section 11). Server state management (P2: Performance and Speed).

---

## Phase 1: Authentication and Core User Model

**Goal:** Implement Firebase Authentication sign-in, JWT verification middleware, role-based routing, and the `users` collection. After this phase, the system can authenticate users and enforce role gates.

**Depends on:** Phase 0 (shared dependencies, Firebase setup).

### 1.1 Backend: Authentication Routes and User Service

- [x] `app/schemas/user.py`: Pydantic models for `UserProfile` (response), `UserCreate` (internal).
- [x] `app/services/user_service.py`:
  - `get_user_by_uid(db, uid)`: Direct document read on `users/{uid}`.
  - `create_user(db, uid, data)`: Write to `users/{uid}` with `role`, `full_name`, `email`, `is_active=True`, `created_at=SERVER_TIMESTAMP`.
- [x] `app/routers/auth.py`:
  - `GET /api/users/me`: Returns current user profile from Firestore (uses `get_current_user` dependency from Phase 0).
- [x] Register auth router in `app/main.py`.

### 1.2 Backend: Admin Seed Script

- [x] `scripts/seed_admin.py`:
  - Reads `ADMIN_EMAILS` (comma-separated) and `ADMIN_PASSWORD` from environment variables. Two initial admin accounts: `todak2000@gmail.com` and `estherolagunju2000@gmail.com`.
  - Iterates over each email: creates Firebase Auth user via Admin SDK, sets custom claim `{"role": "admin"}`, writes `users/{uid}` document.
  - Idempotent: skips any admin that already exists.

### 1.3 Frontend: Auth Token Strategy and Login

**Architectural decision (PRD Section 5.3):** This implementation uses the **Next.js Route Handler BFF (Backend-for-Frontend) pattern** for token management:
- On login, the frontend calls a Next.js Route Handler (`/api/auth/login`) that receives the Firebase ID token, sets it as an HttpOnly, Secure, SameSite=Lax cookie, and returns the user profile.
- On subsequent API calls, `lib/api.ts` sends requests through Next.js Route Handlers that read the cookie and forward the Bearer token to FastAPI. This keeps the token out of JavaScript memory and `localStorage` entirely.
- Alternative (simpler, acceptable for this project scope): use Firebase client SDK `getIdToken()` in-memory and attach it directly as a Bearer header from `lib/api.ts`. The token never touches `localStorage` or `sessionStorage`. This approach is simpler to implement and adequate for a thesis project where the deployment is controlled.
- **Choose one approach and apply it consistently.** Do not mix patterns.

- [x] `types/user.ts`: TypeScript interfaces mirroring `UserProfile` schema.
- [x] `app/(auth)/login/page.tsx`: ScanMark login page. Centered single-purpose layout: logo mark, "ScanMark" title (24px, semibold, Deep Navy), subtitle "Code 128 Barcode Attendance" (14px, secondary), email input, password input, "Sign In" primary button (Deep Navy fill), and "Forgot password?" link. No decorative elements, no hero images. Uses Firebase client SDK `signInWithEmailAndPassword`. On success, retrieves ID token and calls `GET /api/users/me` to confirm role, then redirects to role-specific dashboard.
- [x] `app/admin/layout.tsx`: Protected layout consuming `useAuth` hook; redirects to login if unauthenticated or non-admin role.
- [x] `app/lecturer/layout.tsx`: Same pattern for lecturer role.
- [x] `app/student/layout.tsx`: Same pattern for student role.
- [x] Placeholder dashboard pages for each role (content added in later phases).

### 1.4 Frontend: TanStack Query Integration for Auth

- [x] `hooks/use-current-user.ts`: TanStack Query wrapper for `GET /api/users/me`. Returns typed `UserProfile` from cache when available. Query is `enabled` only when Firebase Auth reports an authenticated user (avoids 401 on cold load). Stale time matches session duration. This hook is consumed by any component needing the Firestore user profile (as distinct from the Firebase Auth `User` object in `useAuth`).

### Phase 1 Exit Criteria

- [x] **TC01 passes:** Valid login for each role routes to correct dashboard.
- [x] **TC02 passes:** Invalid password returns 401; deactivated user returns 403.
- [x] **TC13 passes:** Unauthenticated requests to `/api/users/me` return 401.
- [x] Admin seed script creates a working admin account.
- [x] `useAuth` hook correctly extracts role and manages auth state.
- [x] `useCurrentUser` returns cached user profile after login without redundant network requests.

**PRD Requirements Addressed:** FR01, FR15 (partial). PRD Sections 4.1 (partial), 5.4 controls 1-2.

---

## Phase 2: Student and Lecturer Account Management

**Goal:** Admin can create, view, update, and deactivate student and lecturer accounts. Firebase Auth accounts and Firestore domain records are provisioned atomically. Reusable CRUD patterns established here are extended in later phases.

**Depends on:** Phase 1 (authentication, admin role, user service).

### 2.1 Backend: Student Service, Schemas, and Router

- [x] `app/schemas/student.py`: `StudentCreate` (request), `StudentResponse`, `StudentUpdate`, `StudentListQuery` (query params with `department`, `level`, `q` filters).
- [x] `app/services/student_service.py`:
  - `create_student(db, data)`: Checks `matric_number` uniqueness, creates Firebase Auth account with temporary 12-char password, sets custom claim `{"role": "student"}`, batch-writes `users/{uid}` and `students/STU-{id}` atomically, returns `temp_password`. Accepts optional `issue_barcode` boolean parameter (PRD Table 7): when `True` and when `barcode_service` is available (Phase 3), calls `barcode_service.issue_barcode()` within the same batch write so the student is provisioned with an active Code 128 barcode in a single request. When `False` or omitted, the student is created without a barcode (barcode can be issued separately via `POST /api/students/{id}/barcode` in Phase 3). **Implementation note:** During Phase 2, stub the `issue_barcode` parameter acceptance in the schema but skip the barcode call (log a warning or silently ignore). In Phase 3, wire `barcode_service.issue_barcode()` into `create_student` so the parameter becomes functional. This avoids a circular import between Phase 2 and Phase 3.
  - `list_students(db, filters)`: Paginated query with optional department/level/search filters.
  - `get_student(db, student_id)`: Direct document read.
  - `update_student(db, student_id, data)`: Updates Firestore fields; if `is_active` changes, syncs `disabled` state in Firebase Auth.
- [x] `app/routers/students.py`:
  - `POST /api/students` (Admin): Provisions student, returns `temp_password`.
  - `GET /api/students` (Admin, Lecturer): Lists with filters.
  - `PATCH /api/students/{id}` (Admin): Updates metadata or toggles active status.
- [x] Register students router in `app/main.py`.

### 2.2 Backend: Lecturer Service, Schemas, and Router

- [x] `app/schemas/lecturer.py`: Same pattern as student schemas.
- [x] `app/services/lecturer_service.py`: Same CRUD pattern as student service (uses `staff_number` uniqueness instead of `matric_number`).
- [x] `app/routers/lecturers.py`:
  - `POST /api/lecturers` (Admin).
  - `GET /api/lecturers` (Admin, Lecturer).
  - `GET /api/lecturers/{id}` (Admin).
  - `PATCH /api/lecturers/{id}` (Admin).
- [x] Register lecturers router in `app/main.py`.

### 2.3 Frontend: Admin Dashboard, Student and Lecturer Management

- [x] `components/shared/CopyablePasswordDialog.tsx`: Reusable modal that displays a temporary password with a copy button. Used by both student and lecturer creation flows.
- [x] `components/admin/StudentManagement.tsx`: DataTable listing students with search/filter, "Create Student" button triggering a form modal, row actions for edit/deactivate.
- [x] `components/admin/LecturerManagement.tsx`: Same pattern as student management.
- [x] `app/admin/page.tsx`: ScanMark Admin dashboard. Top row: 4 KPI stat cards (quarter-width) showing Total Students, Total Lecturers, Active Courses, and Average AP (each with metric number in Geist Mono 32px bold and secondary label in Inter 14px). Below: recent activity table with minimal columns (Name, Matric No. in monospace, Action, Time). All stat cards use 1px border, 8px radius, 16px padding, white surface on `#FAFAFA` canvas (PRD **Table 15** spacing tokens). Navigation via collapsible sidebar.
- [x] `app/admin/students/page.tsx`: Page mounting `StudentManagement`.
- [x] `app/admin/lecturers/page.tsx`: Page mounting `LecturerManagement`.
- [x] `types/student.ts`, `types/lecturer.ts`: TypeScript interfaces mirroring Pydantic schemas.

### Phase 2 Exit Criteria

- [x] **TC03 passes:** Admin provisions student and lecturer; Firebase Auth account and Firestore profile both exist.
- [x] Duplicate `matric_number` returns 409.
- [x] Duplicate `staff_number` returns 409.
- [x] Deactivating a user syncs `disabled=True` in Firebase Auth and `is_active=False` in Firestore.
- [x] Non-admin roles receive 403 on all creation/update endpoints.
- [x] `CopyablePasswordDialog` works for both student and lecturer creation (reusability verified).

**PRD Requirements Addressed:** FR02, FR03, FR15. PRD Sections 4.1, 7 (student/lecturer endpoints).

---

## Phase 3: Code 128 Barcode Generation and Management

**Goal:** Admin can issue, view, revoke, and reissue unique Code 128 barcodes for students. Revocation atomically invalidates the old token and updates the student's `active_barcode_id`. Student can view and download their active barcode.

**Depends on:** Phase 2 (student records exist in Firestore).

### 3.1 Backend: Barcode Service, Schemas, and Router

- [x] `app/schemas/barcode.py`: `BarcodeResponse`, `BarcodeMetaResponse`.
- [x] `app/services/barcode_service.py`:
  - `generate_barcode_token()`: Generates 11-character opaque token (`ST-` prefix + 8 cryptographically random characters from 32-char alphabet excluding `0/O/1/I`). Verifies global uniqueness against `barcodes` collection before returning.
  - `issue_barcode(db, student_id, issued_by)`: If student has an active barcode, revokes it first (sets `is_active=False`, `revoked_at=SERVER_TIMESTAMP`). Generates new token, writes `barcodes/{token}`, updates `students/{id}.active_barcode_id`. All writes in a single batch.
  - `revoke_barcode(db, student_id)`: Sets active barcode `is_active=False`, clears `students/{id}.active_barcode_id`.
  - `render_barcode_image(barcode_id, format)`: Uses `python-barcode` (Code 128B) + Pillow to render PNG or SVG. Returns bytes and content type. Verifies barcode `is_active` before rendering.
  - `get_barcode_meta(db, barcode_id)`: Returns barcode metadata as JSON.
- [x] `app/routers/barcodes.py`:
  - `POST /api/students/{id}/barcode` (Admin): Issues or reissues barcode.
  - `DELETE /api/students/{id}/barcode` (Admin): Revokes without reissuing.
  - `GET /api/students/{id}/barcode` (Admin, Self): Returns JSON meta, or streams PNG/SVG based on `?format=` query parameter.
- [x] Register barcodes router in `app/main.py`.

### 3.2 Frontend: Barcode Management UI

- [x] `components/admin/BarcodeActions.tsx`: Issue/Revoke/Reissue buttons integrated into the student management table row actions.
- [x] `components/shared/BarcodeCard.tsx`: Reusable component displaying the Code 128 barcode image with student name, matric number, and Download PNG / Print buttons. Used in both admin view and student dashboard.
- [x] `app/admin/students/[id]/barcode/page.tsx`: Admin barcode management view.

### Phase 3 Exit Criteria

- [x] **TC04 passes:** Unique Code 128 barcode created; old token marked revoked on reissuance.
- [ ] Generated barcode scans correctly with a USB reader and browser camera (manual verification).
- [x] Revoked barcode returns appropriate error when accessed via API.
- [x] `render_barcode_image` produces valid ISO/IEC 15417 Code 128B output with proper quiet zones.
- [x] Student's `active_barcode_id` updates atomically with barcode writes.
- [x] `BarcodeCard` component renders identically in admin and student contexts (reusability verified).

**PRD Requirements Addressed:** FR04. PRD Section 4 (FR04 acceptance criteria), Section 7 (barcode endpoints).

---

## Phase 4: Course and Enrolment Management

**Goal:** Admin can create courses with assigned lecturers, enrol students individually or via bulk CSV, and toggle enrolment status. Deterministic enrolment document IDs prevent duplicates.

**Depends on:** Phase 2 (students and lecturers exist), Phase 3 (optional, barcodes not required for enrolment).

### 4.1 Backend: Course Service, Schemas, and Router

- [x] `app/schemas/course.py`: `CourseCreate`, `CourseResponse`, `CourseListQuery`.
- [x] `app/services/course_service.py`:
  - `create_course(db, data)`: Validates unique composite `(course_code, semester, academic_session)`. Validates `lecturer_id` references an active lecturer. Writes `courses/CRS-{id}`.
  - `list_courses(db, filters, current_user)`: Admin sees all; lecturer sees only assigned courses (filtered by `lecturer_id`).
  - `get_course(db, course_id)`: Direct document read.
- [x] `app/routers/courses.py`:
  - `POST /api/courses` (Admin).
  - `GET /api/courses` (Admin, Lecturer): Lecturer sees assigned only.

### 4.2 Backend: Enrolment Service, Schemas, and Router

- [x] `app/schemas/enrolment.py`: `EnrolmentCreate`, `EnrolmentResponse`, `BulkEnrolmentResult`.
- [x] `app/services/enrolment_service.py`:
  - `enrol_student(db, student_id, course_id)`: Writes `enrolments/{course_id}_{student_id}` with deterministic ID. Sets `enrolled_at = SERVER_TIMESTAMP` (critical: the AP formula in Phase 7 uses `enrolled_at` to filter eligible sessions, so this field must be set accurately at enrolment time). `AlreadyExists` returns 409.
  - `bulk_enrol(db, course_id, csv_file)`: Parses CSV (expects `matric_number` header column), resolves each to `student_id`, calls `enrol_student` per row, collects successes and failures into `BulkEnrolmentResult`.
  - `list_enrolments(db, filters)`: By course or by student.
  - `update_enrolment(db, enrolment_id, is_active)`: Toggles enrolment status.
- [x] `app/routers/enrolments.py`:
  - `POST /api/enrolments` (Admin).
  - `POST /api/enrolments/bulk` (Admin): CSV file upload.
  - `GET /api/enrolments` (Admin, Lecturer): **Lecturer access is scoped to assigned courses only** (PRD Table 3: "Read Course Roster Only"). The router injects `current_user`; if role is `lecturer`, the query filters by courses where `lecturer_id == current_user.uid`. A lecturer requesting enrolments for an unassigned course receives 403.
  - `PATCH /api/enrolments/{id}` (Admin): Toggle `is_active`.

### 4.3 Frontend: Course and Enrolment Management UI

- [x] `types/course.ts`, `types/enrolment.ts`: TypeScript interfaces.
- [x] `components/admin/CourseManagement.tsx`: DataTable with course listing, create form, lecturer assignment dropdown (populated from `GET /api/lecturers`).
- [x] `components/admin/EnrolmentManagement.tsx`: Student enrolment UI with individual enrolment form and bulk CSV upload dropzone.
- [x] `app/admin/courses/page.tsx`, `app/admin/enrolments/page.tsx`.

### Phase 4 Exit Criteria

- [x] **TC05 passes:** Course saved with unique composite key; deterministic enrolment document written.
- [x] Duplicate enrolment returns 409.
- [x] Bulk CSV upload enrols valid students and reports per-row errors.
- [x] Lecturer dropdown populates from API (reuses `GET /api/lecturers`).
- [x] Non-admin roles cannot create courses or enrolments (403).
- [x] Lecturer sees only assigned courses.

**PRD Requirements Addressed:** FR05, FR06. PRD Section 7 (course/enrolment endpoints).

---

## Phase 5: Attendance Session Lifecycle

**Goal:** Lecturers can create, activate, close, and cancel attendance sessions with enforced state transitions and time-window validation. This phase builds the session infrastructure that the live scanner depends on.

**Depends on:** Phase 4 (courses with assigned lecturers exist).

### 5.1 Backend: Session Service, Schemas, and Router

- [x] `app/schemas/session.py`: `SessionCreate`, `SessionResponse`, `SessionStatusUpdate`.
- [x] `app/services/session_service.py`:
  - `create_session(db, data, lecturer_uid)`: Validates lecturer owns the course. Validates `start_time < end_time`. Writes `attendance_sessions/SES-{id}` with `status="scheduled"`.
  - `list_sessions(db, course_id, current_user)`: Filtered by course; lecturer sees only owned courses' sessions.
  - `update_session_status(db, session_id, new_status, current_user)`: Enforces valid transitions only: `scheduled -> active`, `active -> closed`, `scheduled -> cancelled`, `active -> cancelled`. Validates caller is assigned lecturer or admin. Returns 409 on invalid transitions.
- [x] `app/routers/sessions.py`:
  - `POST /api/sessions` (Lecturer, Admin): Body includes `course_id`, `title`, `start_time`, `end_time`.
  - `GET /api/sessions` (Lecturer, Admin): `?course_id=` (required) and `?status=` (optional) query filters. Returns sessions for the specified course.
  - `PATCH /api/sessions/{id}/status` (Assigned Lecturer, Admin): Body includes `status` (`active | closed | cancelled`). State transition.

### 5.2 Frontend: Session Management UI

- [x] `types/session.ts`: TypeScript interfaces.
- [x] `components/lecturer/SessionManagement.tsx`: Session list with `StatusBadge` components for session states (scheduled/active/closed/cancelled), create session form (course dropdown, title, start/end time), status transition buttons (Activate, Close, Cancel) with `ConfirmDialog`. Session status uses the ScanMark colour system: active = emerald, closed = slate, cancelled = crimson, scheduled = blue.
- [x] `app/lecturer/page.tsx`: ScanMark Lecturer dashboard. Top row: stat cards (Assigned Courses, Active Sessions, Today's Attendance Rate with micro-sparkline). Navigation via sidebar with Scan Attendance as a prominent item. All cards follow ScanMark design tokens (1px border, 8px radius, Geist Mono for metrics).
- [x] `app/lecturer/sessions/page.tsx`.
- [x] Admin session view (read-only or full control based on RBAC).

### Phase 5 Exit Criteria

- [x] **TC06 passes:** Lecturer creates, activates, and closes session cleanly.
- [x] Invalid state transitions (e.g., `closed -> active`) return 409.
- [x] `start_time < end_time` validation enforced.
- [x] Lecturer cannot create sessions for unassigned courses (403).
- [x] **TC14 passes:** Lecturer targeting unassigned course returns 403.

**PRD Requirements Addressed:** FR07, FR15. PRD Section 7 (session endpoints).

---

## Phase 6: Live Barcode Scanning and Attendance Recording

**Goal:** The core attendance workflow: lecturer scans a student barcode (USB or camera), FastAPI validates the full chain (JWT, role, session ownership, session active/time window, barcode active, student active, enrolment active), writes an atomic attendance record, and returns visual confirmation. This is the most complex and highest-risk phase.

**Depends on:** Phases 1-5 (all prerequisite data: users, students, barcodes, courses, enrolments, sessions).

### 6.1 Backend: Attendance Service and Scan Validation Pipeline

- [x] `app/schemas/attendance.py`: `ScanRequest` (`barcode_id`, `session_id`), `ScanResponse` (status, message, record_id, student details, course_code, recorded_at), conflict-specific error codes.
- [x] `app/services/attendance_service.py`:
  - `validate_and_record_scan(db, barcode_id, session_id, lecturer_uid)`: Implements the 10-step validation algorithm from thesis Section 3.7 / PRD Section 7.2:
    1. Verify JWT (already done by dependency).
    2. Confirm role is lecturer (already done by dependency).
    3. Read `attendance_sessions/{session_id}`: reject 404 if missing, 403 if not owned by caller, 409 if status != active or current time outside `[start_time, end_time]`.
    4. Read `barcodes/{barcode_id}`: reject 404 if missing, 409 if `is_active == False` (error_code: `REVOKED_BARCODE`).
    5. Read `students/{barcode.student_id}`: reject 403 if `is_active == False`.
    6. Read `enrolments/{session.course_id}_{barcode.student_id}`: reject 403 if missing or `is_active == False`.
    7. Construct deterministic key: `{session_id}_{student_id}`.
    8. Call `doc_ref.create()` on `attendance_records/{key}` with all required fields: `record_id`, `student_id`, `course_id` (from session), `session_id`, `barcode_id`, `recorded_by` (lecturer uid from token), `recorded_at = SERVER_TIMESTAMP`, `status = "present"`.
    9. If `AlreadyExists`: return 409 with `DUPLICATE_ATTENDANCE`.
    10. Return 201 with `student_id`, `full_name`, `matric_number`, `course_code`, `recorded_at`.
  - All reads use direct document ID lookups (O(1), no collection scans).
- [x] `app/routers/attendance.py`:
  - `POST /api/attendance/scan` (Assigned Lecturer, Admin with override). **PRD Table 3 note:** Admin has "Optional Override (Disabled by Default)" for scanning. Implementation: the `require_role` dependency accepts both `lecturer` and `admin` roles, but the validation step 3 (session ownership check) is skipped for admin role only. This override is disabled by default via a config flag (`ADMIN_SCAN_OVERRIDE_ENABLED = False` in `config.py`) and enabled only during testing or exceptional circumstances.

### 6.2 Frontend: USB Keyboard-Wedge Listener (Reusable Hook)

- [x] `hooks/use-barcode-scanner.ts`:
  - Listens for rapid keypress bursts ending in `Enter` (characteristic of USB keyboard-wedge scanners).
  - 300ms debounce window: collects characters, fires callback with assembled barcode string on `Enter`.
  - Returns `{ lastScannedBarcode, isListening, clearLastScan }`.
  - Reusable across scanner page and benchmark mode.

### 6.3 Frontend: Camera Scanner (Reusable Hook)

- [x] `hooks/use-camera-scanner.ts`:
  - Wraps `@zxing/browser` `BrowserMultiFormatReader` restricted to `BarcodeFormat.CODE_128` only.
  - Returns `{ startCamera, stopCamera, lastScannedBarcode, isScanning, error }`.
  - Handles camera permissions, stream lifecycle, and error states.
  - Reusable across scanner page and benchmark mode.

### 6.4 Frontend: Live Scanner Page

- [x] `components/lecturer/LiveScanner.tsx`: **The crown jewel of ScanMark.** This screen must feel instant (<100ms for UI state transitions, independent of API response time).
  - **Layout:** Course selector dropdown and session selector dropdown at top. Large centered scan area below (dashed border, subtle `#F1F5F9` background). Tab toggle between USB (default, radio dot) and Camera.
  - Consumes `use-barcode-scanner` and `use-camera-scanner` hooks.
  - On scan: calls `POST /api/attendance/scan` via `lib/api.ts`.
  - **Scan confirmation banners (PRD Section 10.6):** Full-width banners positioned between scan input and running attendance table, using 4px coloured left border:
    - 201: `#ECFDF5` background, `#10B981` text, checkmark icon, student `full_name`, `matric_number` (Geist Mono), timestamp, running session headcount. Auto-dismiss after 5s.
    - 409 `DUPLICATE_ATTENDANCE`: `#FFFBEB` background, `#F59E0B` text, alert icon. Auto-dismiss after 5s.
    - 409 `REVOKED_BARCODE` / `SESSION_NOT_ACTIVE`: `#FEF2F2` background, `#EF4444` text, x-circle icon. Persists until dismissed.
    - 403/404: `#FEF2F2` background, `#EF4444` text with reason. Persists until dismissed.
    - Network timeout (status 0): `#FEF2F2` background, wifi-off icon, "Connection lost. Retry scan." Persists until dismissed.
  - **Pessimistic UX (PRD Section 4.2):** Loading state (skeleton, not spinner) while request is in flight. 300ms debounce on identical barcode submissions. Optional short audio cues per status.
  - **Running headcount:** `14 / 42 students checked in` displayed below scan area, with real-time results table building downward (40px row height, hover highlight, matric numbers in Geist Mono).
  - **Mobile scanner layout (below 768px):** Camera scanner view fills the full viewport height minus the bottom tab bar. The camera toggle and session selector move to a compact top bar. The scan confirmation banner slides in from the top as a toast notification with 4px coloured left border (matching PRD Section 10.6 colours). The running headcount displays as a floating pill at the bottom of the camera view.
  - **Touch-optimised controls:** Camera shutter/toggle button is 56px minimum, positioned in the bottom third of the screen for thumb reach. USB/Camera mode toggle uses segmented control (not tabs) for easier thumb switching.
  - **Haptic feedback:** On devices supporting the Vibration API, trigger `navigator.vibrate(50)` on successful scan (201) and `navigator.vibrate([100, 50, 100])` on error (409/403/404).
- [x] `app/lecturer/scan/page.tsx`: Page mounting `LiveScanner` with session selector.

### Phase 6 Exit Criteria

- [x] **TC07 passes:** Valid barcode scan during active session returns 201; record persisted; name and matric displayed.
- [x] **TC08 passes:** Unregistered barcode returns 404; zero records written.
- [x] **TC09 passes:** Revoked barcode returns 409; zero records written.
- [x] **TC10 passes:** Repeated scan in same session returns 409; initial timestamp preserved.
- [x] **TC11 passes:** Unenrolled or deactivated student returns 403; zero records written.
- [x] **TC12 passes:** Scan targeting scheduled/closed/cancelled session returns 409.
- [x] **TC18 passes:** Network interruption shows error alert; zero false green confirmations.
- [x] USB scanner correctly captures barcode string from keyboard-wedge input.
- [x] Camera scanner decodes Code 128 barcodes from browser camera feed.
- [x] All Firestore reads on the scan path use O(1) document lookups.

**PRD Requirements Addressed:** FR08, FR09, FR10, FR11, FR12. PRD Sections 4.2, 5.2, 7.1, 7.2.

---

## Phase 7: Reporting, CSV Export, and Student Portal

**Goal:** Automated attendance percentage computation, course reports with CSV export for lecturers, and read-only student dashboard showing personal attendance history and barcode card.

**Depends on:** Phase 6 (attendance records exist), Phase 3 (barcode card component).

### 7.1 Backend: Report Service and Student Attendance

- [x] `app/schemas/report.py`: `CourseReport`, `StudentAttendanceHistory`, `AttendancePercentage`.
- [x] `app/services/report_service.py`:
  - `compute_attendance_percentage(db, student_id, course_id)`: Implements `AP = (Sa / Sc) * 100`.
    - `Sc` = count of sessions where `status == "closed"` AND `start_time >= enrolment.enrolled_at` for the student's enrolment in this course.
    - `Sa` = count of attendance records for this student in eligible sessions.
    - Excludes `cancelled`, `scheduled`, and `active` sessions from denominator.
    - Returns `"N/A"` when `Sc == 0`.
  - `generate_course_report(db, course_id)`: Aggregates all enrolled students with per-student AP, session-by-session attendance matrix. Returns JSON structure or RFC-4180 CSV bytes.
  - `get_student_attendance_history(db, student_id, course_id)`: Returns timestamped attendance log with per-course AP.
- [x] `app/routers/reports.py`:
  - `GET /api/reports/course/{id}` (Assigned Lecturer, Admin): `?export=json|csv`. Returns JSON summary or downloads RFC-4180 CSV file.
  - `GET /api/attendance/course/{id}` (Assigned Lecturer, Admin): `?session_id=` (optional filter). Returns session-grouped attendance logs.
  - `GET /api/attendance/student/{id}` (Self, Admin): `?course_id=` (optional filter). Returns personal attendance history with per-course AP calculation.
- [x] `app/routers/enrolments.py` (Phase 4 extension): Add student-accessible route:
  - `GET /api/students/{id}/enrolments` (Self, Admin): Returns list of courses the student is enrolled in (course_id, course_code, course_title, enrolled_at, is_active). **PRD Table 3 justification:** Students can "Read Enrolled Courses Only". This endpoint serves the `EnrolledCourses.tsx` component in the student dashboard. Enforces `Self` ownership check (student can only read their own enrolments).

### 7.2 Frontend: Course Reports and CSV Export

- [x] `types/attendance.ts`: TypeScript interfaces for report data.
- [x] `components/lecturer/CourseReport.tsx`: Summary table showing all enrolled students with AP percentages, session-by-session breakdown, and "Export CSV" download button.
- [x] `app/lecturer/reports/page.tsx`: Page with course selector mounting `CourseReport`.

### 7.3 Frontend: Student Dashboard

- [x] `components/student/BarcodeView.tsx`: Reuses `BarcodeCard` component from Phase 3 with Download PNG / Print actions. The barcode card is prominently positioned at the top of the student dashboard (1px border, 8px radius, 24px padding).
- [x] `components/student/AttendanceHistory.tsx`: Read-only table of attendance records with per-course AP standing. AP percentages render in Geist Mono. Status cells use `StatusBadge` (present = emerald, absent = crimson).
- [x] `components/student/EnrolledCourses.tsx`: List of enrolled courses with course code, title, AP, and sessions attended.
- [x] `app/student/dashboard/page.tsx`: ScanMark Student dashboard. Layout: barcode card at top, 3 stat cards below (Overall AP in Geist Mono 32px, Courses Enrolled, Sessions Attended), course attendance breakdown table at bottom. All following ScanMark design tokens (PRD Section 10).

### Phase 7 Exit Criteria

- [x] **TC15 passes:** Course report computes exact AP values excluding cancelled sessions; valid RFC-4180 CSV generated.
- [x] **TC16 passes:** Student requesting another student's history returns 403.
- [x] AP displays `N/A` when Sc equals zero (edge case verified).
- [x] CSV export downloads correctly in browser.
- [x] Student dashboard shows active barcode card (reuses `BarcodeCard` from Phase 3).
- [x] Lecturer sees only reports for assigned courses.

**PRD Requirements Addressed:** FR13, FR14, FR15 (resource-ownership enforcement on reports). PRD Section 7 (report/attendance endpoints).

---

## Phase 8: Benchmark Mode and Evaluation Telemetry

**Goal:** Optional Benchmark Mode toggle on the lecturer scanner page that instruments every scan attempt with precise timestamps and contextual metadata, logging to a downloadable CSV for Chapter Four analysis. This phase touches the existing scanner but adds functionality non-destructively.

**Depends on:** Phase 6 (live scanner page and hooks exist).

### 8.1 Frontend: Benchmark Mode Hook and UI

- [x] `hooks/use-benchmark.ts`:
  - Manages benchmark state: `enabled` toggle, trial counter, condition selectors (device_type, lighting, distance_cm, angle_deg, medium, quality).
  - Captures four raw timestamps per scan attempt:
    - `t_scan_start`: moment scan attempt begins (barcode listener activated or camera frame submitted).
    - `t_decode_done`: moment barcode string is decoded.
    - `t_req_sent`: moment HTTP request departs browser.
    - `t_resp_recv`: moment HTTP response arrives.
  - Computes derived metrics: `decode_time_ms`, `apt_ms`, `tct_ms`.
  - Logs failed attempts (`decode_success = false`) with null timing fields beyond `t_scan_start`.
  - Accumulates trial rows in memory.
  - Exports accumulated rows as RFC-4180 CSV matching PRD Table 10 (16 columns).
- [x] `components/lecturer/BenchmarkPanel.tsx`:
  - Collapsible panel on the scanner page (hidden by default).
  - Toggle switch to enable/disable benchmark mode.
  - Dropdown selectors for current test condition (lighting, distance, angle, medium, quality, device_type) matching thesis Table 3.7.
  - Trial counter display.
  - "Download CSV" button triggering export.
  - "Reset Trials" button with confirmation.
- [x] Integration into `LiveScanner.tsx`: When benchmark mode is enabled, the scanner hooks pass timing events to `use-benchmark`. No changes to scan validation logic or API calls.

### 8.2 Verification: CSV Schema Compliance

- [x] Exported CSV contains all 16 columns in exact order: `trial_id`, `device_type`, `lighting`, `distance_cm`, `angle_deg`, `medium`, `quality`, `decode_success`, `t_scan_start`, `t_decode_done`, `t_req_sent`, `t_resp_recv`, `decode_time_ms`, `apt_ms`, `tct_ms`, `http_status`.
- [x] Failed decode attempts log `decode_success=false` with `t_decode_done`, `t_req_sent`, `t_resp_recv`, `decode_time_ms`, `apt_ms`, `tct_ms` as empty/null.
- [x] Timestamps are ISO-8601 format.

### Phase 8 Exit Criteria

- [x] Benchmark mode toggle does not affect normal scanning behaviour when disabled.
- [x] CSV export matches PRD Table 10 schema exactly.
- [x] All four raw timestamps capture correctly for USB and camera scan modes.
- [x] Failed decode attempts are logged (preserving honest Nt denominator).
- [x] Condition selectors map to thesis Table 3.7 parameter values.

**PRD Requirements Addressed:** FR16. PRD Section 8.2, 8.3 (Tables 9, 10).

---

## Phase 9: Concurrency Testing and Full QA Suite

**Goal:** Complete the automated Pytest suite (TC01-TC18) with particular attention to TC17 (10-thread concurrent duplicate test). Verify every test case maps to an objective pass/fail assertion.

**Depends on:** Phases 1-8 (all features implemented).

### 9.1 Backend: Complete Pytest Suite

- [x] Organise tests by router/feature in `tests/routers/`:
  - `test_auth.py`: TC01, TC02, TC13.
  - `test_students.py`: TC03 (student provisioning).
  - `test_lecturers.py`: TC03 (lecturer provisioning).
  - `test_barcodes.py`: TC04.
  - `test_courses_enrolments.py`: TC05.
  - `test_sessions.py`: TC06, TC12, TC14.
  - `test_attendance.py`: TC07, TC08, TC09, TC10, TC11, TC18.
  - `test_reports.py`: TC15, TC16.
  - `test_concurrency.py`: TC17.
- [x] `test_concurrency.py` (TC17):
  - Spawns 10 concurrent threads (using `concurrent.futures.ThreadPoolExecutor`), each sending `POST /api/attendance/scan` with identical `barcode_id` and `session_id`.
  - Asserts exactly 1 response is HTTP 201.
  - Asserts exactly 9 responses are HTTP 409 with `DUPLICATE_ATTENDANCE`.
  - Verifies only 1 document exists in Firestore at `attendance_records/{session_id}_{student_id}`.
- [x] Every test asserts both the HTTP status code AND the Firestore state (document exists/does not exist, field values correct).

### 9.2 Frontend: Integration Smoke Tests

- [x] Critical user flows tested end-to-end:
  - Login as each role, verify correct dashboard renders.
  - Admin creates student, issues barcode, creates course, enrols student.
  - Lecturer activates session, scans barcode, sees confirmation.
  - Student views barcode and attendance history.

### 9.3 Cross-Browser Compatibility Testing (PRD Section 5.3)

- [x] Verify all critical flows render and function correctly across:
  - **Desktop:** Chrome (latest), Edge (latest), Firefox (latest), Safari (latest).
  - **Mobile:** Chrome on Android, Safari on iOS.
- [x] Specifically verify on each browser:
  - Login and role-based redirect.
  - USB keyboard-wedge barcode capture (desktop only).
  - Camera barcode scanning via `@zxing/browser` (desktop and mobile).
  - Responsive layout on mobile viewports (minimum 375px width).
  - CSV file download (reports and benchmark export).
  - Barcode PNG download and Print functionality.
- [x] Document any browser-specific issues and workarounds.
- [x] PWA install flow verified on Android Chrome and iOS Safari (Add to Home Screen).
- [x] Standalone mode renders correctly (no browser chrome, status bar uses theme colour).
- [x] Offline indicator appears correctly when network is toggled off in device settings.
- [x] Service worker caches app shell; subsequent loads work without network.

### Phase 9 Exit Criteria

- [x] **All 18 test cases (TC01-TC18) pass.**
- [x] TC17 specifically: exactly 1 record stored from 10 concurrent requests.
- [x] Zero test failures on clean database state.
- [x] Test suite runs in under 120 seconds.
- [x] Cross-browser compatibility verified on Chrome, Edge, Firefox, Safari (desktop and mobile).

**PRD Requirements Addressed:** PRD Section 8.1 (Table 8), Section 5.2. Thesis Table 3.6.

---

## Phase 10: Deployment, Field Trials, and Evaluation Data Collection

**Goal:** Deploy to production infrastructure, run controlled barcode recognition trials under thesis Table 3.7 conditions, execute the comparative speed trial, and distribute the SUS/TAM survey.

**Depends on:** Phase 9 (all tests passing).

### 10.1 Deployment

- [ ] Containerise the Next.js frontend and deploy to Google Cloud Run in `europe-west1` (automatic HTTPS).
- [ ] Containerise the FastAPI backend and deploy to Google Cloud Run in `europe-west1` (automatic HTTPS, Firebase Admin SDK credentials via Secret Manager or environment variables).
- [ ] Confirm the `scanmark-db` Firestore database in the `micro-blog` project contains all required collections and indexes.
- [ ] Verify `firestore.rules` are deployed and locked on production.
- [ ] Run admin seed script against production.
- [ ] Smoke test all critical flows on deployed infrastructure.
- [ ] Verify service worker serves correctly from Cloud Run (proper `Service-Worker-Allowed` header if needed).
- [ ] Confirm PWA install prompt triggers on deployed production URL (Android Chrome).
- [ ] Verify offline mode works on deployed infrastructure (app shell loads, API calls show offline indicator).

### 10.2 Controlled Optical Recognition Trials (Thesis Table 3.7)

- [ ] Prepare printed matte barcode cards and digital barcode displays.
- [ ] Enable Benchmark Mode on the deployed lecturer scanner.
- [ ] Execute trial sets (10 attempts per condition):
  - [ ] Lighting: low indoor, normal classroom, bright daylight.
  - [ ] Distance: 10cm, 20cm, 30cm.
  - [ ] Orientation: 0deg, 15deg, 30deg, 45deg.
  - [ ] Medium: printed matte card, smartphone screen (70% brightness).
  - [ ] Print quality: clear, faded (50% opacity), partially smudged/creased.
  - [ ] Hardware: USB 1D scanner vs. browser webcam/mobile camera.
- [ ] Export Benchmark CSV after each trial set.

### 10.3 Comparative Speed Trial (Thesis Table 4.4)

- [ ] **Pre-schedule a 20-minute simulated class session** (PRD Table 12 risk mitigation) with 15 to 30 volunteer lecturers and students. Book venue and confirm attendance at least one week in advance to guarantee credible sample size.
- [ ] Prepare a stable mobile hotspot backup alongside campus Wi-Fi (PRD Table 12: Wi-Fi drop risk mitigation) to ensure uninterrupted scanning during the trial.
- [ ] Run manual paper sign-in with identical class size, record total time (Tm).
- [ ] Run barcode-based attendance with identical class size, record total time (Tb).
- [ ] Compute Time Reduction: `TR = ((Tm - Tb) / Tm) * 100`.

### 10.4 SUS and TAM Survey (Thesis Table 4.5)

- [ ] Distribute Google Form containing:
  - 10-item SUS questionnaire (Brooke, 1996).
  - TAM Perceived Usefulness (PU) items.
  - TAM Perceived Ease of Use (PEOU) items.
- [ ] Collect responses immediately after simulated class session.
- [ ] Compute SUS score and PU/PEOU means.

### Phase 10 Exit Criteria

- [ ] System operational on production infrastructure with HTTPS.
- [ ] Benchmark CSV data collected for all thesis Table 3.7 conditions.
- [ ] Comparative speed trial data collected.
- [ ] SUS/TAM survey responses collected.
- [ ] All Chapter Four data artifacts ready for analysis.

**PRD Requirements Addressed:** PRD Section 2 (all success metrics), Section 8.2, Section 9 (Sprint 4). Thesis Section 3.10.

---

## Complete PRD-to-Phase Traceability Matrix

Every PRD functional requirement and test case maps to a specific implementation phase. No requirement is orphaned.

| PRD Requirement | Phase | Verification |
|:---|:---|:---|
| FR01 (Authentication) | Phase 1 | TC01, TC02, TC13 |
| FR02 (User Lifecycle) | Phase 2 | TC03 |
| FR03 (Student Registry) | Phase 2 | TC03, matric_number uniqueness |
| FR04 (Code 128 Barcodes) | Phase 3 | TC04 |
| FR05 (Course Setup) | Phase 4 | TC05 |
| FR06 (Enrolments) | Phase 4 | TC05, bulk CSV |
| FR07 (Session Control) | Phase 5 | TC06, TC12 |
| FR08 (Dual-Mode Scanning) | Phase 6 | TC07 |
| FR09 (Server Validation) | Phase 6 | TC07-TC12 |
| FR10 (Attendance Write) | Phase 6 | TC07 |
| FR11 (Atomic Duplicates) | Phase 6, Phase 9 | TC10, TC17 |
| FR12 (Visual Verification) | Phase 6 | TC07 |
| FR13 (Reporting & CSV) | Phase 7 | TC15 |
| FR14 (Student Portal) | Phase 7 | TC16 |
| FR15 (Backend RBAC) | Phases 1-7 | TC13, TC14, TC16 |
| FR16 (Benchmark Mode) | Phase 8 | CSV schema validation |
| Security Controls 1-5 | Phase 0, 1 | TC13, TC14, firestore.rules |
| Composite Firestore Indexes (PRD Table 6) | Phase 0 | firestore.indexes.json deployed (8 indexes incl. students) |
| `issue_barcode` param on POST /api/students (PRD Table 7) | Phase 2 | Optional barcode issuance during student creation |
| Student enrolled courses view (PRD Table 3) | Phase 7 | GET /api/students/{id}/enrolments (Self, Admin) |
| Error Code Constants (PRD Section 7) | Phase 0 | constants.py with all error codes |
| Document ID Generation (STU-, LEC-, CRS-, SES-) | Phase 0 | id_generator.py |
| Auth Token Strategy (PRD Section 5.3) | Phase 1 | HttpOnly cookie or in-memory token |
| Admin Scan Override (PRD Table 3) | Phase 6 | Config-gated admin scanning |
| UTC Storage / WAT Display (PRD Table 6 note iii) | Phase 0 | formatTimestamp utility |
| Browser Compatibility (PRD Section 5.3) | Phase 9 | Cross-browser test matrix |
| Concurrency (TC17) | Phase 9 | 10-thread test |
| Network failure (TC18) | Phase 6 | Pessimistic UI verification |
| Deployment | Phase 10 | Production smoke test (Cloud Run) |
| Evaluation data | Phase 10 | BSR, ADT, APT, TCT, TR, SUS, TAM |
| ScanMark Brand Identity (PRD Section 10.1) | Phase 0 | Logo, favicon, product name in layouts |
| ScanMark Colour System (PRD Section 10.2, Table 13) | Phase 0 | Tailwind theme + shadcn CSS variables |
| ScanMark Typography (PRD Section 10.3, Table 14) | Phase 0 | Inter + Geist Mono configured in next.config.ts |
| ScanMark Spacing Tokens (PRD Section 10.4, Table 15) | Phase 0 | 8px grid enforced in Tailwind config |
| Navigation Architecture (PRD Section 10.5) | Phase 0 | Collapsible sidebar + mobile bottom tabs |
| Scan Confirmation Banners (PRD Section 10.6) | Phase 6 | Colour-coded banners per HTTP status |
| Infrastructure Config (PRD Section 10.7, Table 16) | Phase 0, 10 | micro-blog Firebase, Cloud Run, no SMTP |
| Server State Management (TanStack Query) | Phase 0 | QueryClientProvider, optimistic mutation helper, toast system |
| Optimistic Update Contract (UD ops) | Phase 0 (infra), Phases 2-7 (usage) | Silent success, revert + toast on failure |
| PWA Manifest and Installability (PRD Section 11.1) | Phase 0 | Lighthouse PWA audit, manifest validation |
| Service Worker and Offline (PRD Section 11.2) | Phase 0 | Offline indicator, cache verification |
| Mobile-First Design (PRD Section 5.3.1) | Phase 0 | Mobile viewport audit, touch target verification |
| Mobile Scanner UX (PRD Section 11.5) | Phase 6 | Touch-optimised scanner, haptic feedback |
| PWA Cross-Platform (PRD Section 11.4) | Phase 9 | Android/iOS install and standalone mode verification |

---

## Code Quality Enforcement Summary

| Principle | Enforcement Point | Failure Response |
|:---|:---|:---|
| Zero redundancy | Code review at each phase exit | Refactor duplicate logic into shared service/hook/component before merging |
| Type safety | TypeScript `strict: true`, Pydantic v2 | Build fails on `any` type or untyped schema |
| Security | Phase 0 lockdown, dependency guards | No route merges without `require_role` / `require_active_user` dependencies |
| Performance | O(1) Firestore lookups on scan path | Load test validates < 500ms median APT |
| Modularity | 300-line file limit | PR rejected if any file exceeds limit |
| Testability | Corresponding tests per phase | Phase does not exit without all mapped TCs passing |
| Design consistency | ScanMark design tokens (PRD Section 10) | No component ships without matching colour, typography, and spacing tokens |
