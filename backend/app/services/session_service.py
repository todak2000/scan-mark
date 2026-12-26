from firebase_admin import firestore
from google.cloud.firestore import Client

from app.constants import INVALID_TRANSITION, PREFIX_SESSION, ROLE_LECTURER
from app.dependencies import CurrentUser
from app.exceptions import BadRequestError, ConflictError, ForbiddenError, NotFoundError
from app.id_generator import generate_id
from app.schemas.common import PaginatedResponse
from app.schemas.session import SessionCreate, SessionResponse, SessionStatus
from app.services.search_utils import (
    generate_search_keywords,
    paginate_query,
    paginate_query_with_post_filter,
)

VALID_TRANSITIONS: dict[str, set[str]] = {
    "scheduled": {"active", "cancelled"},
    "active": {"closed", "cancelled"},
    "closed": set(),
    "cancelled": set(),
}


def _get_lecturer_id_for_uid(db: Client, uid: str) -> str | None:
    lec_docs = db.collection("lecturers").where("uid", "==", uid).limit(1).get()
    if not lec_docs:
        return None
    return str((lec_docs[0].to_dict() or {}).get("lecturer_id", "")) or None


def _ensure_course_access(db: Client, course_id: str, current_user: CurrentUser) -> dict[str, object]:
    course_doc = db.collection("courses").document(course_id).get()
    if not course_doc.exists:
        raise NotFoundError(message=f"Course '{course_id}' not found.")
    course = course_doc.to_dict() or {}

    if current_user.role == ROLE_LECTURER:
        lecturer_id = _get_lecturer_id_for_uid(db, current_user.uid)
        if not lecturer_id or str(course.get("lecturer_id", "")) != lecturer_id:
            raise ForbiddenError(message="You do not have permission to access this course.")

    return course


def _to_response(data: dict[str, object]) -> SessionResponse:
    return SessionResponse(
        session_id=str(data["session_id"]),
        course_id=str(data.get("course_id", "")),
        title=str(data.get("title", "")),
        status=str(data.get("status", "scheduled")),  # type: ignore[arg-type]
        start_time=data.get("start_time"),  # type: ignore[arg-type]
        end_time=data.get("end_time"),  # type: ignore[arg-type]
        created_by=str(data.get("created_by", "")),
        created_at=data.get("created_at"),  # type: ignore[arg-type]
    )


def create_session(
    db: Client,
    data: SessionCreate,
    current_user: CurrentUser,
) -> SessionResponse:
    """Create a scheduled attendance session for an authorised course."""
    if data.start_time >= data.end_time:
        raise BadRequestError(message="start_time must be strictly before end_time.")

    _ensure_course_access(db, data.course_id, current_user)

    session_id = generate_id(PREFIX_SESSION)
    title_clean = data.title.strip()
    payload = {
        "session_id": session_id,
        "course_id": data.course_id,
        "title": title_clean,
        "status": "scheduled",
        "start_time": data.start_time,
        "end_time": data.end_time,
        "created_by": current_user.uid,
        "search_keywords": generate_search_keywords(title_clean),
        "created_at": firestore.SERVER_TIMESTAMP,
    }
    db.collection("attendance_sessions").document(session_id).set(payload)

    return SessionResponse(
        session_id=session_id,
        course_id=data.course_id,
        title=title_clean,
        status="scheduled",
        start_time=data.start_time,
        end_time=data.end_time,
        created_by=current_user.uid,
        created_at=None,
    )


def list_sessions(
    db: Client,
    course_id: str,
    current_user: CurrentUser,
    status_filter: SessionStatus | None = None,
    q: str | None = None,
    page: int = 1,
    page_size: int = 20,
) -> PaginatedResponse[SessionResponse]:
    """List sessions with server-side Firestore pagination and search."""
    _ensure_course_access(db, course_id, current_user)

    base = db.collection("attendance_sessions").where("course_id", "==", course_id)
    if status_filter:
        base = base.where("status", "==", status_filter)

    if q:
        tokens = q.strip().lower().split()
        primary, extra = tokens[0], tokens[1:]
        base = base.where("search_keywords", "array_contains", primary)

        if extra:
            def _post_filter(s: SessionResponse) -> bool:
                return all(t in s.title.lower() for t in extra)

            return paginate_query_with_post_filter(
                base, page, page_size, _to_response, _post_filter,
            )

    return paginate_query(base, page, page_size, _to_response)


def update_session_status(
    db: Client,
    session_id: str,
    new_status: SessionStatus,
    current_user: CurrentUser,
) -> SessionResponse:
    """Transition an attendance session status with strict lifecycle enforcement."""
    doc_ref = db.collection("attendance_sessions").document(session_id)
    doc = doc_ref.get()
    if not doc.exists:
        raise NotFoundError(message=f"Session '{session_id}' not found.")

    session_data = doc.to_dict() or {}
    _ensure_course_access(db, str(session_data.get("course_id", "")), current_user)

    current_status = str(session_data.get("status", "scheduled"))
    allowed = VALID_TRANSITIONS.get(current_status, set())
    if new_status not in allowed:
        raise ConflictError(
            error_code=INVALID_TRANSITION,
            message=f"Cannot transition session from '{current_status}' to '{new_status}'.",
        )

    doc_ref.update({"status": new_status})
    session_data["status"] = new_status
    return _to_response(session_data)
