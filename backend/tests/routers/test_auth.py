from datetime import datetime, timezone
from unittest.mock import MagicMock

from fastapi.testclient import TestClient

from app.constants import ROLE_ADMIN


def _mock_user_doc(mock_db: MagicMock, exists: bool, data: dict[str, object] | None = None) -> None:
    doc = MagicMock()
    doc.exists = exists
    doc.to_dict.return_value = data or {}
    mock_db.collection.return_value.document.return_value.get.return_value = doc


def test_get_me_unauthenticated_returns_401(client: TestClient) -> None:
    """TC13: Unauthenticated request to /api/users/me returns 401."""
    response = client.get("/api/users/me")
    assert response.status_code == 401


def test_get_me_active_admin_returns_200(admin_client: TestClient, mock_db: MagicMock) -> None:
    """TC01 backend check: Valid active user receives full profile."""
    _mock_user_doc(
        mock_db,
        exists=True,
        data={
            "uid": "admin-uid-1",
            "email": "admin@scanmark.test",
            "full_name": "ScanMark Admin",
            "role": ROLE_ADMIN,
            "is_active": True,
            "created_at": datetime(2026, 1, 1, tzinfo=timezone.utc),
        },
    )

    response = admin_client.get("/api/users/me")
    assert response.status_code == 200
    body = response.json()
    assert body["uid"] == "admin-uid-1"
    assert body["role"] == ROLE_ADMIN
    assert body["is_active"] is True


def test_get_me_deactivated_user_returns_403(admin_client: TestClient, mock_db: MagicMock) -> None:
    """TC02: Deactivated user returns 403."""
    _mock_user_doc(
        mock_db,
        exists=True,
        data={
            "uid": "admin-uid-1",
            "email": "admin@scanmark.test",
            "full_name": "Deactivated Admin",
            "role": ROLE_ADMIN,
            "is_active": False,
        },
    )

    response = admin_client.get("/api/users/me")
    assert response.status_code == 403
    assert response.json()["error_code"] == "FORBIDDEN"


def test_get_me_missing_profile_returns_403(admin_client: TestClient, mock_db: MagicMock) -> None:
    """Missing Firestore user document is rejected by require_active_user with 403."""
    _mock_user_doc(mock_db, exists=False)

    response = admin_client.get("/api/users/me")
    assert response.status_code == 403
