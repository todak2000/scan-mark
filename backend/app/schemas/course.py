from datetime import datetime

from pydantic import Field

from app.schemas.common import StrictBaseModel


class CourseCreate(StrictBaseModel):
    course_code: str = Field(min_length=2, max_length=20)
    course_title: str = Field(min_length=2, max_length=150)
    semester: str = Field(min_length=1, max_length=20)
    academic_session: str = Field(min_length=4, max_length=20)
    lecturer_id: str = Field(min_length=4, max_length=40)


class CourseResponse(StrictBaseModel):
    course_id: str
    course_code: str
    course_title: str
    semester: str
    academic_session: str
    lecturer_id: str
    is_active: bool
    created_at: datetime | None = None


class CourseListQuery(StrictBaseModel):
    lecturer_id: str | None = None
    academic_session: str | None = None
    semester: str | None = None
    q: str | None = None
    page: int = Field(default=1, ge=1)
    page_size: int = Field(default=20, ge=1, le=100)
