from unittest.mock import MagicMock

from app.schemas.user import UserCreate
from app.services import user_service


def test_get_user_by_uid_returns_none_when_missing() -> None:
    mock_db = MagicMock()
    doc = MagicMock()
    doc.exists = False
    mock_db.collection.return_value.document.return_value.get.return_value = doc

    result = user_service.get_user_by_uid(mock_db, "missing-uid")
    assert result is None


def test_create_user_writes_expected_document() -> None:
    mock_db = MagicMock()
    payload = UserCreate(
        full_name="Ada Lovelace",
        email="ada@scanmark.test",
        role="lecturer",
    )

    profile = user_service.create_user(mock_db, "uid-123", payload)

    assert profile.uid == "uid-123"
    assert profile.role == "lecturer"
    assert profile.is_active is True
    mock_db.collection.assert_called_once_with("users")
    mock_db.collection.return_value.document.assert_called_once_with("uid-123")
    written = mock_db.collection.return_value.document.return_value.set.call_args[0][0]
    assert written["email"] == "ada@scanmark.test"
    assert written["is_active"] is True
    assert "created_at" in written
