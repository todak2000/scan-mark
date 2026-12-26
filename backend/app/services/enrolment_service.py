import csv
import io

from firebase_admin import firestore
from google.api_core.exceptions import AlreadyExists
from google.cloud.firestore import Client

from app.constants import DUPLICATE_ENROLMENT, ROLE_LECTURER
from app.dependencies import CurrentUser
from app.exceptions import ConflictError, ForbiddenError, NotFoundError
from app.schemas.common import PaginatedResponse
from app.schemas.enrolment import (
    BulkEnrolmentFailure,
    BulkEnrolmentResult,
    EnrolmentResponse,
)
from app.services.search_utils import paginate_query


def _to_response(data: dict[str, object]) -> EnrolmentResponse:
    return EnrolmentResponse(
        enrolment_id=str(data["enrolment_id"]),
        student_id=str(data["student_id"]),
        course_id=str(data["course_id"]),
        is_active=bool(data.get("is_active", False)),
        enrolled_at=data.get("enrolled_at"),  # type: ignore[arg-type]
    )


def enrol_student(db: Client, student_id: str, course_id: str) -> EnrolmentResponse:
    """Write deterministic enrolment document enrolments/{course_id}_{student_id}."""
    course_doc = db.collection("courses").document(course_id).get()
    if not course_doc.exists:
        raise NotFoundError(message=f"Course '{course_id}' not found.")

    student_doc = db.collection("students").document(student_id).get()
    if not student_doc.exists:
        raise NotFoundError(message=f"Student '{student_id}' not found.")

    enrolment_id = f"{course_id}_{student_id}"
    doc_ref = db.collection("enrolments").document(enrolment_id)
    payload = {
        "enrolment_id": enrolment_id,
        "student_id": student_id,
        "course_id": course_id,
        "is_active": True,
        "enrolled_at": firestore.SERVER_TIMESTAMP,
    }
    try:
        doc_ref.create(payload)
    except AlreadyExists as exc:
        raise ConflictError(
            error_code=DUPLICATE_ENROLMENT,
            message=f"Student '{student_id}' is already enrolled in course '{course_id}'.",
        ) from exc

    return EnrolmentResponse(
        enrolment_id=enrolment_id,
        student_id=student_id,
        course_id=course_id,
        is_active=True,
        enrolled_at=None,
    )


def bulk_enrol(db: Client, course_id: str, csv_bytes: bytes) -> BulkEnrolmentResult:
    """Parse CSV with `matric_number` column and enrol each valid student."""
    course_doc = db.collection("courses").document(course_id).get()
    if not course_doc.exists:
        raise NotFoundError(message=f"Course '{course_id}' not found.")

    text = csv_bytes.decode("utf-8-sig")
    reader = csv.DictReader(io.StringIO(text))
    enrolled: list[EnrolmentResponse] = []
    failures: list[BulkEnrolmentFailure] = []

    for idx, row in enumerate(reader, start=2):
        matric = (row.get("matric_number") or "").strip().upper()
        if not matric:
            failures.append(
                BulkEnrolmentFailure(row=idx, matric_number="", reason="Missing matric_number.")
            )
            continue

        matches = db.collection("students").where("matric_number", "==", matric).limit(1).get()
        if not matches:
            failures.append(
                BulkEnrolmentFailure(row=idx, matric_number=matric, reason="Student not found.")
            )
            continue

        student_id = str((matches[0].to_dict() or {}).get("student_id", ""))
        try:
            res = enrol_student(db, student_id=student_id, course_id=course_id)
            enrolled.append(res)
        except ConflictError as exc:
            failures.append(
                BulkEnrolmentFailure(row=idx, matric_number=matric, reason=exc.message)
            )

    return BulkEnrolmentResult(
        course_id=course_id,
        enrolled_count=len(enrolled),
        failed_count=len(failures),
        enrolled=enrolled,
        failures=failures,
    )


def list_enrolments(
    db: Client,
    current_user: CurrentUser,
    course_id: str | None = None,
    student_id: str | None = None,
    page: int = 1,
    page_size: int = 20,
) -> PaginatedResponse[EnrolmentResponse]:
    """List enrolments with server-side Firestore pagination."""
    if current_user.role == ROLE_LECTURER:
        lec_docs = db.collection("lecturers").where("uid", "==", current_user.uid).limit(1).get()
        if not lec_docs:
            raise ForbiddenError(message="Lecturer profile not found.")
        lecturer_id = str((lec_docs[0].to_dict() or {}).get("lecturer_id", ""))

        if course_id:
            course_doc = db.collection("courses").document(course_id).get()
            if not course_doc.exists:
                raise NotFoundError(message=f"Course '{course_id}' not found.")
            if (course_doc.to_dict() or {}).get("lecturer_id") != lecturer_id:
                raise ForbiddenError(message="You are not assigned to this course.")
        else:
            raise ForbiddenError(message="Lecturers must specify an assigned course_id.")

    base = db.collection("enrolments")
    if course_id:
        base = base.where("course_id", "==", course_id)
    if student_id:
        base = base.where("student_id", "==", student_id)

    return paginate_query(base, page, page_size, _to_response, order_field="enrolled_at")


def update_enrolment(db: Client, enrolment_id: str, is_active: bool) -> EnrolmentResponse:
    """Toggle an enrolment's active status."""
    doc_ref = db.collection("enrolments").document(enrolment_id)
    doc = doc_ref.get()
    if not doc.exists:
        raise NotFoundError(message=f"Enrolment '{enrolment_id}' not found.")

    doc_ref.update({"is_active": is_active})
    updated = {**(doc.to_dict() or {}), "is_active": is_active}
    return _to_response(updated)
