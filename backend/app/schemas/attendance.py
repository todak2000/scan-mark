from datetime import datetime

from pydantic import BaseModel, Field


class ScanRequest(BaseModel):
    barcode_id: str = Field(..., min_length=1, max_length=64)
    session_id: str = Field(..., min_length=1, max_length=64)


class ScanResponse(BaseModel):
    status: str = "present"
    message: str
    record_id: str
    student_id: str
    full_name: str
    matric_number: str
    course_id: str
    course_code: str
    session_id: str
    barcode_id: str
    recorded_at: datetime
