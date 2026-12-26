from fastapi import APIRouter, Depends, status
from google.cloud.firestore import Client

from app.constants import ROLE_ADMIN, ROLE_LECTURER
from app.dependencies import CurrentUser, require_role
from app.firebase_admin import get_db
from app.schemas.common import PaginatedResponse
from app.schemas.session import (
    SessionCreate,
    SessionListQuery,
    SessionResponse,
    SessionStatusUpdate,
)
from app.services import session_service

router = APIRouter(prefix="/api/sessions", tags=["Sessions"])


@router.post("", response_model=SessionResponse, status_code=status.HTTP_201_CREATED)
def create_session(
    payload: SessionCreate,
    current_user: CurrentUser = Depends(require_role(ROLE_LECTURER, ROLE_ADMIN)),
    db: Client = Depends(get_db),
) -> SessionResponse:
    return session_service.create_session(db, payload, current_user)


@router.get("", response_model=PaginatedResponse[SessionResponse])
def list_sessions(
    params: SessionListQuery = Depends(),
    current_user: CurrentUser = Depends(require_role(ROLE_LECTURER, ROLE_ADMIN)),
    db: Client = Depends(get_db),
) -> PaginatedResponse[SessionResponse]:
    return session_service.list_sessions(
        db,
        course_id=params.course_id,
        current_user=current_user,
        status_filter=params.status,
        q=params.q,
        page=params.page,
        page_size=params.page_size,
    )


@router.patch("/{session_id}/status", response_model=SessionResponse)
def update_session_status(
    session_id: str,
    payload: SessionStatusUpdate,
    current_user: CurrentUser = Depends(require_role(ROLE_LECTURER, ROLE_ADMIN)),
    db: Client = Depends(get_db),
) -> SessionResponse:
    return session_service.update_session_status(db, session_id, payload.status, current_user)
