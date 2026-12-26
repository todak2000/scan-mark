import secrets
import string

from fastapi import APIRouter, Depends
from firebase_admin import auth
from google.cloud.firestore import Client
from pydantic import BaseModel, Field

from app.constants import ROLE_ADMIN
from app.dependencies import CurrentUser, require_active_user, require_role
from app.exceptions import NotFoundError
from app.firebase_admin import get_db, init_firebase
from app.schemas.user import UserProfile
from app.services import user_service

router = APIRouter(prefix="/api/users", tags=["Authentication"])

_TEMP_PASSWORD_ALPHABET = string.ascii_letters + string.digits + "!@#$%"


class ResetPasswordRequest(BaseModel):
    new_password: str | None = Field(default=None, min_length=6, max_length=128)


class ResetPasswordResponse(BaseModel):
    uid: str
    temp_password: str


@router.get("/me", response_model=UserProfile)
def get_me(
    current_user: CurrentUser = Depends(require_active_user),
    db: Client = Depends(get_db),
) -> UserProfile:
    """Return the authenticated, active user's profile from Firestore."""
    profile = user_service.get_user_by_uid(db, current_user.uid)
    if profile is None:
        raise NotFoundError(message="User profile not found.")
    return profile


@router.post("/{uid}/reset-password", response_model=ResetPasswordResponse)
def reset_user_password(
    uid: str,
    payload: ResetPasswordRequest | None = None,
    _admin: CurrentUser = Depends(require_role(ROLE_ADMIN)),
) -> ResetPasswordResponse:
    """Admin-only password reset for any user (student, lecturer, or admin)."""
    init_firebase()
    try:
        auth.get_user(uid)
    except auth.UserNotFoundError as exc:
        raise NotFoundError(message=f"User '{uid}' not found.") from exc

    new_password = (
        payload.new_password
        if payload and payload.new_password
        else "".join(secrets.choice(_TEMP_PASSWORD_ALPHABET) for _ in range(12))
    )
    auth.update_user(uid, password=new_password)
    return ResetPasswordResponse(uid=uid, temp_password=new_password)
