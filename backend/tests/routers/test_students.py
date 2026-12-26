from unittest.mock import MagicMock, patch

from fastapi.testclient import TestClient

from app.constants import DUPLICATE_MATRIC


def test_create_student_success(admin_client: TestClient, mock_db: MagicMock) -> None:
    """TC03: Admin provisions student; returns 201 and temp_password."""
    mock_db.collection.return_value.where.return_value.limit.return_value.get.return_value = []
    batch = MagicMock()
    mock_db.batch.return_value = batch

    mock_user = MagicMock()
    mock_user.uid = "stu-uid-1"

    with (
        patch("app.services.student_service.auth.create_user", return_value=mock_user) as mock_create,
        patch("app.services.student_service.auth.set_custom_user_claims") as mock_claims,
    ):
        response = admin_client.post(
            "/api/students",
            json={
                "full_name": "Chidi Okonkwo",
                "email": "chidi@university.edu",
                "matric_number": "CSC/2022/001",
                "department": "Computer Science",
                "level": "300",
                "issue_barcode": False,
            },
        )

    assert response.status_code == 201
    body = response.json()
    assert body["student_id"].startswith("STU-")
    assert body["matric_number"] == "CSC/2022/001"
    assert len(body["temp_password"]) == 12
    mock_create.assert_called_once()
    mock_claims.assert_called_once_with("stu-uid-1", {"role": "student"})
    batch.commit.assert_called_once()


def test_create_student_duplicate_matric_returns_409(admin_client: TestClient, mock_db: MagicMock) -> None:
    mock_db.collection.return_value.where.return_value.limit.return_value.get.return_value = [MagicMock()]

    response = admin_client.post(
        "/api/students",
        json={
            "full_name": "Duplicate Student",
            "email": "dup@university.edu",
            "matric_number": "CSC/2022/001",
            "department": "Computer Science",
            "level": "300",
        },
    )

    assert response.status_code == 409
    assert response.json()["error_code"] == DUPLICATE_MATRIC


def test_create_student_forbidden_for_lecturer(lecturer_client: TestClient) -> None:
    response = lecturer_client.post(
        "/api/students",
        json={
            "full_name": "Test Student",
            "email": "t@university.edu",
            "matric_number": "CSC/2022/002",
            "department": "Computer Science",
            "level": "200",
        },
    )
    assert response.status_code == 403


def test_deactivate_student_syncs_firebase_auth(admin_client: TestClient, mock_db: MagicMock) -> None:
    doc = MagicMock()
    doc.exists = True
    doc.to_dict.return_value = {
        "student_id": "STU-1234567890ab",
        "uid": "stu-uid-1",
        "full_name": "Chidi Okonkwo",
        "email": "chidi@university.edu",
        "matric_number": "CSC/2022/001",
        "department": "Computer Science",
        "level": "300",
        "is_active": True,
    }
    mock_db.collection.return_value.document.return_value.get.return_value = doc
    batch = MagicMock()
    mock_db.batch.return_value = batch

    with patch("app.services.student_service.auth.update_user") as mock_update:
        response = admin_client.patch(
            "/api/students/STU-1234567890ab",
            json={"is_active": False},
        )

    assert response.status_code == 200
    assert response.json()["is_active"] is False
    mock_update.assert_called_once_with("stu-uid-1", disabled=True)
    batch.commit.assert_called_once()
