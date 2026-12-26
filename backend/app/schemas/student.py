from datetime import datetime

from pydantic import Field

from app.schemas.common import StrictBaseModel


class StudentCreate(StrictBaseModel):
    full_name: str = Field(min_length=2, max_length=120)
    email: str = Field(min_length=5, max_length=160)
    matric_number: str = Field(min_length=3, max_length=40)
    department: str = Field(min_length=2, max_length=100)
    level: str = Field(min_length=2, max_length=20)
    issue_barcode: bool = True


class StudentUpdate(StrictBaseModel):
    full_name: str | None = Field(default=None, min_length=2, max_length=120)
    department: str | None = Field(default=None, min_length=2, max_length=100)
    level: str | None = Field(default=None, min_length=2, max_length=20)
    is_active: bool | None = None


class StudentResponse(StrictBaseModel):
    student_id: str
    uid: str
    full_name: str
    email: str
    matric_number: str
    department: str
    level: str
    active_barcode_id: str | None = None
    is_active: bool
    created_at: datetime | None = None


class StudentCreateResponse(StudentResponse):
    temp_password: str


class StudentListQuery(StrictBaseModel):
    department: str | None = None
    level: str | None = None
    q: str | None = None
    page: int = Field(default=1, ge=1)
    page_size: int = Field(default=20, ge=1, le=100)


class BulkStudentRowError(StrictBaseModel):
    row: int
    matric_number: str
    error: str


class BulkStudentResult(StrictBaseModel):
    total: int
    succeeded: int
    failed: int
    errors: list[BulkStudentRowError]
