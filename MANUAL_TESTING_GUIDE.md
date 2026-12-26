# ScanMark Manual Testing Guide

Step-by-step end-to-end manual test guide covering **Admin**, **Lecturer**, **Student**, and **PWA/Offline** flows.

## Prerequisites

- **Frontend running:** `http://localhost:3000`
- **Backend running:** `http://localhost:8000` (see `backend/README.md` for startup steps)
- **Admin accounts seeded:** `./.venv/bin/python -m scripts.seed_admin` (from `backend/`)

---

## 1. Test as Admin

1. Open `http://localhost:3000/login` and sign in with an email from `ADMIN_EMAILS` and `ADMIN_PASSWORD` in `backend/.env`.
   - **Expected:** Redirects to `/admin`.
2. **Create a Lecturer** (`/admin/lecturers`):
   - Click **Create Lecturer**, fill in name, email, and staff number.
   - **Expected:** Temporary password dialog appears — **copy and save it**.
   - Try creating another lecturer with the same staff number → **Expected:** `409` duplicate error.
3. **Create a Student** (`/admin/students`):
   - Click **Create Student**, fill in name, email, matric number, department, and level.
   - **Expected:** Temporary password dialog appears — **copy and save it**.
4. **Issue a Barcode** (`/admin/students` → row action **Barcode**):
   - Issue a barcode for the student.
   - **Expected:** Code 128 barcode renders with student name and matric number. **Copy the barcode token** (e.g., `ST-XXXXXXXX`).
   - Click **Download PNG** and confirm the file downloads.
   - Optional: click **Reissue** → verify the old token is revoked and a new token is shown.
5. **Create a Course** (`/admin/courses`):
   - Fill in course code (e.g., `CSC 401`), title, semester, academic session, and assign the lecturer you just created.
   - **Expected:** Course appears in the table.
6. **Enrol the Student** (`/admin/enrolments`):
   - Select the course and enrol the student individually (or upload a CSV with a `matric_number` header column).
   - **Expected:** Enrolment succeeds; repeating the same enrolment returns `409`.
7. Sign out.

---

## 2. Test as Lecturer

1. Open `http://localhost:3000/login` and sign in with the **lecturer's email** and saved temporary password.
   - **Expected:** Redirects to `/lecturer`. Assigned Courses shows `1`.
2. **Create & Activate a Session** (`/lecturer/sessions`):
   - Select the assigned course.
   - Click **New Session**, enter a title (e.g., `Week 1 Lecture`), set **Start Time** to a few minutes ago and **End Time** to 1 hour from now.
   - **Expected:** Session appears with status badge `Scheduled`.
   - Click **Activate** and confirm.
   - **Expected:** Status badge changes to `Active`.
3. **Live Barcode Scan** (`/lecturer/scan`):
   - Select the course and active session.
   - In **USB Scanner** mode, type or paste the student's barcode token into the manual input and click **Record** (or scan with a USB reader / switch to **Camera** mode).
   - **Expected:**
     - **First scan:** Green banner with student name, matric number, course code, and timestamp. Row appears in **Checked-In Students** (`1 checked in`).
     - **Second scan (same token):** Amber **Duplicate Scan** banner (`DUPLICATE_ATTENDANCE`). Headcount stays at `1`.
     - **Invalid token (e.g., `ST-FAKE1234`):** Red error banner (`404`).
4. **Benchmark Mode (Optional)** (`/lecturer/scan`):
   - Expand **Benchmark Mode** on the scanner page (works in both USB and Camera modes).
   - Enable telemetry capture, select test conditions, perform 1–2 scans (and optionally click **Log Failed Decode**).
   - Click **Download CSV** → **Expected:** Downloads an RFC-4180 CSV with 16 columns.
5. **Close the Session** (`/lecturer/sessions`):
   - Click **Close** and confirm.
   - **Expected:** Status changes to `Closed`. Scanning against a closed session returns `409 SESSION_NOT_ACTIVE`.
6. **Course Report & CSV Export** (`/lecturer/reports`):
   - Select the course.
   - **Expected:** Student row shows `1 / 1` attended and `100.0%` AP.
   - Click **Export CSV** → **Expected:** Valid CSV downloads.
7. Sign out.

---

## 3. Test as Student

1. Open `http://localhost:3000/login` and sign in with the **student's email** and saved temporary password.
   - **Expected:** Redirects to `/student/dashboard`.
2. **Verify Dashboard:**
   - Check KPI cards: **Overall AP** (`100.0%`), **Courses Enrolled** (`1`), **Sessions Attended** (`1`).
   - Check **Enrolled Courses** table lists `CSC 401` with `1 / 1` and `100.0%`.
   - Check **Attendance History** table lists the `Present` record with the scan timestamp.
3. **RBAC Check:**
   - Confirm the student cannot access `/admin` or `/lecturer` (redirects away / denies access).

---

## 4. Quick PWA & Offline Check

- Open Chrome DevTools → **Network** → switch to **Offline**.
  - **Expected:** Amber offline banner appears on the page. Switch back to **Online** and confirm it dismisses.
- Open Chrome DevTools → **Application** → **Service Workers**.
  - **Expected:** `sw.js` is activated and running.
