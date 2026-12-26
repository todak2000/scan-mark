from datetime import datetime

from pydantic import Field

from app.schemas.common import StrictBaseModel


class LecturerCreate(StrictBaseModel):
    full_name: str = Field(min_length=2, max_length=120)
    email: str = Field(min_length=5, max_length=160)
    staff_number: str = Field(min_length=3, max_length=40)
    department: str = Field(min_length=2, max_length=100)


class LecturerUpdate(StrictBaseModel):
    full_name: str | None = Field(default=None, min_length=2, max_length=120)
    department: str | None = Field(default=None, min_length=2, max_length=100)
    is_active: bool | None = None


class LecturerResponse(StrictBaseModel):
    lecturer_id: str
    uid: str
    full_name: str
    email: str
    staff_number: str
    department: str
    is_active: bool
    created_at: datetime | None = None


class LecturerCreateResponse(LecturerResponse):
    temp_password: str


class LecturerListQuery(StrictBaseModel):
    department: str | None = None
    q: str | None = None
    page: int = Field(default=1, ge=1)
    page_size: int = Field(default=20, ge=1, le=100)
