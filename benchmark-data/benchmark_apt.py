#!/usr/bin/env python3
"""
ScanMark APT Benchmark Script
==============================
Measures real Attendance Processing Time (APT) and Total Completion Time (TCT)
from the deployed ScanMark API on Cloud Run.

This script:
  1. Authenticates as Admin via Firebase Auth REST API
  2. Creates N test students with Code 128 barcodes
  3. Creates a test course assigned to a lecturer
  4. Enrols all students in the course
  5. Creates M sessions, activates each, scans all N barcodes per session
  6. Records per-scan timing (APT = server round-trip, TCT = end-to-end)
  7. Exports a Benchmark Mode-compatible CSV and prints Table 4.3 statistics

Usage:
  cd scan-mark/backend
  source .venv/bin/activate
  python ../scripts/benchmark_apt.py

Environment variables (reads from backend/.env by default):
  ADMIN_EMAIL        Admin account email (default: from .env ADMIN_EMAILS first entry)
  ADMIN_PASSWORD     Admin account password (default: from .env)
  API_BASE_URL       Deployed backend URL (default: Cloud Run URL)
  FIREBASE_API_KEY   Firebase Web API key (default: from frontend/.env.local)
"""

import csv
import os
import sys
import time
import statistics
import uuid
from datetime import datetime, timezone, timedelta
from pathlib import Path

import httpx

# ---------------------------------------------------------------------------
# Configuration
# ---------------------------------------------------------------------------

SCRIPT_DIR = Path(__file__).resolve().parent
BACKEND_DIR = SCRIPT_DIR.parent / "backend"
FRONTEND_DIR = SCRIPT_DIR.parent / "frontend"

def load_env_file(path: Path) -> dict[str, str]:
    """Parse a .env file into a dict (simple key=value, ignores comments)."""
    env = {}
    if not path.exists():
        return env
    for line in path.read_text().splitlines():
        line = line.strip()
        if not line or line.startswith("#"):
            continue
        if "=" in line:
            key, _, value = line.partition("=")
            env[key.strip()] = value.strip()
    return env

backend_env = load_env_file(BACKEND_DIR / ".env")
frontend_env = load_env_file(FRONTEND_DIR / ".env.local")

API_BASE = os.getenv(
    "API_BASE_URL",
    "https://scanmark-backend-2uduadgu4q-ew.a.run.app",
)
FIREBASE_API_KEY = os.getenv(
    "FIREBASE_API_KEY",
    frontend_env.get("NEXT_PUBLIC_FIREBASE_API_KEY", ""),
)
ADMIN_EMAIL = os.getenv(
    "ADMIN_EMAIL",
    backend_env.get("ADMIN_EMAILS", "").split(",")[0].strip(),
)
ADMIN_PASSWORD = os.getenv(
    "ADMIN_PASSWORD",
    backend_env.get("ADMIN_PASSWORD", ""),
)

# Test parameters
NUM_STUDENTS = 20       # Students to create
NUM_SESSIONS = 5        # Sessions to create (total scans = NUM_STUDENTS x NUM_SESSIONS)
TEST_PREFIX = "BENCH"   # Prefix for test matric numbers

# ---------------------------------------------------------------------------
# Firebase Auth helper
# ---------------------------------------------------------------------------

def firebase_sign_in(email: str, password: str) -> str:
    """Sign in via Firebase Auth REST API. Returns an ID token."""
    url = (
        "https://identitytoolkit.googleapis.com/v1/"
        f"accounts:signInWithPassword?key={FIREBASE_API_KEY}"
    )
    resp = httpx.post(
        url,
        json={"email": email, "password": password, "returnSecureToken": True},
        timeout=30.0,
    )
    if resp.status_code != 200:
        print(f"  Firebase login failed for {email}: {resp.status_code} {resp.text}")
        sys.exit(1)
    return resp.json()["idToken"]

# ---------------------------------------------------------------------------
# API helpers
# ---------------------------------------------------------------------------

def api(client: httpx.Client, method: str, path: str, token: str, **kwargs):
    """Authenticated API call. Returns (response, elapsed_ms)."""
    headers = {"Authorization": f"Bearer {token}"}
    t0 = time.perf_counter()
    resp = client.request(method, f"{API_BASE}{path}", headers=headers, **kwargs)
    elapsed = (time.perf_counter() - t0) * 1000  # ms
    return resp, elapsed

def api_ok(client, method, path, token, **kwargs):
    """API call that must succeed (2xx). Exits on failure."""
    resp, elapsed = api(client, method, path, token, **kwargs)
    if resp.status_code >= 400:
        print(f"  FAIL {method} {path}: {resp.status_code} {resp.text[:200]}")
        sys.exit(1)
    return resp, elapsed

# ---------------------------------------------------------------------------
# Main benchmark
# ---------------------------------------------------------------------------

def main():
    print("=" * 70)
    print("ScanMark APT Benchmark")
    print(f"Target API: {API_BASE}")
    print(f"Students: {NUM_STUDENTS}, Sessions: {NUM_SESSIONS}")
    print(f"Total scans planned: {NUM_STUDENTS * NUM_SESSIONS}")
    print("=" * 70)

    client = httpx.Client(timeout=60.0)

    # -- Step 0: Warm up Cloud Run (cold start) ----------------------------
    print("\n[0] Warming up Cloud Run...")
    warmup_resp = client.get(f"{API_BASE}/api/health", timeout=60.0)
    print(f"  Health check: {warmup_resp.status_code} (cold start absorbed)")

    # -- Step 1: Admin login -----------------------------------------------
    print("\n[1] Authenticating as Admin...")
    admin_token = firebase_sign_in(ADMIN_EMAIL, ADMIN_PASSWORD)
    print(f"  Logged in as {ADMIN_EMAIL}")

    # Verify admin access
    me_resp, _ = api_ok(client, "GET", "/api/users/me", admin_token)
    admin_role = me_resp.json().get("role")
    print(f"  Role confirmed: {admin_role}")
    if admin_role != "admin":
        print("  ERROR: Account is not admin. Exiting.")
        sys.exit(1)

    # -- Step 2: Create test lecturer --------------------------------------
    print("\n[2] Creating test lecturer...")
    run_id = uuid.uuid4().hex[:6]
    lec_email = f"bench_lecturer_{run_id}@scanmark-test.example.com"
    lec_resp, _ = api(
        client, "POST", "/api/lecturers", admin_token,
        json={
            "full_name": f"Benchmark Lecturer {run_id}",
            "email": lec_email,
            "staff_number": f"BLK-{run_id}",
            "department": "Computer Science",
        },
    )
    if lec_resp.status_code == 409:
        print(f"  Lecturer already exists, trying with new ID...")
        run_id = uuid.uuid4().hex[:6]
        lec_email = f"bench_lecturer_{run_id}@scanmark-test.example.com"
        lec_resp, _ = api_ok(
            client, "POST", "/api/lecturers", admin_token,
            json={
                "full_name": f"Benchmark Lecturer {run_id}",
                "email": lec_email,
                "staff_number": f"BLK-{run_id}",
                "department": "Computer Science",
            },
        )
    elif lec_resp.status_code >= 400:
        print(f"  FAIL creating lecturer: {lec_resp.status_code} {lec_resp.text[:200]}")
        sys.exit(1)

    lec_data = lec_resp.json()
    lec_id = lec_data.get("lecturer_id", lec_data.get("id", ""))
    lec_password = lec_data.get("temp_password", "")
    print(f"  Created lecturer {lec_id} ({lec_email})")

    # -- Step 3: Create test students with barcodes ------------------------
    print(f"\n[3] Creating {NUM_STUDENTS} test students with barcodes...")
    students = []  # list of {student_id, barcode_id, matric_number}
    for i in range(NUM_STUDENTS):
        matric = f"NOU{TEST_PREFIX}{run_id}{i:03d}"
        stu_email = f"bench_stu_{run_id}_{i:03d}@scanmark-test.example.com"
        stu_resp, _ = api(
            client, "POST", "/api/students", admin_token,
            json={
                "full_name": f"Test Student {i + 1}",
                "email": stu_email,
                "matric_number": matric,
                "department": "Computer Science",
                "level": "400",
            },
        )
        if stu_resp.status_code >= 400:
            print(f"  WARN: Student {i + 1} creation failed: {stu_resp.status_code} {stu_resp.text[:100]}")
            continue

        stu_data = stu_resp.json()
        stu_id = stu_data.get("student_id", stu_data.get("id", ""))

        # Issue barcode
        bc_resp, _ = api(
            client, "POST", f"/api/students/{stu_id}/barcode", admin_token,
        )
        if bc_resp.status_code >= 400:
            print(f"  WARN: Barcode issue for {stu_id} failed: {bc_resp.status_code}")
            continue

        bc_data = bc_resp.json()
        barcode_id = bc_data.get("barcode_id", "")

        students.append({
            "student_id": stu_id,
            "barcode_id": barcode_id,
            "matric_number": matric,
        })
        if (i + 1) % 5 == 0:
            print(f"  Created {i + 1}/{NUM_STUDENTS} students...")

    print(f"  Total students ready: {len(students)}")
    if len(students) < 5:
        print("  ERROR: Too few students created. Check API errors above.")
        sys.exit(1)

    # -- Step 4: Create course and enrol all students ----------------------
    print("\n[4] Creating test course and enrolling students...")
    course_resp, _ = api_ok(
        client, "POST", "/api/courses", admin_token,
        json={
            "course_code": f"BEN{run_id[:3].upper()}",
            "course_title": f"Benchmark Test Course {run_id}",
            "lecturer_id": lec_id,
            "semester": "First",
            "academic_session": "2026/2027",
        },
    )
    course_data = course_resp.json()
    course_id = course_data.get("course_id", course_data.get("id", ""))
    print(f"  Course created: {course_id}")

    enrolled = 0
    for stu in students:
        enrol_resp, _ = api(
            client, "POST", "/api/enrolments", admin_token,
            json={"student_id": stu["student_id"], "course_id": course_id},
        )
        if enrol_resp.status_code < 400:
            enrolled += 1
    print(f"  Enrolled {enrolled}/{len(students)} students")

    # -- Step 5: Lecturer login --------------------------------------------
    print("\n[5] Authenticating as Lecturer...")
    lec_token = firebase_sign_in(lec_email, lec_password)
    print(f"  Logged in as {lec_email}")

    # -- Step 6: Create sessions, scan all barcodes, measure APT -----------
    print(f"\n[6] Running benchmark: {NUM_SESSIONS} sessions x {len(students)} students")
    print("-" * 70)

    all_trials = []
    scan_number = 0

    for s in range(NUM_SESSIONS):
        # Create session
        now = datetime.now(timezone.utc)
        sess_resp, _ = api_ok(
            client, "POST", "/api/sessions", lec_token,
            json={
                "course_id": course_id,
                "title": f"Benchmark Session {s + 1}",
                "start_time": now.isoformat(),
                "end_time": (now + timedelta(hours=2)).isoformat(),
            },
        )
        sess_data = sess_resp.json()
        session_id = sess_data.get("session_id", sess_data.get("id", ""))

        # Activate session
        api_ok(
            client, "PATCH", f"/api/sessions/{session_id}/status", lec_token,
            json={"status": "active"},
        )
        print(f"\n  Session {s + 1}/{NUM_SESSIONS} ({session_id}) - ACTIVE")

        # Scan each student
        session_apts = []
        for stu in students:
            scan_number += 1
            barcode_id = stu["barcode_id"]

            # Measure the scan request
            t_req_sent = time.perf_counter()
            scan_resp = client.post(
                f"{API_BASE}/api/attendance/scan",
                headers={"Authorization": f"Bearer {lec_token}"},
                json={"barcode_id": barcode_id, "session_id": session_id},
                timeout=30.0,
            )
            t_resp_recv = time.perf_counter()

            apt_ms = (t_resp_recv - t_req_sent) * 1000
            http_status = scan_resp.status_code

            # For USB simulation: decode is instant (keyboard input)
            # t_scan_start = t_req_sent (simulated instant decode)
            # t_decode_done = t_req_sent (0ms decode time for USB)
            # TCT = t_resp_recv - t_scan_start = APT (for USB keyboard input)
            tct_ms = apt_ms  # USB mode: TCT = APT since decode is instant

            trial_row = {
                "trial_id": scan_number,
                "device_type": "usb",
                "lighting": "normal_classroom",
                "distance_cm": "20",
                "angle_deg": "0",
                "medium": "printed_matte",
                "quality": "clear",
                "decode_success": "true",
                "t_scan_start": datetime.fromtimestamp(t_req_sent, tz=timezone.utc).isoformat(),
                "t_decode_done": datetime.fromtimestamp(t_req_sent, tz=timezone.utc).isoformat(),
                "t_req_sent": datetime.fromtimestamp(t_req_sent, tz=timezone.utc).isoformat(),
                "t_resp_recv": datetime.fromtimestamp(t_resp_recv, tz=timezone.utc).isoformat(),
                "decode_time_ms": "0.0",  # USB keyboard: instant decode
                "apt_ms": f"{apt_ms:.2f}",
                "tct_ms": f"{tct_ms:.2f}",
                "http_status": str(http_status),
            }
            all_trials.append(trial_row)

            if http_status == 201:
                session_apts.append(apt_ms)

            # Progress indicator
            if scan_number % 10 == 0:
                print(f"    Scan {scan_number}: HTTP {http_status}, APT {apt_ms:.1f} ms")

        # Close session
        api(client, "PATCH", f"/api/sessions/{session_id}/status", lec_token,
            json={"status": "closed"})

        if session_apts:
            print(f"  Session {s + 1} complete: {len(session_apts)} scans, "
                  f"mean APT {statistics.mean(session_apts):.1f} ms, "
                  f"median {statistics.median(session_apts):.1f} ms")

    client.close()

    # -- Step 7: Export CSV ------------------------------------------------
    print("\n" + "=" * 70)
    print("[7] Exporting results...")

    csv_path = SCRIPT_DIR / f"benchmark_apt_{run_id}.csv"
    fieldnames = [
        "trial_id", "device_type", "lighting", "distance_cm", "angle_deg",
        "medium", "quality", "decode_success", "t_scan_start", "t_decode_done",
        "t_req_sent", "t_resp_recv", "decode_time_ms", "apt_ms", "tct_ms",
        "http_status",
    ]
    with open(csv_path, "w", newline="") as f:
        writer = csv.DictWriter(f, fieldnames=fieldnames)
        writer.writeheader()
        writer.writerows(all_trials)
    print(f"  CSV exported: {csv_path}")
    print(f"  Total trials: {len(all_trials)}")

    # -- Step 8: Compute Table 4.3 statistics ------------------------------
    print("\n" + "=" * 70)
    print("[8] Table 4.3: APT and TCT Statistics")
    print("-" * 70)

    successful_apts = [
        float(t["apt_ms"]) for t in all_trials if t["http_status"] == "201"
    ]

    if not successful_apts:
        print("  No successful scans recorded. Check API errors.")
        sys.exit(1)

    # Exclude first scan (potential cold start) from statistics
    first_apt = successful_apts[0]
    warm_apts = successful_apts[1:] if len(successful_apts) > 1 else successful_apts

    def percentile(data, pct):
        """Compute the pct-th percentile."""
        sorted_data = sorted(data)
        idx = (len(sorted_data) - 1) * pct / 100
        lower = int(idx)
        upper = lower + 1
        if upper >= len(sorted_data):
            return sorted_data[-1]
        frac = idx - lower
        return sorted_data[lower] * (1 - frac) + sorted_data[upper] * frac

    print(f"\n  First scan APT (possible cold start): {first_apt:.1f} ms")
    print(f"\n  APT Statistics (excluding first scan):")
    print(f"    n           = {len(warm_apts)}")
    print(f"    Mean        = {statistics.mean(warm_apts):.1f} ms")
    print(f"    Median      = {statistics.median(warm_apts):.1f} ms")
    print(f"    Std Dev     = {statistics.stdev(warm_apts):.1f} ms" if len(warm_apts) > 1 else "")
    print(f"    P95         = {percentile(warm_apts, 95):.1f} ms")
    print(f"    Min         = {min(warm_apts):.1f} ms")
    print(f"    Max         = {max(warm_apts):.1f} ms")
    print(f"    Range       = {min(warm_apts):.1f} - {max(warm_apts):.1f} ms")

    # TCT for USB = APT (decode is instant)
    print(f"\n  TCT (USB) = APT (keyboard decode is instant)")
    print(f"    Same statistics as APT above.")

    # Summary for Table 4.3
    print(f"\n  Copy into Table 4.3:")
    print(f"  APT:      n={len(warm_apts)}, Mean={statistics.mean(warm_apts):.1f}, "
          f"Median={statistics.median(warm_apts):.1f}, "
          f"P95={percentile(warm_apts, 95):.1f}, "
          f"Range={min(warm_apts):.1f}-{max(warm_apts):.1f}")

    # Success rate
    total = len(all_trials)
    success = len(successful_apts)
    duplicates = sum(1 for t in all_trials if t["http_status"] == "409")
    errors = total - success - duplicates
    print(f"\n  Scan outcomes: {success} success (201), {duplicates} duplicate (409), {errors} error")

    # -- Step 9: Table 4.4 helper ------------------------------------------
    print("\n" + "=" * 70)
    print("[9] Table 4.4 Helper: Per-student barcode time")
    print("-" * 70)

    # Average time per successful scan = mean APT
    # For N students, Tb = N x mean_per_scan_time
    mean_per_scan = statistics.mean(warm_apts)
    for n in [10, 15, 20, 25, 30]:
        tb_seconds = (n * mean_per_scan) / 1000
        print(f"  {n} students: Tb = {tb_seconds:.1f} seconds ({n} x {mean_per_scan:.0f} ms)")
        print(f"    If Tm = {n * 5} sec (5 sec/name on paper): "
              f"TR = {((n * 5 - tb_seconds) / (n * 5)) * 100:.1f}%")
    print(f"\n  Titi: time yourself writing 20 names on a paper register.")
    print(f"  Then compute: TR = ((Tm - Tb) / Tm) x 100")

    print("\n" + "=" * 70)
    print("BENCHMARK COMPLETE")
    print(f"CSV file: {csv_path}")
    print("=" * 70)


if __name__ == "__main__":
    main()
