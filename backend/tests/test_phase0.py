from fastapi.testclient import TestClient

from app.constants import (
    DUPLICATE_ATTENDANCE,
    DUPLICATE_COURSE,
    DUPLICATE_ENROLMENT,
    DUPLICATE_MATRIC,
    DUPLICATE_STAFF_NUMBER,
    INVALID_TRANSITION,
    NOT_ENROLLED,
    PREFIX_COURSE,
    PREFIX_LECTURER,
    PREFIX_SESSION,
    PREFIX_STUDENT,
    REVOKED_BARCODE,
    SESSION_NOT_ACTIVE,
    STUDENT_NOT_ACTIVE,
)
from app.id_generator import generate_id


def test_health_check(client: TestClient) -> None:
    response = client.get("/api/health")
    assert response.status_code == 200
    assert response.json() == {"status": "ok"}


def test_error_codes_defined() -> None:
    codes = [
        DUPLICATE_ATTENDANCE,
        REVOKED_BARCODE,
        SESSION_NOT_ACTIVE,
        STUDENT_NOT_ACTIVE,
        NOT_ENROLLED,
        INVALID_TRANSITION,
        DUPLICATE_MATRIC,
        DUPLICATE_STAFF_NUMBER,
        DUPLICATE_ENROLMENT,
        DUPLICATE_COURSE,
    ]
    assert all(isinstance(code, str) and len(code) > 0 for code in codes)


def test_id_generator_prefix_and_uniqueness() -> None:
    for prefix in (PREFIX_STUDENT, PREFIX_LECTURER, PREFIX_COURSE, PREFIX_SESSION):
        id_a = generate_id(prefix)
        id_b = generate_id(prefix)
        assert id_a.startswith(prefix)
        assert len(id_a) == len(prefix) + 12
        assert id_a != id_b
