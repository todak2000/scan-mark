from fastapi import APIRouter, Depends, File, Form, Query, UploadFile, status
from google.cloud.firestore import Client

from app.constants import ROLE_ADMIN, ROLE_LECTURER, ROLE_STUDENT
from app.dependencies import CurrentUser, require_role
from app.firebase_admin import get_db
from app.schemas.common import PaginatedResponse
from app.schemas.enrolment import (
    BulkEnrolmentResult,
    EnrolmentCreate,
    EnrolmentListQuery,
    EnrolmentResponse,
    EnrolmentUpdate,
)
from app.schemas.report import StudentEnrolmentListQuery, StudentEnrolmentSummary
from app.services import enrolment_service, report_service

router = APIRouter(prefix="/api/enrolments", tags=["Enrolments"])

student_enrolments_router = APIRouter(prefix="/api", tags=["Enrolments"])


@router.post("", response_model=EnrolmentResponse, status_code=status.HTTP_201_CREATED)
def enrol_student(
    payload: EnrolmentCreate,
    _admin: CurrentUser = Depends(require_role(ROLE_ADMIN)),
    db: Client = Depends(get_db),
) -> EnrolmentResponse:
    return enrolment_service.enrol_student(db, student_id=payload.student_id, course_id=payload.course_id)


@router.post("/bulk", response_model=BulkEnrolmentResult, status_code=status.HTTP_201_CREATED)
async def bulk_enrol(
    course_id: str = Form(...),
    file: UploadFile = File(...),
    _admin: CurrentUser = Depends(require_role(ROLE_ADMIN)),
    db: Client = Depends(get_db),
) -> BulkEnrolmentResult:
    content = await file.read()
    return enrolment_service.bulk_enrol(db, course_id=course_id, csv_bytes=content)


@router.get("", response_model=PaginatedResponse[EnrolmentResponse])
def list_enrolments(
    params: EnrolmentListQuery = Depends(),
    current_user: CurrentUser = Depends(require_role(ROLE_ADMIN, ROLE_LECTURER)),
    db: Client = Depends(get_db),
) -> PaginatedResponse[EnrolmentResponse]:
    return enrolment_service.list_enrolments(
        db,
        current_user=current_user,
        course_id=params.course_id,
        student_id=params.student_id,
        page=params.page,
        page_size=params.page_size,
    )


@router.patch("/{enrolment_id}", response_model=EnrolmentResponse)
def update_enrolment(
    enrolment_id: str,
    payload: EnrolmentUpdate,
    _admin: CurrentUser = Depends(require_role(ROLE_ADMIN)),
    db: Client = Depends(get_db),
) -> EnrolmentResponse:
    return enrolment_service.update_enrolment(db, enrolment_id=enrolment_id, is_active=payload.is_active)


@student_enrolments_router.get(
    "/students/{student_id}/enrolments",
    response_model=PaginatedResponse[StudentEnrolmentSummary],
)
def get_student_enrolments(
    student_id: str,
    params: StudentEnrolmentListQuery = Depends(),
    current_user: CurrentUser = Depends(require_role(ROLE_STUDENT, ROLE_ADMIN)),
    db: Client = Depends(get_db),
) -> PaginatedResponse[StudentEnrolmentSummary]:
    return report_service.get_student_enrolments(
        db, student_id, current_user, page=params.page, page_size=params.page_size,
    )
