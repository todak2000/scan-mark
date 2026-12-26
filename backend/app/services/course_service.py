from firebase_admin import firestore
from google.cloud.firestore import Client

from app.constants import DUPLICATE_COURSE, PREFIX_COURSE, ROLE_LECTURER
from app.dependencies import CurrentUser
from app.exceptions import BadRequestError, ConflictError, NotFoundError
from app.id_generator import generate_id
from app.schemas.common import PaginatedResponse
from app.schemas.course import CourseCreate, CourseListQuery, CourseResponse
from app.services.search_utils import (
    generate_search_keywords,
    paginate_query,
    paginate_query_with_post_filter,
)


def _to_response(data: dict[str, object]) -> CourseResponse:
    return CourseResponse(
        course_id=str(data["course_id"]),
        course_code=str(data.get("course_code", "")),
        course_title=str(data.get("course_title", "")),
        semester=str(data.get("semester", "")),
        academic_session=str(data.get("academic_session", "")),
        lecturer_id=str(data.get("lecturer_id", "")),
        is_active=bool(data.get("is_active", True)),
        created_at=data.get("created_at"),  # type: ignore[arg-type]
    )


def create_course(db: Client, data: CourseCreate) -> CourseResponse:
    """Create a course with unique composite (course_code, semester, academic_session)."""
    code_norm = data.course_code.strip().upper()
    semester_norm = data.semester.strip()
    session_norm = data.academic_session.strip()

    existing = (
        db.collection("courses")
        .where("course_code", "==", code_norm)
        .where("semester", "==", semester_norm)
        .where("academic_session", "==", session_norm)
        .limit(1)
        .get()
    )
    if existing:
        raise ConflictError(
            error_code=DUPLICATE_COURSE,
            message=f"Course '{code_norm}' already exists for {semester_norm} ({session_norm}).",
        )

    lecturer_doc = db.collection("lecturers").document(data.lecturer_id).get()
    if not lecturer_doc.exists:
        raise NotFoundError(message=f"Lecturer '{data.lecturer_id}' not found.")
    if not (lecturer_doc.to_dict() or {}).get("is_active", False):
        raise BadRequestError(message="Assigned lecturer account is not active.")

    course_id = generate_id(PREFIX_COURSE)
    payload = {
        "course_id": course_id,
        "course_code": code_norm,
        "course_title": data.course_title.strip(),
        "semester": semester_norm,
        "academic_session": session_norm,
        "lecturer_id": data.lecturer_id,
        "is_active": True,
        "search_keywords": generate_search_keywords(code_norm, data.course_title.strip()),
        "created_at": firestore.SERVER_TIMESTAMP,
    }
    db.collection("courses").document(course_id).set(payload)

    return CourseResponse(
        course_id=course_id,
        course_code=code_norm,
        course_title=data.course_title.strip(),
        semester=semester_norm,
        academic_session=session_norm,
        lecturer_id=data.lecturer_id,
        is_active=True,
        created_at=None,
    )


def get_course(db: Client, course_id: str) -> CourseResponse:
    """Direct O(1) lookup on courses/{course_id}."""
    doc = db.collection("courses").document(course_id).get()
    if not doc.exists:
        raise NotFoundError(message=f"Course '{course_id}' not found.")
    return _to_response(doc.to_dict() or {})


def list_courses(
    db: Client,
    filters: CourseListQuery,
    current_user: CurrentUser,
) -> PaginatedResponse[CourseResponse]:
    """Admin sees all courses; lecturer sees only courses assigned to them."""
    base = db.collection("courses")

    if current_user.role == ROLE_LECTURER:
        lec_docs = db.collection("lecturers").where("uid", "==", current_user.uid).limit(1).get()
        if not lec_docs:
            return PaginatedResponse(items=[], total=0, page=filters.page, page_size=filters.page_size)
        lecturer_id = str((lec_docs[0].to_dict() or {}).get("lecturer_id", ""))
        base = base.where("lecturer_id", "==", lecturer_id)
    elif filters.lecturer_id:
        base = base.where("lecturer_id", "==", filters.lecturer_id)

    if filters.academic_session:
        base = base.where("academic_session", "==", filters.academic_session.strip())
    if filters.semester:
        base = base.where("semester", "==", filters.semester.strip())

    if filters.q:
        tokens = filters.q.strip().lower().split()
        primary, extra = tokens[0], tokens[1:]
        base = base.where("search_keywords", "array_contains", primary)

        if extra:
            def _post_filter(c: CourseResponse) -> bool:
                haystack = f"{c.course_code} {c.course_title}".lower()
                return all(t in haystack for t in extra)

            return paginate_query_with_post_filter(
                base, filters.page, filters.page_size, _to_response, _post_filter,
            )

    return paginate_query(base, filters.page, filters.page_size, _to_response)
