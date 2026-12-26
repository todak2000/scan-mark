from datetime import datetime

from pydantic import Field

from app.schemas.common import StrictBaseModel


class EnrolmentCreate(StrictBaseModel):
    student_id: str = Field(min_length=4, max_length=40)
    course_id: str = Field(min_length=4, max_length=40)


class EnrolmentUpdate(StrictBaseModel):
    is_active: bool


class EnrolmentResponse(StrictBaseModel):
    enrolment_id: str
    student_id: str
    course_id: str
    is_active: bool
    enrolled_at: datetime | None = None


class EnrolmentListQuery(StrictBaseModel):
    course_id: str | None = None
    student_id: str | None = None
    page: int = Field(default=1, ge=1)
    page_size: int = Field(default=20, ge=1, le=100)


class BulkEnrolmentFailure(StrictBaseModel):
    row: int
    matric_number: str
    reason: str


class BulkEnrolmentResult(StrictBaseModel):
    course_id: str
    enrolled_count: int
    failed_count: int
    enrolled: list[EnrolmentResponse]
    failures: list[BulkEnrolmentFailure]
