import secrets
import string

from firebase_admin import auth, firestore
from google.cloud.firestore import Client

from app.constants import DUPLICATE_STAFF_NUMBER, PREFIX_LECTURER, ROLE_LECTURER
from app.exceptions import ConflictError, NotFoundError
from app.id_generator import generate_id
from app.schemas.common import PaginatedResponse
from app.schemas.lecturer import (
    LecturerCreate,
    LecturerCreateResponse,
    LecturerResponse,
    LecturerUpdate,
)
from app.services.search_utils import (
    generate_search_keywords,
    paginate_query,
    paginate_query_with_post_filter,
)

_TEMP_PASSWORD_ALPHABET = string.ascii_letters + string.digits + "!@#$%"


def _generate_temp_password(length: int = 12) -> str:
    return "".join(secrets.choice(_TEMP_PASSWORD_ALPHABET) for _ in range(length))


def _to_response(data: dict[str, object]) -> LecturerResponse:
    return LecturerResponse(
        lecturer_id=str(data["lecturer_id"]),
        uid=str(data["uid"]),
        full_name=str(data.get("full_name", "")),
        email=str(data.get("email", "")),
        staff_number=str(data.get("staff_number", "")),
        department=str(data.get("department", "")),
        is_active=bool(data.get("is_active", False)),
        created_at=data.get("created_at"),  # type: ignore[arg-type]
    )


def create_lecturer(db: Client, data: LecturerCreate) -> LecturerCreateResponse:
    """Provision a Firebase Auth account and atomically write users/{uid} + lecturers/LEC-{id}."""
    staff_norm = data.staff_number.strip().upper()
    existing = (
        db.collection("lecturers")
        .where("staff_number", "==", staff_norm)
        .limit(1)
        .get()
    )
    if existing:
        raise ConflictError(
            error_code=DUPLICATE_STAFF_NUMBER,
            message=f"A lecturer with staff number '{data.staff_number}' already exists.",
        )

    temp_password = _generate_temp_password()
    email_norm = data.email.strip().lower()
    user_record = auth.create_user(
        email=email_norm,
        password=temp_password,
        display_name=data.full_name.strip(),
    )
    auth.set_custom_user_claims(user_record.uid, {"role": ROLE_LECTURER})

    lecturer_id = generate_id(PREFIX_LECTURER)
    batch = db.batch()
    user_ref = db.collection("users").document(user_record.uid)
    lecturer_ref = db.collection("lecturers").document(lecturer_id)

    batch.set(
        user_ref,
        {
            "uid": user_record.uid,
            "email": email_norm,
            "full_name": data.full_name.strip(),
            "role": ROLE_LECTURER,
            "is_active": True,
            "created_at": firestore.SERVER_TIMESTAMP,
        },
    )
    batch.set(
        lecturer_ref,
        {
            "lecturer_id": lecturer_id,
            "uid": user_record.uid,
            "full_name": data.full_name.strip(),
            "email": email_norm,
            "staff_number": staff_norm,
            "department": data.department.strip(),
            "is_active": True,
            "search_keywords": generate_search_keywords(
                data.full_name.strip(), email_norm, staff_norm,
            ),
            "created_at": firestore.SERVER_TIMESTAMP,
        },
    )
    batch.commit()

    return LecturerCreateResponse(
        lecturer_id=lecturer_id,
        uid=user_record.uid,
        full_name=data.full_name.strip(),
        email=email_norm,
        staff_number=staff_norm,
        department=data.department.strip(),
        is_active=True,
        created_at=None,
        temp_password=temp_password,
    )


def list_lecturers(
    db: Client,
    department: str | None = None,
    q: str | None = None,
    page: int = 1,
    page_size: int = 20,
) -> PaginatedResponse[LecturerResponse]:
    """List lecturers with server-side Firestore pagination and search."""
    base = db.collection("lecturers")
    if department:
        base = base.where("department", "==", department.strip())

    if q:
        tokens = q.strip().lower().split()
        primary, extra = tokens[0], tokens[1:]
        base = base.where("search_keywords", "array_contains", primary)

        if extra:
            def _post_filter(lec: LecturerResponse) -> bool:
                haystack = f"{lec.full_name} {lec.staff_number} {lec.email}".lower()
                return all(t in haystack for t in extra)

            return paginate_query_with_post_filter(
                base, page, page_size, _to_response, _post_filter,
            )

    return paginate_query(base, page, page_size, _to_response)


def get_lecturer(db: Client, lecturer_id: str) -> LecturerResponse:
    """Direct O(1) lookup on lecturers/{lecturer_id}."""
    doc = db.collection("lecturers").document(lecturer_id).get()
    if not doc.exists:
        raise NotFoundError(message=f"Lecturer '{lecturer_id}' not found.")
    return _to_response(doc.to_dict() or {})


def update_lecturer(db: Client, lecturer_id: str, data: LecturerUpdate) -> LecturerResponse:
    """Update lecturer metadata and sync is_active with Firebase Auth disabled state."""
    lecturer_ref = db.collection("lecturers").document(lecturer_id)
    doc = lecturer_ref.get()
    if not doc.exists:
        raise NotFoundError(message=f"Lecturer '{lecturer_id}' not found.")

    current = doc.to_dict() or {}
    updates: dict[str, object] = {}

    if data.full_name is not None:
        updates["full_name"] = data.full_name.strip()
    if data.department is not None:
        updates["department"] = data.department.strip()
    if data.is_active is not None:
        updates["is_active"] = data.is_active

    if updates:
        if "full_name" in updates:
            merged = {**current, **updates}
            updates["search_keywords"] = generate_search_keywords(
                str(merged.get("full_name", "")),
                str(merged.get("email", "")),
                str(merged.get("staff_number", "")),
            )

        batch = db.batch()
        batch.update(lecturer_ref, updates)

        uid = str(current["uid"])
        user_updates: dict[str, object] = {}
        if "full_name" in updates:
            user_updates["full_name"] = updates["full_name"]
        if "is_active" in updates:
            user_updates["is_active"] = updates["is_active"]
            auth.update_user(uid, disabled=not bool(updates["is_active"]))

        if user_updates:
            batch.update(db.collection("users").document(uid), user_updates)
        batch.commit()

    return _to_response({**current, **updates})
