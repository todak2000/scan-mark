from datetime import datetime

from pydantic import BaseModel, Field


class CourseReportSession(BaseModel):
    session_id: str
    title: str
    start_time: datetime | None = None


class CourseReportStudentRow(BaseModel):
    student_id: str
    full_name: str
    matric_number: str
    sessions_attended: int
    sessions_counted: int
    attendance_percentage: float | str
    session_statuses: dict[str, str]


class CourseReport(BaseModel):
    course_id: str
    course_code: str
    course_title: str
    sessions: list[CourseReportSession]
    students: list[CourseReportStudentRow]


class StudentAttendanceRecord(BaseModel):
    record_id: str
    session_id: str
    course_id: str
    course_code: str
    student_id: str = ""
    full_name: str = ""
    matric_number: str = ""
    recorded_at: datetime | None = None
    status: str


class StudentCourseSummary(BaseModel):
    course_id: str
    course_code: str
    course_title: str
    sessions_attended: int
    sessions_counted: int
    attendance_percentage: float | str


class StudentAttendanceHistory(BaseModel):
    student_id: str
    overall_attendance_percentage: float | str
    courses: list[StudentCourseSummary]
    records: list[StudentAttendanceRecord]


class AttendancePercentage(BaseModel):
    student_id: str
    course_id: str
    sessions_attended: int
    sessions_counted: int
    percentage: float | str


class AttendanceLogListQuery(BaseModel):
    session_id: str | None = None
    page: int = Field(default=1, ge=1)
    page_size: int = Field(default=20, ge=1, le=100)


class StudentEnrolmentListQuery(BaseModel):
    page: int = Field(default=1, ge=1)
    page_size: int = Field(default=20, ge=1, le=100)


class StudentEnrolmentSummary(BaseModel):
    course_id: str
    course_code: str
    course_title: str
    enrolled_at: datetime | None = None
    is_active: bool
