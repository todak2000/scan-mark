import csv
import io
import logging
import secrets
import string

from firebase_admin import auth, firestore
from google.cloud.firestore import Client

from app.constants import DUPLICATE_MATRIC, PREFIX_STUDENT, ROLE_STUDENT
from app.exceptions import ConflictError, NotFoundError
from app.id_generator import generate_id
from app.schemas.common import PaginatedResponse
from app.schemas.student import (
    BulkStudentResult,
    BulkStudentRowError,
    StudentCreate,
    StudentCreateResponse,
    StudentResponse,
    StudentUpdate,
)
from app.services import barcode_service
from app.services.search_utils import (
    generate_search_keywords,
    paginate_query,
    paginate_query_with_post_filter,
)

logger = logging.getLogger(__name__)
_TEMP_PASSWORD_ALPHABET = string.ascii_letters + string.digits + "!@#$%"


def _generate_temp_password(length: int = 12) -> str:
    return "".join(secrets.choice(_TEMP_PASSWORD_ALPHABET) for _ in range(length))


def _to_response(data: dict[str, object]) -> StudentResponse:
    return StudentResponse(
        student_id=str(data["student_id"]),
        uid=str(data["uid"]),
        full_name=str(data.get("full_name", "")),
        email=str(data.get("email", "")),
        matric_number=str(data.get("matric_number", "")),
        department=str(data.get("department", "")),
        level=str(data.get("level", "")),
        active_barcode_id=data.get("active_barcode_id") if isinstance(data.get("active_barcode_id"), str) else None,
        is_active=bool(data.get("is_active", False)),
        created_at=data.get("created_at"),  # type: ignore[arg-type]
    )


def create_student(
    db: Client,
    data: StudentCreate,
    issued_by: str = "system",
) -> StudentCreateResponse:
    """Provision a Firebase Auth account and atomically write users/{uid} + students/STU-{id}."""
    existing = (
        db.collection("students")
        .where("matric_number", "==", data.matric_number.strip().upper())
        .limit(1)
        .get()
    )
    if existing:
        raise ConflictError(
            error_code=DUPLICATE_MATRIC,
            message=f"A student with matric number '{data.matric_number}' already exists.",
        )

    temp_password = _generate_temp_password()
    user_record = auth.create_user(
        email=data.email.strip().lower(),
        password=temp_password,
        display_name=data.full_name.strip(),
    )
    auth.set_custom_user_claims(user_record.uid, {"role": ROLE_STUDENT})

    student_id = generate_id(PREFIX_STUDENT)
    matric_norm = data.matric_number.strip().upper()
    email_norm = data.email.strip().lower()

    batch = db.batch()
    user_ref = db.collection("users").document(user_record.uid)
    student_ref = db.collection("students").document(student_id)

    batch.set(
        user_ref,
        {
            "uid": user_record.uid,
            "email": email_norm,
            "full_name": data.full_name.strip(),
            "role": ROLE_STUDENT,
            "is_active": True,
            "created_at": firestore.SERVER_TIMESTAMP,
        },
    )
    batch.set(
        student_ref,
        {
            "student_id": student_id,
            "uid": user_record.uid,
            "full_name": data.full_name.strip(),
            "email": email_norm,
            "matric_number": matric_norm,
            "department": data.department.strip(),
            "level": data.level.strip(),
            "active_barcode_id": None,
            "is_active": True,
            "search_keywords": generate_search_keywords(
                data.full_name.strip(), email_norm, matric_norm,
            ),
            "created_at": firestore.SERVER_TIMESTAMP,
        },
    )
    batch.commit()

    active_barcode_id: str | None = None
    if data.issue_barcode:
        try:
            barcode_meta = barcode_service.issue_barcode(db, student_id, issued_by=issued_by)
            active_barcode_id = barcode_meta.barcode_id
        except Exception as exc:
            logger.warning("Auto barcode issuance failed for %s: %s", student_id, exc)

    return StudentCreateResponse(
        student_id=student_id,
        uid=user_record.uid,
        full_name=data.full_name.strip(),
        email=email_norm,
        matric_number=matric_norm,
        department=data.department.strip(),
        level=data.level.strip(),
        active_barcode_id=active_barcode_id,
        is_active=True,
        created_at=None,
        temp_password=temp_password,
    )


def bulk_create_students(
    db: Client,
    csv_bytes: bytes,
    issued_by: str = "system",
) -> BulkStudentResult:
    """Parse CSV (full_name,email,matric_number,department,level) and create students with auto barcodes."""
    text = csv_bytes.decode("utf-8-sig")
    all_lines = text.splitlines()
    required = {"full_name", "email", "matric_number", "department", "level"}

    header_idx: int | None = None
    delimiter = ","
    for i, ln in enumerate(all_lines[:10]):
        if not ln.strip():
            continue
        cand_delim = ";" if ln.count(";") > ln.count(",") else ("\t" if "\t" in ln and "," not in ln else ",")
        cols = {c.strip().lower().replace(" ", "_") for c in next(csv.reader([ln], delimiter=cand_delim), [])}
        if required.issubset(cols):
            header_idx = i
            delimiter = cand_delim
            break

    if header_idx is None:
        first_line = next((ln for ln in all_lines if ln.strip()), "")
        return BulkStudentResult(
            total=0,
            succeeded=0,
            failed=1,
            errors=[
                BulkStudentRowError(
                    row=1,
                    matric_number="HEADER",
                    error=f"Could not find header row with {sorted(required)}. First line was: {first_line!r}",
                )
            ],
        )

    csv_body = "\n".join(all_lines[header_idx:])
    reader = csv.DictReader(io.StringIO(csv_body), delimiter=delimiter)
    total = 0
    succeeded = 0
    errors: list[BulkStudentRowError] = []

    for idx, raw_row in enumerate(reader, start=2):
        row = {
            k.strip().lower().replace(" ", "_"): (v or "").strip()
            for k, v in raw_row.items()
            if isinstance(k, str) and isinstance(v, str)
        }
        if not any(row.values()):
            continue
        total += 1
        matric = row.get("matric_number", "")
        try:
            payload = StudentCreate(
                full_name=row.get("full_name", ""),
                email=row.get("email", ""),
                matric_number=matric,
                department=row.get("department", ""),
                level=row.get("level", ""),
                issue_barcode=True,
            )
            create_student(db, payload, issued_by=issued_by)
            succeeded += 1
        except Exception as exc:
            errors.append(
                BulkStudentRowError(
                    row=idx,
                    matric_number=matric or "UNKNOWN",
                    error=str(exc),
                )
            )

    return BulkStudentResult(
        total=total,
        succeeded=succeeded,
        failed=len(errors),
        errors=errors,
    )


def list_students(
    db: Client,
    department: str | None = None,
    level: str | None = None,
    q: str | None = None,
    page: int = 1,
    page_size: int = 20,
) -> PaginatedResponse[StudentResponse]:
    """List students with server-side Firestore pagination and search."""
    base = db.collection("students")
    if department:
        base = base.where("department", "==", department.strip())
    if level:
        base = base.where("level", "==", level.strip())

    if q:
        tokens = q.strip().lower().split()
        primary, extra = tokens[0], tokens[1:]
        base = base.where("search_keywords", "array_contains", primary)

        if extra:
            def _post_filter(s: StudentResponse) -> bool:
                haystack = f"{s.full_name} {s.matric_number} {s.email}".lower()
                return all(t in haystack for t in extra)

            return paginate_query_with_post_filter(
                base, page, page_size, _to_response, _post_filter,
            )

    return paginate_query(base, page, page_size, _to_response)


def get_student(db: Client, student_id: str) -> StudentResponse:
    """Direct O(1) lookup on students/{student_id}."""
    doc = db.collection("students").document(student_id).get()
    if not doc.exists:
        raise NotFoundError(message=f"Student '{student_id}' not found.")
    return _to_response(doc.to_dict() or {})


def update_student(db: Client, student_id: str, data: StudentUpdate) -> StudentResponse:
    """Update student metadata and sync is_active with Firebase Auth disabled state."""
    student_ref = db.collection("students").document(student_id)
    doc = student_ref.get()
    if not doc.exists:
        raise NotFoundError(message=f"Student '{student_id}' not found.")

    current = doc.to_dict() or {}
    updates: dict[str, object] = {}

    if data.full_name is not None:
        updates["full_name"] = data.full_name.strip()
    if data.department is not None:
        updates["department"] = data.department.strip()
    if data.level is not None:
        updates["level"] = data.level.strip()
    if data.is_active is not None:
        updates["is_active"] = data.is_active

    if updates:
        if "full_name" in updates:
            merged = {**current, **updates}
            updates["search_keywords"] = generate_search_keywords(
                str(merged.get("full_name", "")),
                str(merged.get("email", "")),
                str(merged.get("matric_number", "")),
            )

        batch = db.batch()
        batch.update(student_ref, updates)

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
