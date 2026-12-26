from datetime import datetime
from typing import Literal

from pydantic import BaseModel, Field

SessionStatus = Literal["scheduled", "active", "closed", "cancelled"]


class SessionListQuery(BaseModel):
    course_id: str = Field(..., min_length=1, max_length=64)
    status: SessionStatus | None = None
    q: str | None = None
    page: int = Field(default=1, ge=1)
    page_size: int = Field(default=20, ge=1, le=100)


class SessionCreate(BaseModel):
    course_id: str = Field(..., min_length=1, max_length=64)
    title: str = Field(..., min_length=1, max_length=200)
    start_time: datetime
    end_time: datetime


class SessionStatusUpdate(BaseModel):
    status: Literal["active", "closed", "cancelled"]


class SessionResponse(BaseModel):
    session_id: str
    course_id: str
    title: str
    status: SessionStatus
    start_time: datetime | None = None
    end_time: datetime | None = None
    created_by: str
    created_at: datetime | None = None
