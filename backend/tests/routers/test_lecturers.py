from unittest.mock import MagicMock, patch

from fastapi.testclient import TestClient

from app.constants import DUPLICATE_STAFF_NUMBER


def test_create_lecturer_success(admin_client: TestClient, mock_db: MagicMock) -> None:
    """TC03: Admin provisions lecturer; returns 201 and temp_password."""
    mock_db.collection.return_value.where.return_value.limit.return_value.get.return_value = []
    batch = MagicMock()
    mock_db.batch.return_value = batch

    mock_user = MagicMock()
    mock_user.uid = "lec-uid-1"

    with (
        patch("app.services.lecturer_service.auth.create_user", return_value=mock_user) as mock_create,
        patch("app.services.lecturer_service.auth.set_custom_user_claims") as mock_claims,
    ):
        response = admin_client.post(
            "/api/lecturers",
            json={
                "full_name": "Dr. Ada Lovelace",
                "email": "ada@university.edu",
                "staff_number": "STF-001",
                "department": "Computer Science",
            },
        )

    assert response.status_code == 201
    body = response.json()
    assert body["lecturer_id"].startswith("LEC-")
    assert body["staff_number"] == "STF-001"
    assert len(body["temp_password"]) == 12
    mock_create.assert_called_once()
    mock_claims.assert_called_once_with("lec-uid-1", {"role": "lecturer"})
    batch.commit.assert_called_once()


def test_create_lecturer_duplicate_staff_number_returns_409(
    admin_client: TestClient, mock_db: MagicMock
) -> None:
    mock_db.collection.return_value.where.return_value.limit.return_value.get.return_value = [MagicMock()]

    response = admin_client.post(
        "/api/lecturers",
        json={
            "full_name": "Dup Lecturer",
            "email": "dup@university.edu",
            "staff_number": "STF-001",
            "department": "Computer Science",
        },
    )

    assert response.status_code == 409
    assert response.json()["error_code"] == DUPLICATE_STAFF_NUMBER


def test_create_lecturer_forbidden_for_student(student_client: TestClient) -> None:
    response = student_client.post(
        "/api/lecturers",
        json={
            "full_name": "Test Lecturer",
            "email": "t@university.edu",
            "staff_number": "STF-002",
            "department": "Computer Science",
        },
    )
    assert response.status_code == 403
