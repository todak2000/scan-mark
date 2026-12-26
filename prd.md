# Product Requirements Document (PRD): ScanMark, Web-Based Student Attendance Monitoring System Using Code 128 Barcode Technology

**Aligned 1-to-1 with B.Sc. Computer Science Thesis (NOUN Lagos Study Centre) | Chapters Three, Four, and Five**

---

## 1. Document Control and Executive Overview

This Product Requirements Document specifies every architectural rule, Cloud Firestore collection, FastAPI endpoint, user interface workflow, security boundary, and benchmarking hook required to build ScanMark, the Web-Based Code 128 Student Attendance Monitoring System. Every specification aligns directly with Chapter Three of the accompanying B.Sc. Computer Science thesis so deploying and testing the application generates genuine empirical evidence for Chapters Four and Five without rework.

**Table 1** records document ownership, target thesis linkage, and release baseline.

<p align="center"><b>Table 1: PRD Document Control and Alignment Metadata</b></p>

| Field | Specification |
| :--- | :--- |
| Product Name | ScanMark: Barcode-Based Student Attendance Monitoring System (Code 128 Web App) |
| Version & Status | Version 1.1 (Build-Ready Baseline, Gap-Corrected) |
| Thesis Alignment | Olagunju Oyindamola Esther, B.Sc. Computer Science, NOUN Lagos Study Centre |
| Primary Tech Stack | Next.js 15 (React 19, TypeScript, Tailwind CSS, shadcn/ui, @serwist/next PWA) \| FastAPI (Python 3.11+) \| Firebase Auth & Cloud Firestore \| GCP Cloud Run (frontend + backend) |
| Primary Capture Modes | USB / Wireless 1D Code 128 Keyboard-Wedge Scanner (Primary) + `@zxing/browser` Camera Stream (Fallback) |
| Chapter 4 Evidence Hooks | Automated Pytest Suite (TC01 to TC18), Built-In Benchmark Mode CSV Logger, SUS & TAM Survey Alignment |

i. Locking the PRD directly against Chapter Three prevents drift between thesis diagrams, database field names, and production code.
ii. Building the Benchmark Mode telemetry toggle directly into the lecturer scanner removes manual stopwatch error when measuring decoding and API latencies.
iii. Supporting both USB hardware readers and browser cameras protects field trials against low-end webcam autofocus limits.

---

## 2. Product Goals and Measurable Success Criteria

The product replaces slow, error-prone paper registers in Nigerian tertiary lectures, study-centre facilitation classes, and laboratory practicals with fast, server-verified Code 128 check-ins. **Table 2** maps each engineering and operational target to the exact quantitative formula reported in Chapter Four.

<p align="center"><b>Table 2: Product Success Metrics Mapped to Thesis Evaluation Equations</b></p>

| Metric | Formula / Verification Method | Engineering Target | Thesis Chapter 4 Anchor |
| :--- | :--- | :--- | :--- |
| Functional & Security Pass Rate | Pytest + Manual Matrix (`TC01` to `TC18`) | 18 / 18 Passed (100%) | Section 4.3, **Table 4.1** |
| Concurrent Duplicate Integrity | 10 simultaneous threads on same student/session (`TC17`) | Exactly 1 record; 9 HTTP 409 | Section 4.3, **Table 4.1** |
| Barcode Scanning Success Rate (`BSR`) | `(Ns / Nt) * 100` across Thesis **Table 3.7** conditions | >= 95% USB; >= 85% Camera (normal light) | Section 4.4, **Table 4.2** |
| Average Decoding Time (`ADT`) | Sum of successful optical decode times / `Ns` | < 300 ms USB; < 1500 ms Camera | Section 4.4, **Table 4.2** |
| Attendance Processing Time (`APT`) | `tr - ts` (HTTP request sent to response received) | < 500 ms median (< 1000 ms P95) | Section 4.5, **Table 4.3** |
| Total Completion Time (`TCT`) | `t_resp_recv - t_scan_start` (scan initiation to confirmed response) | < 800 ms USB; < 3000 ms Camera | Section 4.5, **Table 4.3** |
| Time Reduction vs. Paper (`TR`) | `((Tm - Tb) / Tm) * 100` for identical class size `N` | >= 50% time reduction | Section 4.5, **Table 4.4** |
| Usability & Acceptance (`SUS` / `TAM`) | Brooke (1996) SUS; Davis (1989) PU & PEOU | SUS >= 70/100; PU & PEOU >= 4.0/5.0 | Section 4.6, **Table 4.5** |

i. Setting separate optical targets for USB hardware and browser cameras reflects real physical differences in 1D barcode autofocus reliability.
ii. Total Completion Time (`TCT`) captures the full user-perceived latency from scan initiation through server confirmation, complementing the isolated `ADT` and `APT` metrics.
iii. Every metric maps to a pre-numbered table row in Chapter Four and a corresponding row in the evaluation results register.
iv. Isolating network round-trip latency (`APT`) from optical aiming time ensures campus bandwidth conditions never mask backend validation speed.

---

## 3. User Personas and Role-Based Access Control (RBAC)

Access permissions execute exclusively inside FastAPI using verified Firebase ID tokens and custom role claims. **Table 3** defines exact permission boundaries across Administrator, Lecturer, and Student accounts.

<p align="center"><b>Table 3: Role-Based Access Control (RBAC) Permission Matrix</b></p>

| Capability / Resource | Administrator | Lecturer | Student |
| :--- | :--- | :--- | :--- |
| Provision / Update / Deactivate Users | Full CRUD | None | None |
| Issue, Replace, or Revoke Code 128 Barcodes | Full Control | None | Read / Download Own Active Only |
| Create Courses & Assign Lecturers | Full CRUD | Read Assigned Courses Only | Read Enrolled Courses Only |
| Enrol Students & Toggle Enrolment Status | Full CRUD | Read Course Roster Only | None |
| Create, Activate, Close, or Cancel Sessions | All Courses | Assigned Courses Only | None |
| Scan Barcodes & Record Attendance | Optional Override (Disabled by Default) | Assigned Active Sessions Only | None |
| View Course Reports & Export CSV | All Courses | Assigned Courses Only | None |
| View Personal Attendance History & `AP` | Any Student (Audit) | Assigned Course Students Only | Own Records Only (Read-Only) |
| Toggle Benchmark Mode Telemetry | None | Allowed During Testing Sessions | None |

i. Enforcing resource ownership (assigned `lecturer_id`, self `student_id`) blocks privilege escalation even among valid authenticated accounts.
ii. Restricting students to strictly read-only views protects attendance integrity while offering transparent standing visibility.
iii. Blocking direct Firestore client access guarantees users cannot bypass RBAC rules through browser developer consoles.

---

## 4. Functional Requirements and Core Operational Flows

**Table 4** translates all sixteen thesis functional requirements (`FR01` to `FR16`) into concrete developer acceptance criteria.

<p align="center"><b>Table 4: Developer Acceptance Criteria Mapped to Thesis Functional Requirements</b></p>

| ID | Feature Area | Concrete Engineering Acceptance Criteria |
| :--- | :--- | :--- |
| FR01 | Authentication | Firebase email/password sign-in; expired or missing tokens return HTTP 401; role routes redirect automatically. |
| FR02 | User Lifecycle | CLI seed script creates initial Admin; Admin UI provisions Student/Lecturer accounts with temporary password modal (displayed once) or reset link; toggling `is_active` syncs Firebase Auth disabled status and Firestore. |
| FR03 | Student Registry | Enforces unique `matric_number`; supports search/filter by matriculation number, department, and academic level. |
| FR04 | Code 128 Barcodes | Generates an 11-character opaque token (`ST-` prefix + 8 crypto-random chars from a 32-character alphabet excluding `0/O/1/I`, yielding over 1.09 trillion combinations); renders ISO/IEC 15417 Code 128B PNG/SVG via `python-barcode` + Pillow; reissuance atomically revokes prior barcode. |
| FR05 | Course Setup | Unique composite `(course_code, semester, academic_session)`; assigns valid active `lecturer_id`. |
| FR06 | Enrolments | Deterministic ID `{course_id}_{student_id}`; supports individual enrolment and bulk CSV upload (CSV expects a header row with `matric_number` column, one student per row); includes active/inactive toggle. |
| FR07 | Session Control | Enforces valid transitions: `scheduled -> active -> closed`, or `scheduled/active -> cancelled`; validates `start_time < end_time`. |
| FR08 | Dual-Mode Scanning | Captures USB keyboard-wedge input bursts ending in `Enter` (300 ms debounce) OR `@zxing/browser` camera stream restricted strictly to `BarcodeFormat.CODE_128`. |
| FR09 | Server Validation | Checks JWT -> lecturer role -> session ownership/active/time window -> active barcode -> active student -> active enrolment in strict order. |
| FR10 | Attendance Write | Writes record with Firestore `SERVER_TIMESTAMP`, `barcode_id`, and `recorded_by` derived strictly from verified token. |
| FR11 | Atomic Duplicates | Calls Firestore `doc_ref.create()` on `{session_id}_{student_id}`; `AlreadyExists` returns HTTP 409 without overwriting the initial timestamp. |
| FR12 | Visual Verification | HTTP 201 payload returns student `full_name` and `matric_number`; UI displays prominent confirmation banner for lecturer visual check. |
| FR13 | Reporting & CSV | Computes `AP = (Sa / Sc) * 100` excluding `cancelled`, `scheduled`, `active`, and pre-enrolment sessions; displays `N/A` when `Sc = 0`; downloads RFC-4180 CSV. |
| FR14 | Student Portal | Read-only dashboard showing active Code 128 card (`Download PNG` / `Print`), enrolled courses, `AP` standing, and timestamped attendance log. |
| FR15 | Backend RBAC | FastAPI dependency guards protect every route; unauthorised roles or foreign resources return HTTP 403. |
| FR16 | Benchmark Mode | Optional UI toggle records `trial_id`, `device_type`, `lighting`, `distance_cm`, `angle_deg`, `medium`, `quality`, `decode_success`, `t_scan_start`, `t_decode_done`, `t_req_sent`, `t_resp_recv`, `decode_time_ms`, `apt_ms`, `tct_ms`, and `http_status` to downloadable CSV (see **Table 10** for column definitions). |

i. Provisioning Firebase Auth accounts and Firestore domain documents inside a single backend service prevents orphaned authentication entries.
ii. Restricting `@zxing/browser` exclusively to `BarcodeFormat.CODE_128` eliminates unnecessary 2D symbology sweeps and speeds up webcam frame decoding.
iii. Combining pessimistic UI feedback with `FR11` ensures neither rapid trigger pulls nor dropped Wi-Fi packets mislead the lecturer.

### 4.1 User Onboarding and Initial Credential Provisioning
* **Initial Admin Seeding:** Run a one-time CLI utility (`backend/scripts/seed_admin.py`) reading `ADMIN_EMAIL` and `ADMIN_PASSWORD` from environment variables to create the Firebase Auth user, set custom claim `{"role": "admin"}`, and create `users/{uid}`.
* **Student and Lecturer Creation:** On `POST /api/students` or `POST /api/lecturers`, FastAPI generates a secure 12-character temporary password (or triggers a password-setup link), creates the Firebase Auth account, assigns the custom role claim, writes `users/{uid}` and the linked domain record in one batch, and returns the temporary password once inside a copyable Admin confirmation dialog.
* **Account Deactivation:** Setting `is_active = false` via `PATCH` updates `users/{uid}`, updates `students/{id}` (or `lecturers/{id}`), and sets `disabled = True` in Firebase Auth so existing sessions cannot mint fresh tokens.

### 4.2 Pessimistic Scanning UX and Network Failure Rules
* Never display a success confirmation optimistically before FastAPI returns HTTP 201.
* While `POST /api/attendance/scan` is in flight, display a loading state and debounce identical barcode submissions for 300 ms.
* Map server responses to distinct status banners and optional short audio cues:
  * **HTTP 201:** Confirmed (`Present`, `full_name`, `matric_number`, timestamp, running session headcount).
  * **HTTP 409 (`DUPLICATE_ATTENDANCE`):** Already recorded for this session.
  * **HTTP 409 (`REVOKED_BARCODE` / `SESSION_NOT_ACTIVE`):** Credential revoked or session closed/outside window.
  * **HTTP 403 / 404:** Unenrolled student, inactive account, or unknown barcode.
  * **Network Timeout / Offline (`status = 0`):** Connection lost; retry scan; zero records saved.

---

## 5. Technical Architecture and Engineering Guardrails

The project uses a clean monorepo separating `/frontend` (Next.js 15 App Router, React 19, TypeScript strict mode, Tailwind CSS, shadcn/ui) and `/backend` (Python 3.11+, FastAPI, Pydantic v2, Uvicorn, Firebase Admin SDK, `python-barcode`, Pillow).

```text
[Administrator / Lecturer / Student]
                |
                v
+-------------------------------------------------------------+     Sign-In / ID Token
| Presentation Tier: Next.js 15 / React 19 / TypeScript       | -------------------------+
| ScanMark UI | USB Listener | @zxing/browser | Benchmark     |                          |
| Hosted on: Google Cloud Run                                  |                          v
+-------------------------------------------------------------+            +----------------------+
                | HTTPS REST + Bearer JWT (or HttpOnly BFF Cookie)          | Firebase Auth        |
                v                                                           | (Email/Password JWT) |
+-------------------------------------------------------------+ Verify JWT +----------------------+
| Application Tier: FastAPI (Python 3.11+)                    | <---------> |
| RBAC | Validation | Code 128 Gen (python-barcode) | CSV     |            |
| Hosted on: Google Cloud Run                                  |
+-------------------------------------------------------------+
                | Firebase Admin SDK (Atomic Reads / Writes)
                v
+-------------------------------------------------------------+
| Data Tier: Cloud Firestore (micro-blog Firebase Project)    |
| 8 Collections | Deterministic Keys | Direct Client DENIED   |
+-------------------------------------------------------------+
```
<p align="center"><b>Figure 1: ScanMark Three-Tier Web Architecture and Firestore Security Boundary</b></p>

### 5.1 Proposed Hardware and Software Specifications

**Table 5** lists the proposed hardware environment and software stack aligned with Thesis **Table 3.3**. Hardware values represent planned target specifications rather than experimentally established minimums.

<p align="center"><b>Table 5: Proposed Hardware and Software Specifications (Thesis Table 3.3)</b></p>

| Category | Component / Technology | Specification / Role |
| :--- | :--- | :--- |
| Hardware | Client Computer | Intel Core i3 (or equivalent), 8 GB RAM recommended (4 GB min), 10 GB storage |
| Hardware | Primary Scanner | USB or wireless 1D Code 128 keyboard-wedge barcode reader |
| Hardware | Secondary Scanner | Autofocus smartphone or laptop webcam (720p minimum) |
| Hardware | Identification Medium | Printed student ID card or digital barcode on mobile display |
| Frontend | Next.js / React / TypeScript / Tailwind CSS / shadcn/ui / @serwist/next | Mobile-first PWA, role dashboards, responsive layout, keyboard-wedge listener, service worker |
| Camera Lib | `@zxing/browser` | Browser-based optical decoding restricted to Code 128 format |
| Backend | Python 3.11+ / FastAPI / Uvicorn | REST API, RBAC, validation logic, CSV generation |
| Barcode Gen | `python-barcode` + Pillow | Dynamic server-side Code 128 PNG/SVG rendering |
| Auth & Data | Firebase Auth + Cloud Firestore + Admin SDK | Identity JWT tokens, token verification, NoSQL storage |
| QA & VCS | Pytest, Git, Visual Studio Code | Automated unit, integration, concurrency tests, version control |

i. Prioritising a USB keyboard-wedge reader alongside a browser camera fallback protects classroom throughput when inexpensive laptop webcams struggle to focus on 1D barcodes.
ii. Rendering Code 128 graphics dynamically through FastAPI eliminates external file-storage hosting costs and ensures revoked barcodes stop displaying instantly.
iii. Standardising automated verification on Pytest enables repeatable execution of security and concurrent-duplicate tests prior to live trials.

### 5.2 Concurrent Duplicate Locking Sequence (`TC17`)

```text
Lecturer UI        FastAPI Validation        Firebase Auth        Cloud Firestore
    |                     |                        |                     |
    |-- Scan (Req A&B) -->|                        |                     |
    |                     |-- Verify Bearer JWT -->|                     |
    |                     |<-- Valid Lecturer -----|                     |
    |                     |-- O(1) Read: session, barcode, student, ---->|
    |                     |   enrolment            |                     |
    |                     |<-- All Guards Valid -------------------------|
    |                     |-- Req A: create(attendance_records/{s}_{u})->|
    |                     |<-- Committed (SERVER_TIMESTAMP) -------------|
    |<-- 201 + Name/Mat --|                        |                     |
    |                     |-- Req B: create(attendance_records/{s}_{u})->|
    |                     |<-- AlreadyExists Exception ------------------|
    |<-- 409 Duplicate ---|                        |                     |
```
<p align="center"><b>Figure 2: Concurrent Scan Validation and Atomic Duplicate Prevention Sequence</b></p>

### 5.3 Non-Negotiable Software Engineering Standards
* **File Modularity:** Keep every source file under 300 lines with single responsibility across routers, services, schemas, and UI components.
* **Strict Type Safety:** Enable TypeScript `"strict": true` with zero `any` types; validate every FastAPI request and response using Pydantic v2 models.
* **Token & Secret Hygiene:** Keep Firebase service account credentials strictly on the backend (Secret Manager / `.env` excluded from Git). Prefer HttpOnly session cookies through Next.js Route Handlers (or in-memory Firebase SDK token retrieval) rather than storing tokens in `localStorage`.
* **Single Firestore Database:** The system uses the `scanmark-db` named Firestore database within the existing `micro-blog` Firebase project (`FIRESTORE_DATABASE=scanmark-db`). No environment-specific database splitting (no `dev`/`prod` suffixes).
* **Locked Firestore Rules:** Deploy `firestore.rules` with `match /{document=**} { allow read, write: if false; }` so all database operations pass through audited FastAPI endpoints.
* **Strict HTTPS Transport:** All communication between the presentation tier and the application tier must use HTTPS. Cloud Run enforces TLS by default; local development uses HTTPS proxy or accepts `localhost` exceptions only.
* **Browser Compatibility:** The frontend must render and function correctly across modern Chromium (Chrome, Edge), Firefox, and Safari browsers on both desktop and mobile viewports (Thesis Section 3.4.2).

### 5.3.1 Mobile-First Design Philosophy

The system adopts a mobile-first design philosophy recognising that the majority of Nigerian tertiary students access web applications primarily through Android smartphones on mobile data or campus Wi-Fi. Every screen, interaction, and layout decision targets a 375px mobile viewport first, then progressively enhances for tablet (768px) and desktop (1024px+) breakpoints.

**Core mobile-first principles:**
- All CSS is authored mobile-first: base styles target small screens, with `min-width` media queries adding desktop enhancements.
- Touch targets maintain a 44px minimum dimension on all interactive elements (buttons, links, table rows, dropdowns).
- Form inputs use appropriate `inputmode` attributes (`numeric`, `email`, `tel`) to trigger the correct mobile keyboard.
- Scroll behaviour uses native momentum scrolling (`-webkit-overflow-scrolling: touch`) with no custom scroll hijacking.
- Content prioritisation on mobile: the most critical information appears first, with secondary details collapsed into expandable sections.

### 5.4 Five Security Controls (Thesis Section 3.9)

The system enforces five layered security controls aligned with Thesis Section 3.9:

1. **Verified Firebase JWT tokens** on every protected FastAPI route; expired or missing tokens return HTTP 401 (FR01, FR15).
2. **Backend role and resource-ownership checks** via FastAPI dependency guards; unauthorised roles or access to foreign resources return HTTP 403 (FR09, FR15, **Table 3**).
3. **Firestore Security Rules denying all direct client access** (`allow read, write: if false`); every database operation passes through audited FastAPI endpoints only (Section 5.3).
4. **Backend-only storage of service account secrets** via Secret Manager or `.env` excluded from Git; no Firebase Admin credentials reach the browser (Section 5.3).
5. **Atomic Firestore `create()` writes** on deterministic composite keys (`{session_id}_{student_id}`) preventing concurrent duplicate attendance records (FR11, Section 5.2).

---

## 6. Cloud Firestore Data Model and Indexing

All eight Firestore collections use strict `snake_case` field names matching Chapter Three. **Table 6** lists document ID strategies, required fields, and composite indexes.

<p align="center"><b>Table 6: Firestore Collection Keys, Fields, and Composite Indexes</b></p>

| Collection | Doc ID Strategy | Core Fields (`snake_case`) | Required Composite Indexes |
| :--- | :--- | :--- | :--- |
| `users` | Firebase Auth `uid` | `uid`, `full_name`, `email`, `role`, `is_active`, `created_at` | Single-field index on `role`, `email` |
| `students` | `STU-{id}` | `student_id`, `user_id`, `matric_number`, `department`, `level`, `active_barcode_id`, `is_active`, `created_at` | Unique check on `matric_number`; `(department, level)` |
| `lecturers` | `LEC-{id}` | `lecturer_id`, `user_id`, `staff_number`, `department`, `is_active`, `created_at` | Unique check on `staff_number` |
| `barcodes` | `ST-XXXXXXXX` | `barcode_id`, `student_id`, `is_active`, `issued_at`, `revoked_at`, `issued_by` | `(student_id, is_active)` |
| `courses` | `CRS-{id}` | `course_id`, `course_code`, `course_title`, `lecturer_id`, `semester`, `academic_session`, `is_active` | `(lecturer_id, academic_session)` |
| `enrolments` | `{course_id}_{student_id}` | `enrolment_id`, `student_id`, `course_id`, `enrolled_at`, `is_active` | `(course_id, is_active)`; `(student_id, is_active)` |
| `attendance_sessions` | `SES-{id}` | `session_id`, `course_id`, `lecturer_id`, `title`, `start_time`, `end_time`, `status`, `created_at` | `(course_id, status, start_time)` |
| `attendance_records` | `{session_id}_{student_id}` | `record_id`, `student_id`, `course_id`, `session_id`, `barcode_id`, `recorded_by`, `recorded_at`, `status` | `(course_id, student_id)`; `(session_id, recorded_at)` |

i. Direct document ID addressing on `barcodes`, `enrolments`, and `attendance_records` avoids collection scans on the latency-sensitive check-in path.
ii. Indexing `(course_id, status, start_time)` on `attendance_sessions` accelerates eligible-session denominator counts (`Sc`) during report generation.
iii. All timestamps persist in UTC ISO-8601 / Firestore Timestamp format and render in `Africa/Lagos` (WAT, UTC+1) on the frontend.

---

## 7. REST API Contract and Payload Schemas

All API routes live under `/api` and return `application/json` (except PNG/SVG barcode streaming and CSV report downloads). **Table 7** defines the full endpoint contract. All error responses use a uniform JSON envelope: `{"error_code": "<CONSTANT>", "message": "<human-readable detail>"}`.

<p align="center"><b>Table 7: FastAPI Endpoint Contract and HTTP Status Codes</b></p>

| Method & Path | Authorised Roles | Key Request / Query Params | Success & Error Codes |
| :--- | :--- | :--- | :--- |
| `GET /api/users/me` | All | Bearer Token | `200` Profile \| `401` |
| `POST /api/students` | Admin | `full_name`, `email`, `matric_number`, `department`, `level`, `issue_barcode` | `201` Created + `temp_password` \| `409` |
| `GET /api/students` | Admin, Lecturer | `?department=&level=&q=` | `200` List \| `403` |
| `PATCH /api/students/{id}` | Admin | `department?`, `level?`, `is_active?` | `200` Updated \| `404` |
| `POST /api/lecturers` | Admin | `full_name`, `email`, `staff_number`, `department` | `201` Created + `temp_password` \| `409` |
| `GET /api/lecturers` | Admin, Lecturer | `?department=&q=` | `200` List \| `403` |
| `GET /api/lecturers/{id}` | Admin | None | `200` OK \| `404` |
| `PATCH /api/lecturers/{id}` | Admin | `department?`, `is_active?` | `200` Updated \| `404` |
| `POST /api/students/{id}/barcode` | Admin | None (revokes old if active, issues new) | `201` Barcode Meta \| `404` |
| `DELETE /api/students/{id}/barcode` | Admin | None (sets `is_active=false`, `revoked_at=now`) | `200` Revoked \| `404` |
| `GET /api/students/{id}/barcode` | Admin, Self | `?format=json\|png\|svg` | `200` JSON or `image/png` \| `403`/`404` |
| `POST / GET /api/courses` | Admin (`GET`: +Lecturer) | `course_code`, `course_title`, `lecturer_id`, `semester`, `academic_session` | `201` / `200` \| `409` |
| `POST / GET / PATCH /api/enrolments` | Admin (`GET`: +Lecturer) | `student_id`, `course_id`, `is_active?` | `201` / `200` \| `409` |
| `POST /api/enrolments/bulk` | Admin | CSV file upload (`matric_number` column, one student per row) | `201` Bulk Result \| `400`/`422` |
| `POST / GET /api/sessions` | Lecturer, Admin | `course_id`, `title`, `start_time`, `end_time` | `201` / `200` \| `403`/`422` |
| `PATCH /api/sessions/{id}/status` | Assigned Lecturer, Admin | `status`: `active \| closed \| cancelled` | `200` Updated \| `403`/`409` |
| `POST /api/attendance/scan` | Assigned Lecturer | `{"barcode_id", "session_id"}` | `201` Present \| `403`/`404`/`409` |
| `GET /api/attendance/student/{id}` | Self, Admin | `?course_id=` | `200` History + `AP` \| `403` |
| `GET /api/attendance/course/{id}` | Assigned Lecturer, Admin | `?session_id=` | `200` Session Logs \| `403` |
| `GET /api/reports/course/{id}` | Assigned Lecturer, Admin | `?export=json\|csv` | `200` JSON or `text/csv` \| `403` |

i. Standardising conflict errors on HTTP 409 (revoked barcode, closed session, duplicate scan) enables clear, actionable UI messaging.
ii. The collection-level `GET /api/lecturers` populates lecturer dropdown lists when creating courses or reassigning course ownership.
iii. Streaming PNG/SVG barcodes directly from `GET /api/students/{id}/barcode?format=png` removes external storage bucket overhead and ensures revoked codes stop rendering immediately.
iv. Returning a uniform JSON error envelope (`{"error_code": "...", "message": "..."}`) streamlines automated Pytest assertions and frontend toast handling.

### 7.1 Canonical Scan Request and Response Payloads

```json
// POST /api/attendance/scan
// Header: Authorization: Bearer <Firebase_ID_Token>
// Request Body:
{
  "barcode_id": "ST-A7K92M4X",
  "session_id": "SES-001"
}

// Response 201 Created:
{
  "status": "present",
  "message": "Attendance recorded",
  "record_id": "SES-001_STU-001",
  "student": {
    "student_id": "STU-001",
    "full_name": "Amina Bello",
    "matric_number": "NOU21004561"
  },
  "course_code": "CIT401",
  "recorded_at": "2026-12-25T10:15:02Z"
}

// Response 409 Conflict (Duplicate):
{
  "error_code": "DUPLICATE_ATTENDANCE",
  "message": "Attendance already recorded for this session"
}
```

### 7.2 Atomic Duplicate Guard (FastAPI Reference Implementation)

```python
from google.api_core.exceptions import AlreadyExists
from google.cloud import firestore
from fastapi import HTTPException

record_id = f"{session_id}_{student_id}"
doc_ref = db.collection("attendance_records").document(record_id)
try:
    doc_ref.create({
        "record_id": record_id,
        "student_id": student_id,
        "course_id": session["course_id"],
        "session_id": session_id,
        "barcode_id": barcode_id,
        "recorded_by": lecturer_uid,
        "recorded_at": firestore.SERVER_TIMESTAMP,
        "status": "present",
    })
except AlreadyExists:
    raise HTTPException(
        status_code=409,
        detail={"error_code": "DUPLICATE_ATTENDANCE", "message": "Attendance already recorded for this session"},
    )
```

---

## 8. QA Protocol and Chapter 4 Evaluation Data Capture

The automated Pytest suite covers `TC01` through `TC18` (including a 10-thread concurrent scan test for `TC17`), while the built-in Benchmark Mode exports trial rows matching **Tables 4.2 and 4.3** of the thesis. This section reproduces all three evaluation instruments: the functional acceptance test matrix, the controlled optical trial conditions, and the benchmark CSV schema.

### 8.1 Functional Acceptance Test Matrix (Thesis Table 3.6)

**Table 8** specifies all eighteen acceptance scenarios and their expected outcomes. Each test maps to an objective HTTP status code and Firestore state assertion so Chapter Four reports unambiguous pass/fail proof.

<p align="center"><b>Table 8: Functional Acceptance Test Matrix (TC01 to TC18)</b></p>

| ID | Test Scenario | Expected Outcome |
| :--- | :--- | :--- |
| TC01 | Valid login (Admin, Lecturer, Student) | Authenticated; routed to matching role dashboard |
| TC02 | Invalid password or deactivated user login | HTTP 401/403; access denied with clear alert |
| TC03 | Admin provisions student and lecturer | Firebase Auth account and Firestore profile created cleanly |
| TC04 | Admin issues and replaces student barcode | Unique Code 128 created; old token marked revoked |
| TC05 | Admin creates course and enrols student | Course saved; deterministic enrolment document written |
| TC06 | Lecturer creates, activates, and closes session | Allowed state transitions succeed cleanly |
| TC07 | Valid barcode scan during active session | HTTP 201; record persisted; name and matric displayed |
| TC08 | Unregistered barcode scanned | HTTP 404; rejected; zero records written |
| TC09 | Revoked barcode scanned | HTTP 409; rejected; zero records written |
| TC10 | Repeated scan in same session | HTTP 409; rejected; initial timestamp preserved |
| TC11 | Unenrolled or deactivated student scanned | HTTP 403; rejected; zero records written |
| TC12 | Scan targeting scheduled, closed, or cancelled session | HTTP 409; rejected |
| TC13 | Unauthenticated API request | HTTP 401; denied |
| TC14 | Lecturer targets unassigned course | HTTP 403; denied |
| TC15 | Course report computation and CSV export | Exact AP values (excluding cancelled sessions) and valid CSV |
| TC16 | Student requests another student's history or edit | HTTP 403; denied |
| TC17 | 10 simultaneous concurrent duplicate scan requests | Exactly 1 record stored; 9 HTTP 409 responses |
| TC18 | Network interruption during scan request | Error alert shown; zero false green confirmation |

i. Every scenario maps to an objective HTTP status code and Firestore state assertion so Chapter Four reports unambiguous pass/fail proof.
ii. Separating TC14 (cross-course lecturer isolation) and TC16 (cross-student privacy) validates resource-level ownership beyond coarse role checks.
iii. TC17 and TC18 test two real-world failure risks in campus lecture halls: rapid double-scans hitting the server simultaneously and intermittent Wi-Fi drops.

### 8.2 Controlled Barcode Recognition Evaluation Conditions (Thesis Table 3.7)

**Table 9** defines the controlled physical parameters varied during optical recognition trials. Each parameter is tested independently (one variable at a time) across 10 attempts per condition, with Benchmark Mode logging decode timestamps and HTTP round-trip timings automatically.

<p align="center"><b>Table 9: Controlled Barcode Recognition Evaluation Conditions</b></p>

| Parameter | Tested Conditions | Trials per Condition |
| :--- | :--- | :--- |
| Lighting | Low indoor light, normal classroom light, bright daylight | 10 |
| Distance | 10 cm, 20 cm, 30 cm | 10 |
| Orientation angle | 0 deg, 15 deg, 30 deg, 45 deg | 10 |
| Presentation medium | Printed matte card, smartphone screen (70% brightness) | 10 |
| Print quality | Clear print, faded print (50% opacity), partially smudged/creased | 10 |
| Capture hardware | USB 1D Code 128 scanner vs. browser webcam/mobile camera | 10 |

i. Testing smartphone displays alongside printed cards mirrors real campus practice where students frequently present digital IDs on mobile devices.
ii. Running paired USB scanner and browser camera cohorts separates optical lens constraints from FastAPI backend performance.
iii. Recording failed attempts (`decode_success = false`) separately alongside successful decode times prevents optimistic bias in Average Decoding Time.

### 8.3 Benchmark Mode Export CSV Schema

**Table 10** specifies the exact CSV column schema emitted by Benchmark Mode for Chapter Four analysis.

<p align="center"><b>Table 10: Benchmark Mode Export CSV Schema for Chapter 4 Analysis</b></p>

| CSV Column | Type / Units | Capture Source and Analytical Purpose |
| :--- | :--- | :--- |
| `trial_id` | UUID / Integer | Unique scan attempt sequence number |
| `device_type` | `usb_scanner \| camera` | Separates hardware reader vs. `@zxing/browser` camera cohorts |
| `lighting` | `low \| normal \| bright` | Maps directly to **Table 9** lighting condition |
| `distance_cm` | `10 \| 20 \| 30` | Maps directly to **Table 9** physical distance |
| `angle_deg` | `0 \| 15 \| 30 \| 45` | Maps directly to **Table 9** orientation angle |
| `medium` | `printed \| digital` | Contrasts matte printed card against mobile screen |
| `quality` | `clear \| faded \| smudged` | Evaluates print wear degradation |
| `decode_success` | `true \| false` | Numerator (`Ns`) for Barcode Scanning Success Rate (`BSR`) |
| `t_scan_start` | ISO-8601 timestamp | Moment the scan attempt begins (FR16 raw timestamp) |
| `t_decode_done` | ISO-8601 timestamp | Moment the barcode string is decoded (FR16 raw timestamp) |
| `t_req_sent` | ISO-8601 timestamp | Moment the HTTP request departs the browser (FR16 raw timestamp) |
| `t_resp_recv` | ISO-8601 timestamp | Moment the HTTP response arrives in the browser (FR16 raw timestamp) |
| `decode_time_ms` | float (ms) | `t_decode_done - t_scan_start` (computes `ADT` on successful scans) |
| `apt_ms` | float (ms) | `t_resp_recv - t_req_sent` (measures server Attendance Processing Time) |
| `tct_ms` | float (ms) | `t_resp_recv - t_scan_start` (measures Total Completion Time) |
| `http_status` | int (`201`/`409`/`0`) | Logs exact server status (`0` = network failure / timeout) |

i. Exporting all four raw FR16 timestamps (`t_scan_start`, `t_decode_done`, `t_req_sent`, `t_resp_recv`) alongside precomputed durations ensures full audit-trail reproducibility for Chapter Four analysis.
ii. Separating `decode_time_ms` from `apt_ms` isolates camera autofocus lag from FastAPI/Firestore performance.
iii. Logging failed attempts (`decode_success = false`) preserves honest denominator counts (`Nt`) as required in Chapter Three.

---

## 9. Four-Sprint Delivery Roadmap and Risk Register

**Table 11** sequences development across four sprints, and **Table 12** documents technical and field-trial risks with preventive mitigations.

<p align="center"><b>Table 11: Four-Sprint Implementation and Thesis Data-Capture Roadmap</b></p>

| Sprint | Primary Deliverables | Exit Gate |
| :--- | :--- | :--- |
| Sprint 1: Core Auth & Users | Monorepo setup, locked `firestore.rules`, Firebase Auth middleware, RBAC helpers, Admin seed CLI, Student & Lecturer CRUD + UI | `TC01`, `TC02`, `TC03`, `TC13` passing in Pytest |
| Sprint 2: Courses, Enrolments & Barcodes | Course CRUD, deterministic Enrolments, `python-barcode` Code 128B streaming + revocation, Session lifecycle transitions | `TC04`, `TC05`, `TC06` passing; scannable card verified |
| Sprint 3: Live Scanner & Reporting | Atomic `POST /api/attendance/scan`, USB + ZXing scanner UI, pessimistic error banners, Benchmark Mode CSV, Reports & CSV export, Student Dashboard | `TC07` to `TC16`, `TC18` passing end-to-end |
| Sprint 4: Concurrency, Deploy & Field Trials | 10-thread concurrency test (`TC17`), Cloud Run deploy (frontend + backend), **Table 9** optical trials, comparative speed trial, SUS/TAM survey | 18/18 tests passed; Chapter 4 CSV & survey logs ready |

i. Verifying scannable Code 128 output at the end of Sprint 2 catches any quiet-zone or contrast defect early before building the live scanner.
ii. Deploying before running Sprint 4 benchmarks ensures `APT` reflects realistic Nigerian campus internet latency rather than localhost loopback.
iii. Completing all four sprints yields every screenshot, test log, benchmark CSV, and survey dataset required to populate Chapters Four and Five immediately.

<p align="center"><b>Table 12: Technical and Field-Trial Risk Mitigation Register</b></p>

| Risk | Impact | Preventive Mitigation |
| :--- | :--- | :--- |
| Webcam struggles to focus on 1D Code 128 bars | High | Keep USB keyboard-wedge scanner as primary input; restrict ZXing to `CODE_128` only; enforce >= 10x to 12x module quiet zones on printed cards. |
| Concurrent double-scan from rapid trigger pull | High | Add 300 ms frontend debounce plus atomic Firestore `doc_ref.create()` on `{session_id}_{student_id}` (verified via `TC17`). |
| Campus Wi-Fi drop during live lecture scanning | Medium | Keep UI strictly pessimistic (show retry error, never false confirm); run comparative trials with stable mobile hotspot backup. |
| Students share barcode screenshots remotely | Medium | Enforce lecturer-supervised scanning and display student `full_name` and `matric_number` prominently on every HTTP 201 confirmation. |
| Low volunteer turnout for SUS/TAM survey | Medium | Pre-schedule a 20-minute simulated class session with 15 to 30 lecturers and students and distribute the Google Form immediately after task completion. |

i. Quiet-zone padding around Code 128 bars is the single lowest-cost measure to boost both USB and webcam decode rates in real lighting.
ii. Combining frontend debounce with backend atomic creation provides defence in depth against both human double-taps and network retries.
iii. Pre-booking a 20-minute volunteer cohort guarantees credible empirical sample sizes for both comparative efficiency (`TR`) and SUS/TAM reporting.

---

## 10. Brand Identity and UI Design System

### 10.1 Brand Name and Tone

**Product brand:** ScanMark

**Tone:** Academic, reliable, fast, uncluttered. The UI should feel calm and precise, reserving colour exclusively for status and meaning.

**Logo mark:** A minimal rounded-square icon showing 4 to 5 vertical Code 128 bars with a crisp checkmark or scan line across the middle. The mark must render legibly at 16px (favicon) through 128px (login screen).

### 10.2 Colour Palette

**Table 13** defines the complete colour system. The screen should be approximately 90% neutral (grayscale and navy). Colour appears only for status indicators (present, absent, duplicate, error), interactive elements (buttons, links), and data visualisation.

<p align="center"><b>Table 13: ScanMark UI Colour System (Light and Dark Mode)</b></p>

| Role | Light Mode | Dark Mode | Usage |
| :--- | :--- | :--- | :--- |
| Background | `#FAFAFA` | `#09090B` | Page canvas |
| Surface | `#FFFFFF` | `#18181B` | Cards, panels, modals |
| Border | `#E2E8F0` | `#27272A` | Hairline 1px borders only (no box-shadow) |
| Primary text | `#0F172A` (Deep Navy) | `#F8FAFC` | Headings, key data, brand accent |
| Secondary text | `#64748B` | `#A1A1AA` | Labels, captions, descriptions |
| Tertiary text | `#94A3B8` | `#71717A` | Timestamps, placeholders |
| Brand action | `#0F172A` (Deep Navy) | `#F8FAFC` | Primary buttons, active nav, links |
| Brand hover | `#1E293B` | `#E2E8F0` | Button hover states |
| Brand light | `#F1F5F9` | `#1E293B` | Active nav background, selected row |
| Success (Present) | `#10B981` (Emerald) | `#34D399` | HTTP 201 confirmed scan, "Present" status |
| Success bg | `#ECFDF5` | `#064E3B` | Success badge background |
| Warning (Duplicate) | `#F59E0B` (Amber) | `#FBBF24` | HTTP 409 duplicate/warning states |
| Warning bg | `#FFFBEB` | `#78350F` | Warning badge background |
| Destructive (Error) | `#EF4444` (Crimson) | `#F87171` | HTTP 403/404 rejections, "Absent", network errors |
| Destructive bg | `#FEF2F2` | `#7F1D1D` | Error badge background |

i. Deep Navy (`#0F172A`) serves dual purpose: primary text colour in light mode and an institutional brand accent that feels academic without relying on decorative colour.
ii. Restricting colour to status (emerald, amber, crimson) aligns with the pessimistic UX principle (Section 4.2): every colour on screen communicates verified server state.
iii. Dark mode maps CSS variables via `next-themes` and shadcn/ui token architecture, requiring zero component-level theme branching.

### 10.3 Typography

<p align="center"><b>Table 14: ScanMark Typography Scale</b></p>

| Element | Font | Size | Weight | Letter-spacing | Colour Role |
| :--- | :--- | :--- | :--- | :--- | :--- |
| Page title | Inter | 24px | 600 (semibold) | -0.96px | Primary |
| Section header | Inter | 18px | 600 | -0.72px | Primary |
| Card label | Inter | 14px | 500 (medium) | 0 | Secondary |
| Metric number | Geist Mono | 32px | 700 (bold) | -1.28px | Primary |
| Body text | Inter | 14px | 400 (regular) | 0 | Primary |
| Caption / timestamp | Inter | 12px | 400 | 0 | Tertiary |
| Table header | Inter | 12px | 500, uppercase | 0.5px | Secondary |
| Matric numbers, barcode IDs | Geist Mono | 14px | 400 | 0 | Primary |

i. Negative letter-spacing at display sizes (24px and above) produces the tight, "designed" feel characteristic of Linear and Vercel dashboards.
ii. Monospace rendering for matric numbers (`NOU21004561`), barcode IDs (`ST-A7K92M4X`), and timestamps ensures character-aligned columns in tables and scan confirmation banners.
iii. The type scale uses a single sans-serif family (Inter) plus one monospace (Geist Mono), limiting visual noise while maintaining data clarity.

### 10.4 Spacing and Layout Grid

All spacing values follow an 8px base grid. Every margin, padding, and gap in the UI must be a multiple of 4px (with 8px as the standard increment). Row height for tables and list items is 40 to 48px.

<p align="center"><b>Table 15: ScanMark Spacing Tokens</b></p>

| Token | Value | Usage |
| :--- | :--- | :--- |
| `space-1` | 4px | Micro: icon-label gaps |
| `space-2` | 8px | Tight: internal padding |
| `space-3` | 12px | Compact: form field internals |
| `space-4` | 16px | Default: card padding, element spacing |
| `space-6` | 24px | Comfortable: section padding |
| `space-8` | 32px | Spacious: card-to-card gaps |
| `space-10` | 40px | Generous: section separators |

**Card standards:** 16px internal padding, 1px border (no box-shadow), 8px border-radius, white surface on gray canvas.

**Button standards:** 8px border-radius, 36px height desktop, 44px minimum mobile. Primary buttons use Deep Navy fill with white text; secondary buttons use white fill with 1px border.

### 10.5 Navigation Architecture

The navigation architecture follows a mobile-first hierarchy where the mobile layout is the primary design and the desktop layout is a progressive enhancement.

**Mobile (below 768px, primary):** Fixed bottom tab bar with 4 to 5 primary destinations per role, using 56px height for comfortable thumb reach. Full navigation accessible via an off-canvas drawer triggered by a hamburger icon in the top header bar. All tappable elements maintain a 44px minimum hit target. The bottom tab bar respects `env(safe-area-inset-bottom)` on notched devices. Active tab indicated by Deep Navy fill with label visible; inactive tabs show icon-only or icon with muted label.

**Tablet (768px to 1023px):** Sidebar collapses to icon-only rail (64px) by default. Tapping expands as an overlay. Bottom tab bar hidden; navigation shifts to sidebar.

**Desktop (1024px and above):** Collapsible left sidebar (240px expanded, 64px rail). The sidebar contains role-appropriate navigation items. The collapsed or expanded preference persists in `localStorage`.

### 10.6 Scan Confirmation Banner Design (Section 4.2 Visual Mapping)

The live scanner page maps every HTTP response to a distinct, prominent banner:

| HTTP Response | Banner Colour | Left Border | Icon | Content |
| :--- | :--- | :--- | :--- | :--- |
| 201 Created | `#ECFDF5` bg, `#10B981` text | 4px `#10B981` | Checkmark | Student `full_name`, `matric_number`, timestamp, running headcount |
| 409 `DUPLICATE_ATTENDANCE` | `#FFFBEB` bg, `#F59E0B` text | 4px `#F59E0B` | Alert | "Already recorded for this session" |
| 409 `REVOKED_BARCODE` / `SESSION_NOT_ACTIVE` | `#FEF2F2` bg, `#EF4444` text | 4px `#EF4444` | X-circle | "Barcode revoked" or "Session not active" |
| 403 / 404 | `#FEF2F2` bg, `#EF4444` text | 4px `#EF4444` | X-circle | Reason (unenrolled, inactive, unknown barcode) |
| Network timeout (status 0) | `#FEF2F2` bg, `#EF4444` text | 4px `#EF4444` | Wifi-off | "Connection lost. Retry scan." (persists until dismissed) |

i. Success and info banners auto-dismiss after 5 seconds; error banners persist until manually dismissed.
ii. Optional short audio cues accompany each status: a confirmation tone for 201, a warning tone for 409, and an alert tone for errors.
iii. The banner occupies the full width of the scan area, positioned between the scan input and the running attendance table, so the lecturer sees confirmation without shifting gaze.

### 10.7 Infrastructure and Deployment Configuration

<p align="center"><b>Table 16: ScanMark Infrastructure Decisions</b></p>

| Component | Decision | Notes |
| :--- | :--- | :--- |
| Firebase Project | `micro-blog-2ff63` (existing GCP project) | Reuses existing Firebase project; credentials provided via environment variables |
| Firestore Database | `scanmark-db` (single database, no dev/prod split) | Named database within the `micro-blog-2ff63` Firebase project |
| GCP Region | `europe-west1` | Cloud Run services and Firestore in Europe West 1 |
| Frontend Hosting | Google Cloud Run (`europe-west1`) | Containerised Next.js; automatic HTTPS via Cloud Run |
| Backend Hosting | Google Cloud Run (`europe-west1`) | Containerised FastAPI; Firebase Admin SDK credentials via Secret Manager or env vars |
| Admin Seed Accounts | `todak2000@gmail.com`, `estherolagunju2000@gmail.com` | Two initial Administrator accounts created via `seed_admin.py` |
| Email / SMTP | None required | Admin copies temporary password from modal on account creation (PRD Section 4.1). No automated emails. |
| Domain | Cloud Run default URLs (or custom domain if desired) | HTTPS enforced by default |
| Environments | Single environment | This system is a thesis project; it will be decommissioned after defence. No staging/production split. |

i. Hosting both frontend and backend on Cloud Run simplifies deployment to a single platform with uniform configuration, logging, and scaling controls.
ii. Using an existing Firebase project (`micro-blog`) avoids billing setup overhead for a thesis-scoped project.
iii. The temporary password modal approach eliminates SMTP configuration entirely, reducing infrastructure complexity to Firebase Auth + Firestore + Cloud Run.

---

## 11. Progressive Web App (PWA) Requirements

ScanMark is deployed as a Progressive Web App that installs to the home screen on mobile devices, caches the application shell for near-instant load times, and behaves like a native mobile application while remaining a standard web application on desktop browsers.

### 11.1 Installability and App Manifest

The application serves a valid Web App Manifest (`manifest.json`) enabling native "Add to Home Screen" prompts on Android and manual installation on iOS Safari.

**Table 17** specifies the manifest configuration.

<p align="center"><b>Table 17: ScanMark Web App Manifest Configuration</b></p>

| Field | Value | Purpose |
| :--- | :--- | :--- |
| `name` | ScanMark: Barcode Attendance | Full application name shown during install |
| `short_name` | ScanMark | Home screen label (under 12 characters) |
| `description` | Student Attendance Monitoring System Using Code 128 Barcode Technology | App description for install prompts |
| `start_url` | `/` | Entry point when launched from home screen |
| `display` | `standalone` | Removes browser chrome; app fills the screen like a native application |
| `orientation` | `portrait` | Locks to portrait on mobile (scanner and dashboard optimised for vertical layout) |
| `theme_color` | `#0F172A` (Deep Navy) | Status bar colour on Android; matches ScanMark brand |
| `background_color` | `#FAFAFA` | Splash screen background during app launch |
| `scope` | `/` | Navigation scope for the installed app |
| `icons` | 192x192 PNG, 512x512 PNG, `apple-touch-icon` 180x180 PNG | Required icon sizes for Android, iOS, and desktop install |

i. Setting `display: standalone` removes the browser address bar, giving students and lecturers a full-screen app experience indistinguishable from a native application.
ii. Portrait orientation lock prevents layout disruption during barcode scanning sessions where the lecturer holds the device vertically.
iii. Using Deep Navy (`#0F172A`) as `theme_color` maintains brand consistency in the Android status bar and task switcher.

### 11.2 Service Worker and Offline Strategy

The application registers a service worker via `@serwist/next` that precaches the application shell (HTML pages, CSS, JavaScript bundles, fonts, icons) and implements a network-first strategy for API calls.

**Table 18** defines the caching strategy per resource type.

<p align="center"><b>Table 18: ScanMark Service Worker Caching Strategy</b></p>

| Resource Type | Strategy | Cache Duration | Rationale |
| :--- | :--- | :--- | :--- |
| App shell (HTML, CSS, JS bundles) | Precache (build-time) | Until next deployment | Enables instant load on repeat visits; updates on new service worker activation |
| Google Fonts (Inter, Geist Mono) | Cache-first | 365 days | Font files are immutable; cache eliminates redundant downloads on mobile data |
| Static assets (icons, logo, images) | Cache-first | 30 days | Rarely change; serving from cache saves mobile bandwidth |
| API responses (`/api/*`) | Network-first, stale fallback | No persistent cache | Attendance data must always be fresh; stale data shown only when offline with clear visual indicator |
| Barcode images (`/api/students/*/barcode`) | Cache-first | 24 hours | Students view their own barcode frequently; caching reduces repeat API calls |

i. Network-first for API calls preserves the pessimistic UX principle (PRD Section 4.2): the system never displays unverified cached attendance data as though it were confirmed.
ii. Precaching the app shell ensures the application loads in under 2 seconds on 3G connections after initial install, critical for students on throttled campus Wi-Fi.
iii. The service worker does not cache POST requests (`/api/attendance/scan`), ensuring attendance recording always requires a live server connection.

### 11.3 Offline Behaviour and Connectivity Indicators

When the device loses network connectivity, the application shell remains functional (navigation, cached pages render) but all data-dependent operations display a clear offline indicator.

- A persistent top banner with amber background (`#FFFBEB`) and wifi-off icon appears when the device is offline: "You are offline. Data may not be current."
- The scanner page disables the scan input and displays a full-width error state: "Cannot record attendance while offline. Reconnect to continue."
- The student dashboard shows a cached barcode card (if previously loaded) but marks attendance data with a "Last updated: [timestamp]" label.
- On reconnection, the banner auto-dismisses and cached pages refresh silently.

### 11.4 Mobile-Specific PWA Meta Tags

The root layout (`layout.tsx`) includes platform-specific meta tags for optimal PWA behaviour across Android and iOS.

**Table 19** lists all required PWA meta tags.

<p align="center"><b>Table 19: ScanMark PWA Meta Tags for Android and iOS</b></p>

| Meta Tag | Value | Platform | Purpose |
| :--- | :--- | :--- | :--- |
| `<meta name="theme-color" content="#0F172A">` | Deep Navy | Android | Status bar colour matches brand |
| `<meta name="apple-mobile-web-app-capable" content="yes">` | yes | iOS | Enables full-screen standalone mode on iOS |
| `<meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">` | black-translucent | iOS | Status bar blends with app background |
| `<meta name="apple-mobile-web-app-title" content="ScanMark">` | ScanMark | iOS | Home screen label on iOS |
| `<link rel="apple-touch-icon" href="/apple-touch-icon.png">` | 180x180 PNG | iOS | Home screen icon on iOS |
| `<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">` | Standard | All | Safe area handling for notched devices |
| `<link rel="manifest" href="/manifest.json">` | manifest.json | All | Links to Web App Manifest |

i. The `viewport-fit=cover` value ensures the app extends into safe areas on notched devices (iPhone X and later), with `env(safe-area-inset-*)` CSS padding protecting content from hardware cutouts.
ii. Setting `apple-mobile-web-app-status-bar-style` to `black-translucent` allows the app background to show through the iOS status bar, creating a seamless full-screen appearance.
iii. These meta tags are complementary to the manifest; both are required for consistent behaviour across Android Chrome and iOS Safari.

### 11.5 Mobile App-Like Interactions and Transitions

To achieve native app fidelity on mobile devices, the application implements the following interaction patterns:

- **Page transitions:** Smooth CSS transitions (200ms ease) between route changes, preventing the jarring full-page reload feel of traditional web apps.
- **Pull-to-refresh:** Disabled via CSS (`overscroll-behavior: none`) to prevent conflict with in-app refresh controls. Manual refresh buttons are provided where needed.
- **Haptic feedback:** Optional vibration API calls (`navigator.vibrate(50)`) on successful scan confirmation (201) and error states (409/403), where supported by the device.
- **Bottom sheet modals:** On mobile viewports (below 768px), confirmation dialogs and detail views render as bottom sheets sliding up from the screen edge, replacing centered modals that feel foreign on mobile.
- **Safe area padding:** All fixed elements (bottom tab bar, scan confirmation banners, offline indicator) respect `env(safe-area-inset-bottom)` to avoid overlap with device home indicators.
- **Touch-optimised scanner:** The camera scanner view fills the available viewport on mobile with a large, thumb-friendly shutter/toggle button (56px minimum) positioned in the bottom third of the screen.
