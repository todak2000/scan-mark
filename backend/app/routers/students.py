from fastapi import APIRouter, Depends, File, UploadFile, status
from google.cloud.firestore import Client

from app.constants import ROLE_ADMIN, ROLE_LECTURER
from app.dependencies import CurrentUser, require_role
from app.firebase_admin import get_db
from app.schemas.common import PaginatedResponse
from app.schemas.student import (
    BulkStudentResult,
    StudentCreate,
    StudentCreateResponse,
    StudentListQuery,
    StudentResponse,
    StudentUpdate,
)
from app.services import student_service

router = APIRouter(prefix="/api/students", tags=["Students"])


@router.post("", response_model=StudentCreateResponse, status_code=status.HTTP_201_CREATED)
def create_student(
    payload: StudentCreate,
    admin: CurrentUser = Depends(require_role(ROLE_ADMIN)),
    db: Client = Depends(get_db),
) -> StudentCreateResponse:
    return student_service.create_student(db, payload, issued_by=admin.uid)


@router.post("/bulk", response_model=BulkStudentResult)
async def bulk_create_students(
    file: UploadFile = File(...),
    admin: CurrentUser = Depends(require_role(ROLE_ADMIN)),
    db: Client = Depends(get_db),
) -> BulkStudentResult:
    content = await file.read()
    return student_service.bulk_create_students(db, content, issued_by=admin.uid)


@router.get("", response_model=PaginatedResponse[StudentResponse])
def list_students(
    params: StudentListQuery = Depends(),
    _user: CurrentUser = Depends(require_role(ROLE_ADMIN, ROLE_LECTURER)),
    db: Client = Depends(get_db),
) -> PaginatedResponse[StudentResponse]:
    return student_service.list_students(
        db,
        department=params.department,
        level=params.level,
        q=params.q,
        page=params.page,
        page_size=params.page_size,
    )


@router.get("/{student_id}", response_model=StudentResponse)
def get_student(
    student_id: str,
    _user: CurrentUser = Depends(require_role(ROLE_ADMIN, ROLE_LECTURER)),
    db: Client = Depends(get_db),
) -> StudentResponse:
    return student_service.get_student(db, student_id)


@router.patch("/{student_id}", response_model=StudentResponse)
def update_student(
    student_id: str,
    payload: StudentUpdate,
    _admin: CurrentUser = Depends(require_role(ROLE_ADMIN)),
    db: Client = Depends(get_db),
) -> StudentResponse:
    return student_service.update_student(db, student_id, payload)
