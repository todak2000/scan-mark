import csv
import io
from datetime import datetime, timezone

from google.cloud.firestore import Client

from app.constants import ROLE_LECTURER, ROLE_STUDENT
from app.dependencies import CurrentUser
from app.exceptions import ForbiddenError, NotFoundError
from app.schemas.common import PaginatedResponse
from app.schemas.report import (
    CourseReport,
    CourseReportSession,
    CourseReportStudentRow,
    StudentAttendanceHistory,
    StudentAttendanceRecord,
    StudentCourseSummary,
    StudentEnrolmentSummary,
)
from app.services.search_utils import paginate_query


def _to_utc(value: object) -> datetime | None:
    if not isinstance(value, datetime):
        return None
    if value.tzinfo is None:
        return value.replace(tzinfo=timezone.utc)
    return value.astimezone(timezone.utc)


def _get_lecturer_id_for_uid(db: Client, uid: str) -> str | None:
    docs = db.collection("lecturers").where("uid", "==", uid).limit(1).get()
    if not docs:
        return None
    return str((docs[0].to_dict() or {}).get("lecturer_id", "")) or None


def _get_student_id_for_uid(db: Client, uid: str) -> str | None:
    docs = db.collection("students").where("uid", "==", uid).limit(1).get()
    if not docs:
        return None
    return str((docs[0].to_dict() or {}).get("student_id", "")) or None


def _ensure_course_access(db: Client, course_id: str, current_user: CurrentUser) -> dict[str, object]:
    course_doc = db.collection("courses").document(course_id).get()
    if not course_doc.exists:
        raise NotFoundError(message=f"Course '{course_id}' not found.")
    course = course_doc.to_dict() or {}
    if current_user.role == ROLE_LECTURER:
        lec_id = _get_lecturer_id_for_uid(db, current_user.uid)
        if not lec_id or str(course.get("lecturer_id", "")) != lec_id:
            raise ForbiddenError(message="You do not have access to this course report.")
    return course


def _resolve_student_id(db: Client, student_id: str, current_user: CurrentUser) -> str:
    if current_user.role == ROLE_STUDENT:
        own_id = _get_student_id_for_uid(db, current_user.uid)
        if not own_id:
            raise ForbiddenError(message="Student profile not found for this account.")
        if student_id != own_id and student_id != current_user.uid:
            raise ForbiddenError(message="You can only view your own attendance records.")
        return own_id
    return student_id


def compute_ap_from_sets(
    closed_sessions: list[dict[str, object]],
    enrolled_at: datetime | None,
    attended_session_ids: set[str],
) -> tuple[int, int, float | str]:
    """Compute (Sa, Sc, AP) excluding cancelled/scheduled/active sessions."""
    eligible_ids: list[str] = []
    for s in closed_sessions:
        sid = str(s.get("session_id", ""))
        s_start = _to_utc(s.get("start_time"))
        if (
            enrolled_at is None
            or s_start is None
            or s_start >= enrolled_at
            or sid in attended_session_ids
        ):
            eligible_ids.append(sid)

    sc = len(eligible_ids)
    if sc == 0:
        return 0, 0, "N/A"
    sa = sum(1 for sid in eligible_ids if sid in attended_session_ids)
    ap = round((sa / sc) * 100.0, 2)
    return sa, sc, ap


def generate_course_report(
    db: Client,
    course_id: str,
    current_user: CurrentUser,
) -> CourseReport:
    course = _ensure_course_access(db, course_id, current_user)

    closed_docs = (
        db.collection("attendance_sessions")
        .where("course_id", "==", course_id)
        .where("status", "==", "closed")
        .get()
    )
    closed_sessions = [d.to_dict() or {} for d in closed_docs if d.exists]

    enrolment_docs = (
        db.collection("enrolments")
        .where("course_id", "==", course_id)
        .get()
    )
    enrolments = [d.to_dict() or {} for d in enrolment_docs if d.exists]

    record_docs = (
        db.collection("attendance_records")
        .where("course_id", "==", course_id)
        .get()
    )
    attended_by_student: dict[str, set[str]] = {}
    for d in record_docs:
        if not d.exists:
            continue
        rec = d.to_dict() or {}
        sid = str(rec.get("student_id", ""))
        ses_id = str(rec.get("session_id", ""))
        attended_by_student.setdefault(sid, set()).add(ses_id)

    rows: list[CourseReportStudentRow] = []
    for enr in enrolments:
        student_id = str(enr.get("student_id", ""))
        student_doc = db.collection("students").document(student_id).get()
        student = student_doc.to_dict() or {} if student_doc.exists else {}

        enrolled_at = _to_utc(enr.get("enrolled_at"))
        attended_set = attended_by_student.get(student_id, set())
        sa, sc, ap = compute_ap_from_sets(closed_sessions, enrolled_at, attended_set)

        statuses: dict[str, str] = {}
        for s in closed_sessions:
            ses_id = str(s.get("session_id", ""))
            statuses[ses_id] = "present" if ses_id in attended_set else "absent"

        rows.append(
            CourseReportStudentRow(
                student_id=student_id,
                full_name=str(student.get("full_name", "")),
                matric_number=str(student.get("matric_number", "")),
                sessions_attended=sa,
                sessions_counted=sc,
                attendance_percentage=ap,
                session_statuses=statuses,
            )
        )

    return CourseReport(
        course_id=course_id,
        course_code=str(course.get("course_code", "")),
        course_title=str(course.get("course_title", "")),
        sessions=[
            CourseReportSession(
                session_id=str(s.get("session_id", "")),
                title=str(s.get("title", "")),
                start_time=_to_utc(s.get("start_time")),
            )
            for s in closed_sessions
        ],
        students=rows,
    )


def course_report_to_csv(report: CourseReport) -> bytes:
    """Serialize a CourseReport to RFC-4180 CSV bytes."""
    buf = io.StringIO()
    writer = csv.writer(buf, lineterminator="\r\n")

    header = [
        "student_id",
        "matric_number",
        "full_name",
        "sessions_attended",
        "sessions_counted",
        "attendance_percentage",
        *[s.title or s.session_id for s in report.sessions],
    ]
    writer.writerow(header)

    for row in report.students:
        writer.writerow(
            [
                row.student_id,
                row.matric_number,
                row.full_name,
                row.sessions_attended,
                row.sessions_counted,
                row.attendance_percentage,
                *[row.session_statuses.get(s.session_id, "absent") for s in report.sessions],
            ]
        )

    return buf.getvalue().encode("utf-8")


def get_course_attendance_logs(
    db: Client,
    course_id: str,
    current_user: CurrentUser,
    session_id: str | None = None,
    page: int = 1,
    page_size: int = 20,
) -> PaginatedResponse[StudentAttendanceRecord]:
    course = _ensure_course_access(db, course_id, current_user)
    course_code = str(course.get("course_code", ""))

    base = db.collection("attendance_records").where("course_id", "==", course_id)
    if session_id:
        base = base.where("session_id", "==", session_id)

    student_cache: dict[str, dict[str, object]] = {}

    def _transform(rec: dict[str, object]) -> StudentAttendanceRecord:
        sid = str(rec.get("student_id", ""))
        if sid and sid not in student_cache:
            s_doc = db.collection("students").document(sid).get()
            student_cache[sid] = s_doc.to_dict() or {} if s_doc.exists else {}
        stu = student_cache.get(sid, {})
        return StudentAttendanceRecord(
            record_id=str(rec.get("record_id", "")),
            session_id=str(rec.get("session_id", "")),
            course_id=course_id,
            course_code=course_code,
            student_id=sid,
            full_name=str(stu.get("full_name", "")),
            matric_number=str(stu.get("matric_number", "")),
            recorded_at=_to_utc(rec.get("recorded_at")),
            status=str(rec.get("status", "present")),
        )

    return paginate_query(base, page, page_size, _transform, order_field="recorded_at")


def get_student_attendance_history(
    db: Client,
    student_id: str,
    current_user: CurrentUser,
    course_id: str | None = None,
) -> StudentAttendanceHistory:
    student_id = _resolve_student_id(db, student_id, current_user)

    enr_query = db.collection("enrolments").where("student_id", "==", student_id)
    if course_id:
        enr_query = enr_query.where("course_id", "==", course_id)
    enr_docs = [d.to_dict() or {} for d in enr_query.get() if d.exists]

    rec_query = db.collection("attendance_records").where("student_id", "==", student_id)
    if course_id:
        rec_query = rec_query.where("course_id", "==", course_id)
    rec_docs = [d.to_dict() or {} for d in rec_query.get() if d.exists]

    attended_by_course: dict[str, set[str]] = {}
    for rec in rec_docs:
        cid = str(rec.get("course_id", ""))
        attended_by_course.setdefault(cid, set()).add(str(rec.get("session_id", "")))

    course_codes: dict[str, str] = {}
    summaries: list[StudentCourseSummary] = []
    total_sa = 0
    total_sc = 0

    for enr in enr_docs:
        cid = str(enr.get("course_id", ""))
        c_doc = db.collection("courses").document(cid).get()
        c_data = c_doc.to_dict() or {} if c_doc.exists else {}
        c_code = str(c_data.get("course_code", cid))
        c_title = str(c_data.get("course_title", ""))
        course_codes[cid] = c_code

        closed_docs = (
            db.collection("attendance_sessions")
            .where("course_id", "==", cid)
            .where("status", "==", "closed")
            .get()
        )
        closed_sessions = [d.to_dict() or {} for d in closed_docs if d.exists]
        sa, sc, ap = compute_ap_from_sets(
            closed_sessions,
            _to_utc(enr.get("enrolled_at")),
            attended_by_course.get(cid, set()),
        )
        total_sa += sa
        total_sc += sc
        summaries.append(
            StudentCourseSummary(
                course_id=cid,
                course_code=c_code,
                course_title=c_title,
                sessions_attended=sa,
                sessions_counted=sc,
                attendance_percentage=ap,
            )
        )

    overall_ap: float | str = round((total_sa / total_sc) * 100.0, 2) if total_sc > 0 else "N/A"
    records = [
        StudentAttendanceRecord(
            record_id=str(r.get("record_id", "")),
            session_id=str(r.get("session_id", "")),
            course_id=str(r.get("course_id", "")),
            course_code=course_codes.get(str(r.get("course_id", "")), ""),
            recorded_at=_to_utc(r.get("recorded_at")),
            status=str(r.get("status", "present")),
        )
        for r in rec_docs
    ]

    return StudentAttendanceHistory(
        student_id=student_id,
        overall_attendance_percentage=overall_ap,
        courses=summaries,
        records=records,
    )


def get_student_enrolments(
    db: Client,
    student_id: str,
    current_user: CurrentUser,
    page: int = 1,
    page_size: int = 20,
) -> PaginatedResponse[StudentEnrolmentSummary]:
    student_id = _resolve_student_id(db, student_id, current_user)
    base = db.collection("enrolments").where("student_id", "==", student_id)

    def _transform(enr: dict[str, object]) -> StudentEnrolmentSummary:
        cid = str(enr.get("course_id", ""))
        c_doc = db.collection("courses").document(cid).get()
        c_data = c_doc.to_dict() or {} if c_doc.exists else {}
        return StudentEnrolmentSummary(
            course_id=cid,
            course_code=str(c_data.get("course_code", cid)),
            course_title=str(c_data.get("course_title", "")),
            enrolled_at=_to_utc(enr.get("enrolled_at")),
            is_active=bool(enr.get("is_active", True)),
        )

    return paginate_query(base, page, page_size, _transform, order_field="enrolled_at")
