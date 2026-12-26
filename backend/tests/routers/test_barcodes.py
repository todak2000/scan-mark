from unittest.mock import MagicMock, patch

from fastapi.testclient import TestClient

from app.constants import REVOKED_BARCODE


def test_issue_barcode_success(admin_client: TestClient, mock_db: MagicMock) -> None:
    """TC04: Admin issues a Code 128 barcode for a student."""
    student_doc = MagicMock()
    student_doc.exists = True
    student_doc.to_dict.return_value = {"student_id": "STU-123", "active_barcode_id": None}

    barcode_doc = MagicMock()
    barcode_doc.exists = False

    def doc_side_effect(doc_id: str) -> MagicMock:
        ref = MagicMock()
        if doc_id == "STU-123":
            ref.get.return_value = student_doc
        else:
            ref.get.return_value = barcode_doc
        return ref

    mock_db.collection.return_value.document.side_effect = doc_side_effect
    batch = MagicMock()
    mock_db.batch.return_value = batch

    response = admin_client.post("/api/students/STU-123/barcode")
    assert response.status_code == 201
    body = response.json()
    assert body["barcode_id"].startswith("ST-")
    assert len(body["barcode_id"]) == 11
    assert body["is_active"] is True
    batch.commit.assert_called_once()


def test_reissue_barcode_revokes_old_token(admin_client: TestClient, mock_db: MagicMock) -> None:
    """TC04: Reissuing a barcode atomically revokes the previous active barcode."""
    student_doc = MagicMock()
    student_doc.exists = True
    student_doc.to_dict.return_value = {"student_id": "STU-123", "active_barcode_id": "ST-OLD12345"}

    barcode_doc = MagicMock()
    barcode_doc.exists = False

    def doc_side_effect(doc_id: str) -> MagicMock:
        ref = MagicMock()
        ref.get.return_value = student_doc if doc_id == "STU-123" else barcode_doc
        return ref

    mock_db.collection.return_value.document.side_effect = doc_side_effect
    batch = MagicMock()
    mock_db.batch.return_value = batch

    response = admin_client.post("/api/students/STU-123/barcode")
    assert response.status_code == 201
    assert response.json()["barcode_id"] != "ST-OLD12345"
    # update called for old barcode revocation AND student active_barcode_id
    assert batch.update.call_count == 2
    batch.commit.assert_called_once()


def test_revoke_barcode_success(admin_client: TestClient, mock_db: MagicMock) -> None:
    student_doc = MagicMock()
    student_doc.exists = True
    student_doc.to_dict.return_value = {"student_id": "STU-123", "active_barcode_id": "ST-ABC23456"}
    mock_db.collection.return_value.document.return_value.get.return_value = student_doc
    batch = MagicMock()
    mock_db.batch.return_value = batch

    response = admin_client.delete("/api/students/STU-123/barcode")
    assert response.status_code == 200
    assert response.json()["is_active"] is False
    batch.commit.assert_called_once()


def test_issue_barcode_forbidden_for_lecturer(lecturer_client: TestClient) -> None:
    response = lecturer_client.post("/api/students/STU-123/barcode")
    assert response.status_code == 403


def test_render_revoked_barcode_returns_409(admin_client: TestClient, mock_db: MagicMock) -> None:
    student_doc = MagicMock()
    student_doc.exists = True
    student_doc.to_dict.return_value = {"student_id": "STU-123", "active_barcode_id": "ST-REVOKED1"}

    barcode_doc = MagicMock()
    barcode_doc.exists = True
    barcode_doc.to_dict.return_value = {
        "barcode_id": "ST-REVOKED1",
        "student_id": "STU-123",
        "is_active": False,
        "issued_by": "admin-uid-1",
    }

    def doc_side_effect(doc_id: str) -> MagicMock:
        ref = MagicMock()
        ref.get.return_value = student_doc if doc_id == "STU-123" else barcode_doc
        return ref

    mock_db.collection.return_value.document.side_effect = doc_side_effect

    with patch("app.services.barcode_service.barcode.get_barcode_class"):
        response = admin_client.get("/api/students/STU-123/barcode?format=png")

    assert response.status_code == 409
    assert response.json()["error_code"] == REVOKED_BARCODE
