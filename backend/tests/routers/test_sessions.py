"""TC06, TC12, TC14: Session creation, state transitions, and authorization."""

from datetime import datetime, timedelta, timezone
from unittest.mock import MagicMock

from app.constants import INVALID_TRANSITION


def _make_doc(data: dict[str, object] | None, exists: bool = True) -> MagicMock:
    doc = MagicMock()
    doc.exists = exists
    doc.to_dict.return_value = data or {}
    return doc


def _setup_course_and_lecturer(
    mock_db: MagicMock,
    course_lecturer_id: str = "LEC-111",
    caller_lecturer_id: str = "LEC-111",
    session_data: dict[str, object] | None = None,
) -> MagicMock:
    courses_col = MagicMock()
    lecturers_col = MagicMock()
    sessions_col = MagicMock()

    course_doc = _make_doc({"course_id": "CRS-111", "lecturer_id": course_lecturer_id})
    courses_col.document.return_value.get.return_value = course_doc

    lec_query = MagicMock()
    lec_query.limit.return_value.get.return_value = [_make_doc({"lecturer_id": caller_lecturer_id})]
    lecturers_col.where.return_value = lec_query

    session_doc_ref = MagicMock()
    if session_data is not None:
        session_doc_ref.get.return_value = _make_doc(session_data)
    else:
        session_doc_ref.get.return_value = _make_doc(None, exists=False)
    sessions_col.document.return_value = session_doc_ref

    sessions_query = MagicMock()
    sessions_query.where.return_value = sessions_query
    sessions_query.get.return_value = [_make_doc(session_data)] if session_data else []
    sessions_col.where.return_value = sessions_query

    def collection_side_effect(name: str) -> MagicMock:
        if name == "courses":
            return courses_col
        if name == "lecturers":
            return lecturers_col
        if name == "attendance_sessions":
            return sessions_col
        return MagicMock()

    mock_db.collection.side_effect = collection_side_effect
    return session_doc_ref


# TC06: Session creation -------------------------------------------------------


def test_create_session_success(lecturer_client, mock_db):
    session_ref = _setup_course_and_lecturer(mock_db)
    now = datetime.now(timezone.utc)
    resp = lecturer_client.post(
        "/api/sessions",
        json={
            "course_id": "CRS-111",
            "title": "Week 1 Lecture",
            "start_time": now.isoformat(),
            "end_time": (now + timedelta(hours=2)).isoformat(),
        },
    )
    assert resp.status_code == 201
    body = resp.json()
    assert body["session_id"].startswith("SES-")
    assert body["status"] == "scheduled"
    assert body["course_id"] == "CRS-111"
    session_ref.set.assert_called_once()


def test_create_session_invalid_time_window(lecturer_client, mock_db):
    _setup_course_and_lecturer(mock_db)
    now = datetime.now(timezone.utc)
    resp = lecturer_client.post(
        "/api/sessions",
        json={
            "course_id": "CRS-111",
            "title": "Bad Window",
            "start_time": (now + timedelta(hours=2)).isoformat(),
            "end_time": now.isoformat(),
        },
    )
    assert resp.status_code == 400


def test_create_session_unassigned_course_forbidden(lecturer_client, mock_db):
    _setup_course_and_lecturer(mock_db, course_lecturer_id="LEC-OTHER", caller_lecturer_id="LEC-111")
    now = datetime.now(timezone.utc)
    resp = lecturer_client.post(
        "/api/sessions",
        json={
            "course_id": "CRS-111",
            "title": "Unauthorized Lecture",
            "start_time": now.isoformat(),
            "end_time": (now + timedelta(hours=1)).isoformat(),
        },
    )
    assert resp.status_code == 403


# TC14: Session state transitions -----------------------------------------------


def test_status_transition_scheduled_to_active_to_closed(lecturer_client, mock_db):
    session_data = {
        "session_id": "SES-111",
        "course_id": "CRS-111",
        "title": "Week 1",
        "status": "scheduled",
        "created_by": "lec-uid-1",
    }
    session_ref = _setup_course_and_lecturer(mock_db, session_data=session_data)

    resp = lecturer_client.patch("/api/sessions/SES-111/status", json={"status": "active"})
    assert resp.status_code == 200
    assert resp.json()["status"] == "active"
    session_ref.update.assert_called_with({"status": "active"})

    session_data["status"] = "active"
    resp2 = lecturer_client.patch("/api/sessions/SES-111/status", json={"status": "closed"})
    assert resp2.status_code == 200
    assert resp2.json()["status"] == "closed"


def test_status_transition_closed_to_active_conflict(lecturer_client, mock_db):
    session_data = {
        "session_id": "SES-111",
        "course_id": "CRS-111",
        "title": "Week 1",
        "status": "closed",
        "created_by": "lec-uid-1",
    }
    _setup_course_and_lecturer(mock_db, session_data=session_data)

    resp = lecturer_client.patch("/api/sessions/SES-111/status", json={"status": "active"})
    assert resp.status_code == 409
    assert resp.json()["error_code"] == INVALID_TRANSITION


# TC12 (authorization): Students cannot create sessions -------------------------


def test_student_cannot_create_session(student_client):
    now = datetime.now(timezone.utc)
    resp = student_client.post(
        "/api/sessions",
        json={
            "course_id": "CRS-111",
            "title": "Student Attempt",
            "start_time": now.isoformat(),
            "end_time": (now + timedelta(hours=1)).isoformat(),
        },
    )
    assert resp.status_code == 403
