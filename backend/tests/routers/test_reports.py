"""TC15, TC16: Course reporting, CSV export, and privacy enforcement."""

from datetime import datetime, timezone
from unittest.mock import MagicMock

from app.services.report_service import compute_ap_from_sets


def _doc(data: dict[str, object] | None, exists: bool = True) -> MagicMock:
    d = MagicMock()
    d.exists = exists
    d.to_dict.return_value = data or {}
    return d


# Unit: AP calculation edge case ------------------------------------------------


def test_compute_ap_zero_closed_sessions_returns_na():
    sa, sc, ap = compute_ap_from_sets([], None, set())
    assert (sa, sc, ap) == (0, 0, "N/A")


# TC15: Course report JSON and CSV export ----------------------------------------


def test_tc15_course_report_json_and_csv(lecturer_client, mock_db):
    t1 = datetime(2026, 1, 10, 9, 0, tzinfo=timezone.utc)
    t2 = datetime(2026, 1, 17, 9, 0, tzinfo=timezone.utc)

    course_doc = _doc(
        {"course_id": "CRS-1", "course_code": "CSC 401", "course_title": "AI", "lecturer_id": "LEC-1"}
    )
    lec_query = MagicMock()
    lec_query.limit.return_value.get.return_value = [_doc({"lecturer_id": "LEC-1"})]

    closed_query = MagicMock()
    closed_query.where.return_value = closed_query
    closed_query.get.return_value = [
        _doc({"session_id": "SES-1", "title": "Week 1", "start_time": t1, "status": "closed"}),
        _doc({"session_id": "SES-2", "title": "Week 2", "start_time": t2, "status": "closed"}),
    ]

    enr_query = MagicMock()
    enr_query.get.return_value = [
        _doc({"course_id": "CRS-1", "student_id": "STU-1", "enrolled_at": t1, "is_active": True})
    ]

    rec_query = MagicMock()
    rec_query.get.return_value = [
        _doc({"record_id": "SES-1_STU-1", "course_id": "CRS-1", "session_id": "SES-1", "student_id": "STU-1"})
    ]

    student_doc = _doc({"student_id": "STU-1", "full_name": "Ada Lovelace", "matric_number": "210401001"})

    def col_side_effect(name: str) -> MagicMock:
        col = MagicMock()
        if name == "courses":
            col.document.return_value.get.return_value = course_doc
        elif name == "lecturers":
            col.where.return_value = lec_query
        elif name == "attendance_sessions":
            col.where.return_value = closed_query
        elif name == "enrolments":
            col.where.return_value = enr_query
        elif name == "attendance_records":
            col.where.return_value = rec_query
        elif name == "students":
            col.document.return_value.get.return_value = student_doc
        return col

    mock_db.collection.side_effect = col_side_effect

    resp = lecturer_client.get("/api/reports/course/CRS-1?export=json")
    assert resp.status_code == 200
    body = resp.json()
    assert len(body["students"]) == 1
    assert body["students"][0]["sessions_attended"] == 1
    assert body["students"][0]["sessions_counted"] == 2
    assert body["students"][0]["attendance_percentage"] == 50.0

    csv_resp = lecturer_client.get("/api/reports/course/CRS-1?export=csv")
    assert csv_resp.status_code == 200
    assert "text/csv" in csv_resp.headers["content-type"]
    text = csv_resp.text
    assert "\r\n" in text
    assert "210401001,Ada Lovelace,1,2,50.0,present,absent" in text


# TC16: Student cannot view another student's history ---------------------------


def test_tc16_student_cannot_view_other_student_history(student_client, mock_db):
    stu_query = MagicMock()
    stu_query.limit.return_value.get.return_value = [_doc({"student_id": "STU-OWN"})]

    def col_side_effect(name: str) -> MagicMock:
        col = MagicMock()
        if name == "students":
            col.where.return_value = stu_query
        return col

    mock_db.collection.side_effect = col_side_effect

    resp = student_client.get("/api/attendance/student/STU-OTHER")
    assert resp.status_code == 403
