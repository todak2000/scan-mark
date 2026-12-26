from datetime import datetime, timezone

from firebase_admin import firestore
from google.api_core.exceptions import AlreadyExists
from google.cloud.firestore import Client

from app.config import settings
from app.constants import (
    DUPLICATE_ATTENDANCE,
    NOT_ENROLLED,
    REVOKED_BARCODE,
    ROLE_ADMIN,
    ROLE_LECTURER,
    SESSION_NOT_ACTIVE,
    STUDENT_NOT_ACTIVE,
)
from app.dependencies import CurrentUser
from app.exceptions import ConflictError, ForbiddenError, NotFoundError
from app.schemas.attendance import ScanResponse


def _ensure_utc(value: object) -> datetime | None:
    if not isinstance(value, datetime):
        return None
    if value.tzinfo is None:
        return value.replace(tzinfo=timezone.utc)
    return value.astimezone(timezone.utc)


def _get_lecturer_id_for_uid(db: Client, uid: str) -> str | None:
    lec_docs = db.collection("lecturers").where("uid", "==", uid).limit(1).get()
    if not lec_docs:
        return None
    return str((lec_docs[0].to_dict() or {}).get("lecturer_id", "")) or None


def validate_and_record_scan(
    db: Client,
    barcode_id: str,
    session_id: str,
    current_user: CurrentUser,
) -> ScanResponse:
    """10-step O(1) barcode scan validation and atomic attendance recording."""
    barcode_clean = barcode_id.strip()
    session_clean = session_id.strip()

    # Step 3: Read attendance_sessions/{session_id}
    session_doc = db.collection("attendance_sessions").document(session_clean).get()
    if not session_doc.exists:
        raise NotFoundError(message=f"Session '{session_clean}' not found.")

    session = session_doc.to_dict() or {}
    course_id = str(session.get("course_id", ""))

    # Ownership check: skip only for admin when override flag is explicitly enabled
    is_admin_override = (
        current_user.role == ROLE_ADMIN and settings.admin_scan_override_enabled
    )
    if not is_admin_override:
        if current_user.role == ROLE_ADMIN:
            raise ForbiddenError(
                message="Admin scan override is disabled by configuration.",
            )
        course_doc = db.collection("courses").document(course_id).get()
        if not course_doc.exists:
            raise NotFoundError(message=f"Course '{course_id}' not found.")
        course = course_doc.to_dict() or {}
        if current_user.role == ROLE_LECTURER:
            lecturer_id = _get_lecturer_id_for_uid(db, current_user.uid)
            if not lecturer_id or str(course.get("lecturer_id", "")) != lecturer_id:
                raise ForbiddenError(
                    message="You do not own the course for this session.",
                )
        course_code = str(course.get("course_code", ""))
    else:
        course_doc = db.collection("courses").document(course_id).get()
        course_code = str((course_doc.to_dict() or {}).get("course_code", "")) if course_doc.exists else ""

    session_status = str(session.get("status", ""))
    if session_status != "active":
        raise ConflictError(
            error_code=SESSION_NOT_ACTIVE,
            message=f"Session is not active (current status: {session_status}).",
        )

    now = datetime.now(timezone.utc)
    start_time = _ensure_utc(session.get("start_time"))
    end_time = _ensure_utc(session.get("end_time"))
    if start_time and end_time and not (start_time <= now <= end_time):
        raise ConflictError(
            error_code=SESSION_NOT_ACTIVE,
            message="Current time is outside the session time window.",
        )

    # Step 4: Read barcodes/{barcode_id}
    barcode_doc = db.collection("barcodes").document(barcode_clean).get()
    if not barcode_doc.exists:
        raise NotFoundError(message=f"Barcode '{barcode_clean}' is not registered.")
    barcode = barcode_doc.to_dict() or {}
    if not barcode.get("is_active", False):
        raise ConflictError(
            error_code=REVOKED_BARCODE,
            message="This barcode has been revoked.",
        )

    student_id = str(barcode.get("student_id", ""))

    # Step 5: Read students/{student_id}
    student_doc = db.collection("students").document(student_id).get()
    if not student_doc.exists:
        raise ForbiddenError(
            error_code=STUDENT_NOT_ACTIVE,
            message="Student record not found or inactive.",
        )
    student = student_doc.to_dict() or {}
    if not student.get("is_active", False):
        raise ForbiddenError(
            error_code=STUDENT_NOT_ACTIVE,
            message="Student account is deactivated.",
        )

    # Step 6: Read enrolments/{course_id}_{student_id}
    enrolment_id = f"{course_id}_{student_id}"
    enrolment_doc = db.collection("enrolments").document(enrolment_id).get()
    if not enrolment_doc.exists or not (enrolment_doc.to_dict() or {}).get("is_active", False):
        raise ForbiddenError(
            error_code=NOT_ENROLLED,
            message="Student is not actively enrolled in this course.",
        )

    # Step 7 & 8: Atomic create with deterministic key {session_id}_{student_id}
    record_id = f"{session_clean}_{student_id}"
    record_ref = db.collection("attendance_records").document(record_id)
    record_payload = {
        "record_id": record_id,
        "student_id": student_id,
        "course_id": course_id,
        "session_id": session_clean,
        "barcode_id": barcode_clean,
        "recorded_by": current_user.uid,
        "recorded_at": firestore.SERVER_TIMESTAMP,
        "status": "present",
    }

    try:
        record_ref.create(record_payload)
    except AlreadyExists as exc:
        raise ConflictError(
            error_code=DUPLICATE_ATTENDANCE,
            message="Student has already been marked present for this session.",
        ) from exc

    full_name = str(student.get("full_name", ""))
    matric_number = str(student.get("matric_number", ""))

    return ScanResponse(
        status="present",
        message=f"Attendance recorded for {full_name}.",
        record_id=record_id,
        student_id=student_id,
        full_name=full_name,
        matric_number=matric_number,
        course_id=course_id,
        course_code=course_code,
        session_id=session_clean,
        barcode_id=barcode_clean,
        recorded_at=now,
    )
