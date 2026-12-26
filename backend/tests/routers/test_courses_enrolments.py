from unittest.mock import MagicMock

from fastapi.testclient import TestClient
from google.api_core.exceptions import AlreadyExists

from app.constants import DUPLICATE_COURSE, DUPLICATE_ENROLMENT


def test_create_course_success(admin_client: TestClient, mock_db: MagicMock) -> None:
    """TC05: Admin creates a course with unique composite key and active lecturer."""
    mock_db.collection.return_value.where.return_value.where.return_value.where.return_value.limit.return_value.get.return_value = []

    lecturer_doc = MagicMock()
    lecturer_doc.exists = True
    lecturer_doc.to_dict.return_value = {"lecturer_id": "LEC-123", "is_active": True}
    mock_db.collection.return_value.document.return_value.get.return_value = lecturer_doc

    response = admin_client.post(
        "/api/courses",
        json={
            "course_code": "CSC301",
            "course_title": "Software Engineering",
            "semester": "First",
            "academic_session": "2025/2026",
            "lecturer_id": "LEC-123",
        },
    )

    assert response.status_code == 201
    body = response.json()
    assert body["course_id"].startswith("CRS-")
    assert body["course_code"] == "CSC301"


def test_create_course_duplicate_returns_409(admin_client: TestClient, mock_db: MagicMock) -> None:
    mock_db.collection.return_value.where.return_value.where.return_value.where.return_value.limit.return_value.get.return_value = [
        MagicMock()
    ]

    response = admin_client.post(
        "/api/courses",
        json={
            "course_code": "CSC301",
            "course_title": "Software Engineering",
            "semester": "First",
            "academic_session": "2025/2026",
            "lecturer_id": "LEC-123",
        },
    )

    assert response.status_code == 409
    assert response.json()["error_code"] == DUPLICATE_COURSE


def test_enrol_student_success(admin_client: TestClient, mock_db: MagicMock) -> None:
    """TC05: Deterministic enrolment document written at enrolments/{course_id}_{student_id}."""
    doc = MagicMock()
    doc.exists = True
    mock_db.collection.return_value.document.return_value.get.return_value = doc

    response = admin_client.post(
        "/api/enrolments",
        json={"student_id": "STU-001", "course_id": "CRS-001"},
    )

    assert response.status_code == 201
    body = response.json()
    assert body["enrolment_id"] == "CRS-001_STU-001"
    assert body["is_active"] is True


def test_enrol_student_duplicate_returns_409(admin_client: TestClient, mock_db: MagicMock) -> None:
    doc = MagicMock()
    doc.exists = True
    mock_db.collection.return_value.document.return_value.get.return_value = doc
    mock_db.collection.return_value.document.return_value.create.side_effect = AlreadyExists("exists")

    response = admin_client.post(
        "/api/enrolments",
        json={"student_id": "STU-001", "course_id": "CRS-001"},
    )

    assert response.status_code == 409
    assert response.json()["error_code"] == DUPLICATE_ENROLMENT


def test_create_course_forbidden_for_lecturer(lecturer_client: TestClient) -> None:
    response = lecturer_client.post(
        "/api/courses",
        json={
            "course_code": "CSC302",
            "course_title": "Algorithms",
            "semester": "First",
            "academic_session": "2025/2026",
            "lecturer_id": "LEC-123",
        },
    )
    assert response.status_code == 403
