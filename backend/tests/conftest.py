from collections.abc import Generator
from unittest.mock import MagicMock

import pytest
from fastapi.testclient import TestClient

from app.constants import ROLE_ADMIN, ROLE_LECTURER, ROLE_STUDENT
from app.dependencies import CurrentUser, get_current_user
from app.firebase_admin import get_db
from app.main import app


@pytest.fixture()
def mock_db() -> MagicMock:
    return MagicMock()


@pytest.fixture()
def client(mock_db: MagicMock) -> Generator[TestClient, None, None]:
    app.dependency_overrides[get_db] = lambda: mock_db
    with TestClient(app) as test_client:
        yield test_client
    app.dependency_overrides.clear()


def _role_client(mock_db: MagicMock, uid: str, email: str, role: str) -> Generator[TestClient, None, None]:
    app.dependency_overrides[get_db] = lambda: mock_db
    app.dependency_overrides[get_current_user] = lambda: CurrentUser(
        uid=uid,
        email=email,
        role=role,
    )
    with TestClient(app) as test_client:
        yield test_client
    app.dependency_overrides.clear()


@pytest.fixture()
def admin_client(mock_db: MagicMock) -> Generator[TestClient, None, None]:
    yield from _role_client(mock_db, "admin-uid-1", "admin@scanmark.test", ROLE_ADMIN)


@pytest.fixture()
def lecturer_client(mock_db: MagicMock) -> Generator[TestClient, None, None]:
    yield from _role_client(mock_db, "lecturer-uid-1", "lecturer@scanmark.test", ROLE_LECTURER)


@pytest.fixture()
def student_client(mock_db: MagicMock) -> Generator[TestClient, None, None]:
    yield from _role_client(mock_db, "student-uid-1", "student@scanmark.test", ROLE_STUDENT)
