from typing import Literal

from fastapi import APIRouter, Depends, Query, Response
from google.cloud.firestore import Client

from app.constants import ROLE_ADMIN, ROLE_LECTURER, ROLE_STUDENT
from app.dependencies import CurrentUser, require_role
from app.firebase_admin import get_db
from app.schemas.common import PaginatedResponse
from app.schemas.report import (
    AttendanceLogListQuery,
    CourseReport,
    StudentAttendanceHistory,
    StudentAttendanceRecord,
)
from app.services import report_service

router = APIRouter(prefix="/api", tags=["Reports"])


@router.get("/reports/course/{course_id}", response_model=CourseReport)
def get_course_report(
    course_id: str,
    export: Literal["json", "csv"] = Query(default="json"),
    current_user: CurrentUser = Depends(require_role(ROLE_LECTURER, ROLE_ADMIN)),
    db: Client = Depends(get_db),
):
    report = report_service.generate_course_report(db, course_id, current_user)
    if export == "csv":
        csv_bytes = report_service.course_report_to_csv(report)
        filename = f"{report.course_code.replace(' ', '_')}_attendance.csv"
        return Response(
            content=csv_bytes,
            media_type="text/csv; charset=utf-8",
            headers={"Content-Disposition": f'attachment; filename="{filename}"'},
        )
    return report


@router.get("/attendance/course/{course_id}", response_model=PaginatedResponse[StudentAttendanceRecord])
def get_course_attendance(
    course_id: str,
    params: AttendanceLogListQuery = Depends(),
    current_user: CurrentUser = Depends(require_role(ROLE_LECTURER, ROLE_ADMIN)),
    db: Client = Depends(get_db),
) -> PaginatedResponse[StudentAttendanceRecord]:
    return report_service.get_course_attendance_logs(
        db, course_id, current_user,
        session_id=params.session_id,
        page=params.page,
        page_size=params.page_size,
    )


@router.get("/attendance/student/{student_id}", response_model=StudentAttendanceHistory)
def get_student_attendance(
    student_id: str,
    course_id: str | None = Query(default=None),
    current_user: CurrentUser = Depends(require_role(ROLE_STUDENT, ROLE_ADMIN)),
    db: Client = Depends(get_db),
) -> StudentAttendanceHistory:
    return report_service.get_student_attendance_history(db, student_id, current_user, course_id)


