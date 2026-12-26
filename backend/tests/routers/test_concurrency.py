import threading
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timedelta, timezone
from unittest.mock import MagicMock

from google.api_core.exceptions import AlreadyExists

from app.constants import DUPLICATE_ATTENDANCE


def _doc(data: dict[str, object] | None, exists: bool = True) -> MagicMock:
    d = MagicMock()
    d.exists = exists
    d.to_dict.return_value = data or {}
    return d


def test_tc17_ten_concurrent_scans_produce_one_record(lecturer_client, mock_db):
    now = datetime.now(timezone.utc)
    lock = threading.Lock()
    store: dict[str, dict[str, object]] = {}

    session_doc = _doc(
        {
            "session_id": "SES-17",
            "course_id": "CRS-17",
            "status": "active",
            "start_time": now - timedelta(minutes=10),
            "end_time": now + timedelta(minutes=50),
        }
    )
    course_doc = _doc(
        {"course_id": "CRS-17", "course_code": "CSC 401", "lecturer_id": "LEC-1"}
    )
    lec_query = MagicMock()
    lec_query.limit.return_value.get.return_value = [_doc({"lecturer_id": "LEC-1"})]

    barcode_doc = _doc(
        {"barcode_id": "ST-CONC1234", "student_id": "STU-17", "is_active": True}
    )
    student_doc = _doc(
        {
            "student_id": "STU-17",
            "full_name": "Grace Hopper",
            "matric_number": "210401017",
            "is_active": True,
        }
    )
    enrolment_doc = _doc(
        {"course_id": "CRS-17", "student_id": "STU-17", "is_active": True}
    )

    def make_record_ref(record_id: str) -> MagicMock:
        ref = MagicMock()

        def atomic_create(payload: dict[str, object]) -> None:
            with lock:
                if record_id in store:
                    raise AlreadyExists(f"{record_id} already exists")
                store[record_id] = payload

        ref.create.side_effect = atomic_create
        return ref

    def col_side_effect(name: str) -> MagicMock:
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
            col.document.side_effect = make_record_ref
        return col

    mock_db.collection.side_effect = col_side_effect

    def send_scan(_: int):
        return lecturer_client.post(
            "/api/attendance/scan",
            json={"barcode_id": "ST-CONC1234", "session_id": "SES-17"},
        )

    with ThreadPoolExecutor(max_workers=10) as pool:
        responses = list(pool.map(send_scan, range(10)))

    created = [r for r in responses if r.status_code == 201]
    duplicates = [
        r
        for r in responses
        if r.status_code == 409 and r.json().get("error_code") == DUPLICATE_ATTENDANCE
    ]

    assert len(created) == 1
    assert len(duplicates) == 9
    assert len(store) == 1
    assert "SES-17_STU-17" in store
