"""TC07, TC08, TC09, TC10, TC11, TC18: Attendance scanning and validation."""

from datetime import datetime, timedelta, timezone
from unittest.mock import MagicMock

from google.api_core.exceptions import AlreadyExists

from app.constants import (
    DUPLICATE_ATTENDANCE,
    NOT_ENROLLED,
    REVOKED_BARCODE,
    SESSION_NOT_ACTIVE,
    STUDENT_NOT_ACTIVE,
)


def _doc(data: dict[str, object] | None, exists: bool = True) -> MagicMock:
    d = MagicMock()
    d.exists = exists
    d.to_dict.return_value = data or {}
    return d


def _setup_scan_db(
    mock_db: MagicMock,
    *,
    session_status: str = "active",
    barcode_exists: bool = True,
    barcode_active: bool = True,
    student_active: bool = True,
    enrolled: bool = True,
    duplicate: bool = False,
) -> MagicMock:
    now = datetime.now(timezone.utc)

    session_doc = _doc(
        {
            "session_id": "SES-1",
            "course_id": "CRS-1",
            "status": session_status,
            "start_time": now - timedelta(minutes=10),
            "end_time": now + timedelta(minutes=50),
        }
    )
    course_doc = _doc(
        {
            "course_id": "CRS-1",
            "course_code": "CSC 401",
            "lecturer_id": "LEC-1",
        }
    )
    lec_query = MagicMock()
    lec_query.limit.return_value.get.return_value = [_doc({"lecturer_id": "LEC-1"})]

    barcode_doc = _doc(
        {"barcode_id": "ST-ABCD2345", "student_id": "STU-1", "is_active": barcode_active},
        exists=barcode_exists,
    )
    student_doc = _doc(
        {
            "student_id": "STU-1",
            "full_name": "Ada Lovelace",
            "matric_number": "210401001",
            "is_active": student_active,
        }
    )
    enrolment_doc = _doc(
        {"course_id": "CRS-1", "student_id": "STU-1", "is_active": enrolled},
        exists=enrolled,
    )

    record_ref = MagicMock()
    if duplicate:
        record_ref.create.side_effect = AlreadyExists("already exists")

    def collection_side_effect(name: str) -> MagicMock:
        col = MagicMock()
        if name == "attendance_sessions":
            col.document.return_value.get.return_value = session_doc
        elif name == "courses":
            col.document.return_value.get.return_value = course_doc
        elif name == "lecturers":
            col.where.return_value = lec_query
        elif name == "barcodes":
            col.document.return_value.get.return_value = barcode_doc
        elif name == "students":
            col.document.return_value.get.return_value = student_doc
        elif name == "enrolments":
            col.document.return_value.get.return_value = enrolment_doc
        elif name == "attendance_records":
            col.document.return_value = record_ref
        return col

    mock_db.collection.side_effect = collection_side_effect
    return record_ref


# TC07: Valid scan records attendance -------------------------------------------


def test_tc07_valid_scan_records_attendance(lecturer_client, mock_db):
    record_ref = _setup_scan_db(mock_db)
    resp = lecturer_client.post(
        "/api/attendance/scan",
        json={"barcode_id": "ST-ABCD2345", "session_id": "SES-1"},
    )
    assert resp.status_code == 201
    body = resp.json()
    assert body["record_id"] == "SES-1_STU-1"
    assert body["full_name"] == "Ada Lovelace"
    assert body["matric_number"] == "210401001"
    assert body["course_code"] == "CSC 401"
    record_ref.create.assert_called_once()


# TC08: Unregistered barcode returns 404 ----------------------------------------


def test_tc08_unregistered_barcode_404(lecturer_client, mock_db):
    record_ref = _setup_scan_db(mock_db, barcode_exists=False)
    resp = lecturer_client.post(
        "/api/attendance/scan",
        json={"barcode_id": "ST-UNKNOWN", "session_id": "SES-1"},
    )
    assert resp.status_code == 404
    record_ref.create.assert_not_called()


# TC09: Revoked barcode returns 409 ---------------------------------------------


def test_tc09_revoked_barcode_409(lecturer_client, mock_db):
    record_ref = _setup_scan_db(mock_db, barcode_active=False)
    resp = lecturer_client.post(
        "/api/attendance/scan",
        json={"barcode_id": "ST-ABCD2345", "session_id": "SES-1"},
    )
    assert resp.status_code == 409
    assert resp.json()["error_code"] == REVOKED_BARCODE
    record_ref.create.assert_not_called()


# TC10: Duplicate scan returns 409 -----------------------------------------------


def test_tc10_duplicate_scan_409(lecturer_client, mock_db):
    _setup_scan_db(mock_db, duplicate=True)
    resp = lecturer_client.post(
        "/api/attendance/scan",
        json={"barcode_id": "ST-ABCD2345", "session_id": "SES-1"},
    )
    assert resp.status_code == 409
    assert resp.json()["error_code"] == DUPLICATE_ATTENDANCE


# TC11: Deactivated student forbidden -------------------------------------------


def test_tc11_deactivated_student_403(lecturer_client, mock_db):
    record_ref = _setup_scan_db(mock_db, student_active=False)
    resp = lecturer_client.post(
        "/api/attendance/scan",
        json={"barcode_id": "ST-ABCD2345", "session_id": "SES-1"},
    )
    assert resp.status_code == 403
    assert resp.json()["error_code"] == STUDENT_NOT_ACTIVE
    record_ref.create.assert_not_called()


# TC11: Unenrolled student forbidden --------------------------------------------


def test_tc11_unenrolled_student_403(lecturer_client, mock_db):
    record_ref = _setup_scan_db(mock_db, enrolled=False)
    resp = lecturer_client.post(
        "/api/attendance/scan",
        json={"barcode_id": "ST-ABCD2345", "session_id": "SES-1"},
    )
    assert resp.status_code == 403
    assert resp.json()["error_code"] == NOT_ENROLLED
    record_ref.create.assert_not_called()


# TC12: Inactive session returns 409 (via scan path) ----------------------------


def test_tc12_inactive_session_409(lecturer_client, mock_db):
    record_ref = _setup_scan_db(mock_db, session_status="closed")
    resp = lecturer_client.post(
        "/api/attendance/scan",
        json={"barcode_id": "ST-ABCD2345", "session_id": "SES-1"},
    )
    assert resp.status_code == 409
    assert resp.json()["error_code"] == SESSION_NOT_ACTIVE
    record_ref.create.assert_not_called()
