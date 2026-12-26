from collections.abc import Callable
from dataclasses import dataclass

from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from firebase_admin import auth
from google.cloud.firestore import Client

from app.constants import FORBIDDEN, UNAUTHORIZED
from app.exceptions import ForbiddenError
from app.firebase_admin import get_db, init_firebase

_bearer_scheme = HTTPBearer(auto_error=False)


@dataclass(frozen=True)
class CurrentUser:
    uid: str
    email: str | None
    role: str


def get_current_user(
    credentials: HTTPAuthorizationCredentials | None = Depends(_bearer_scheme),
) -> CurrentUser:
    """Verify Firebase ID token and extract uid and role custom claim."""
    if credentials is None or not credentials.credentials:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail={"error_code": UNAUTHORIZED, "message": "Missing authentication token."},
        )

    try:
        init_firebase()
        decoded = auth.verify_id_token(credentials.credentials)
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail={"error_code": UNAUTHORIZED, "message": f"Invalid or expired token: {type(exc).__name__}: {exc}"},
        ) from exc

    role = decoded.get("role")
    if not isinstance(role, str) or not role:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail={"error_code": FORBIDDEN, "message": "User role claim is missing."},
        )

    return CurrentUser(
        uid=decoded["uid"],
        email=decoded.get("email"),
        role=role,
    )


def require_role(*roles: str) -> Callable[[CurrentUser], CurrentUser]:
    """Return a dependency that enforces the caller holds one of the allowed roles."""
    def _checker(current_user: CurrentUser = Depends(get_current_user)) -> CurrentUser:
        if current_user.role not in roles:
            raise ForbiddenError(message="You do not have permission to perform this action.")
        return current_user

    return _checker


def require_active_user(
    current_user: CurrentUser = Depends(get_current_user),
    db: Client = Depends(get_db),
) -> CurrentUser:
    """Ensure the authenticated user's Firestore record is active."""
    doc = db.collection("users").document(current_user.uid).get()
    if not doc.exists or not doc.to_dict().get("is_active", False):
        raise ForbiddenError(message="User account is deactivated.")
    return current_user
