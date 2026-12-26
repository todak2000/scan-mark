from fastapi import APIRouter, Depends, status
from google.cloud.firestore import Client

from app.constants import ROLE_ADMIN, ROLE_LECTURER
from app.dependencies import CurrentUser, require_role
from app.firebase_admin import get_db
from app.schemas.common import PaginatedResponse
from app.schemas.lecturer import (
    LecturerCreate,
    LecturerCreateResponse,
    LecturerListQuery,
    LecturerResponse,
    LecturerUpdate,
)
from app.services import lecturer_service

router = APIRouter(prefix="/api/lecturers", tags=["Lecturers"])


@router.post("", response_model=LecturerCreateResponse, status_code=status.HTTP_201_CREATED)
def create_lecturer(
    payload: LecturerCreate,
    _admin: CurrentUser = Depends(require_role(ROLE_ADMIN)),
    db: Client = Depends(get_db),
) -> LecturerCreateResponse:
    return lecturer_service.create_lecturer(db, payload)


@router.get("", response_model=PaginatedResponse[LecturerResponse])
def list_lecturers(
    params: LecturerListQuery = Depends(),
    _user: CurrentUser = Depends(require_role(ROLE_ADMIN, ROLE_LECTURER)),
    db: Client = Depends(get_db),
) -> PaginatedResponse[LecturerResponse]:
    return lecturer_service.list_lecturers(
        db,
        department=params.department,
        q=params.q,
        page=params.page,
        page_size=params.page_size,
    )


@router.get("/{lecturer_id}", response_model=LecturerResponse)
def get_lecturer(
    lecturer_id: str,
    _admin: CurrentUser = Depends(require_role(ROLE_ADMIN)),
    db: Client = Depends(get_db),
) -> LecturerResponse:
    return lecturer_service.get_lecturer(db, lecturer_id)


@router.patch("/{lecturer_id}", response_model=LecturerResponse)
def update_lecturer(
    lecturer_id: str,
    payload: LecturerUpdate,
    _admin: CurrentUser = Depends(require_role(ROLE_ADMIN)),
    db: Client = Depends(get_db),
) -> LecturerResponse:
    return lecturer_service.update_lecturer(db, lecturer_id, payload)
