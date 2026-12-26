from fastapi import APIRouter, Depends, status
from google.cloud.firestore import Client

from app.constants import ROLE_ADMIN, ROLE_LECTURER
from app.dependencies import CurrentUser, require_role
from app.firebase_admin import get_db
from app.schemas.common import PaginatedResponse
from app.schemas.course import CourseCreate, CourseListQuery, CourseResponse
from app.services import course_service

router = APIRouter(prefix="/api/courses", tags=["Courses"])


@router.post("", response_model=CourseResponse, status_code=status.HTTP_201_CREATED)
def create_course(
    payload: CourseCreate,
    _admin: CurrentUser = Depends(require_role(ROLE_ADMIN)),
    db: Client = Depends(get_db),
) -> CourseResponse:
    return course_service.create_course(db, payload)


@router.get("", response_model=PaginatedResponse[CourseResponse])
def list_courses(
    filters: CourseListQuery = Depends(),
    current_user: CurrentUser = Depends(require_role(ROLE_ADMIN, ROLE_LECTURER)),
    db: Client = Depends(get_db),
) -> PaginatedResponse[CourseResponse]:
    return course_service.list_courses(db, filters, current_user)
