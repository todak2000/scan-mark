import io
import secrets

import barcode
from barcode.writer import ImageWriter, SVGWriter
from firebase_admin import firestore
from google.cloud.firestore import Client

from app.constants import REVOKED_BARCODE
from app.exceptions import BadRequestError, ConflictError, NotFoundError
from app.schemas.barcode import BarcodeMetaResponse, BarcodeResponse

# 32-character alphabet excluding visually ambiguous 0/O/1/I
_TOKEN_ALPHABET = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ"
_TOKEN_PREFIX = "ST-"
_TOKEN_LENGTH = 8


def generate_barcode_token(db: Client) -> str:
    """Generate a globally unique 11-character opaque Code 128 token."""
    for _ in range(10):
        suffix = "".join(secrets.choice(_TOKEN_ALPHABET) for _ in range(_TOKEN_LENGTH))
        token = f"{_TOKEN_PREFIX}{suffix}"
        if not db.collection("barcodes").document(token).get().exists:
            return token
    raise RuntimeError("Unable to generate a unique barcode token after 10 attempts.")


def _to_meta(data: dict[str, object]) -> BarcodeMetaResponse:
    return BarcodeMetaResponse(
        barcode_id=str(data["barcode_id"]),
        student_id=str(data["student_id"]),
        is_active=bool(data.get("is_active", False)),
        issued_by=str(data.get("issued_by", "")),
        issued_at=data.get("issued_at"),  # type: ignore[arg-type]
        revoked_at=data.get("revoked_at"),  # type: ignore[arg-type]
    )


def issue_barcode(db: Client, student_id: str, issued_by: str) -> BarcodeResponse:
    """Issue a new active Code 128 barcode for a student, revoking any previous one atomically."""
    student_ref = db.collection("students").document(student_id)
    student_doc = student_ref.get()
    if not student_doc.exists:
        raise NotFoundError(message=f"Student '{student_id}' not found.")

    student_data = student_doc.to_dict() or {}
    old_barcode_id = student_data.get("active_barcode_id")
    new_token = generate_barcode_token(db)

    batch = db.batch()
    if isinstance(old_barcode_id, str) and old_barcode_id:
        old_ref = db.collection("barcodes").document(old_barcode_id)
        batch.update(
            old_ref,
            {
                "is_active": False,
                "revoked_at": firestore.SERVER_TIMESTAMP,
            },
        )

    new_ref = db.collection("barcodes").document(new_token)
    batch.set(
        new_ref,
        {
            "barcode_id": new_token,
            "student_id": student_id,
            "is_active": True,
            "issued_by": issued_by,
            "issued_at": firestore.SERVER_TIMESTAMP,
            "revoked_at": None,
        },
    )
    batch.update(student_ref, {"active_barcode_id": new_token})
    batch.commit()

    action = "reissued" if old_barcode_id else "issued"
    return BarcodeResponse(
        barcode_id=new_token,
        student_id=student_id,
        is_active=True,
        issued_by=issued_by,
        issued_at=None,
        revoked_at=None,
        message=f"Barcode {action} successfully.",
    )


def revoke_barcode(db: Client, student_id: str) -> BarcodeResponse:
    """Revoke the student's active barcode without issuing a replacement."""
    student_ref = db.collection("students").document(student_id)
    student_doc = student_ref.get()
    if not student_doc.exists:
        raise NotFoundError(message=f"Student '{student_id}' not found.")

    student_data = student_doc.to_dict() or {}
    active_barcode_id = student_data.get("active_barcode_id")
    if not isinstance(active_barcode_id, str) or not active_barcode_id:
        raise NotFoundError(message="Student does not have an active barcode.")

    batch = db.batch()
    barcode_ref = db.collection("barcodes").document(active_barcode_id)
    batch.update(
        barcode_ref,
        {
            "is_active": False,
            "revoked_at": firestore.SERVER_TIMESTAMP,
        },
    )
    batch.update(student_ref, {"active_barcode_id": None})
    batch.commit()

    return BarcodeResponse(
        barcode_id=active_barcode_id,
        student_id=student_id,
        is_active=False,
        issued_by="",
        issued_at=None,
        revoked_at=None,
        message="Barcode revoked successfully.",
    )


def get_barcode_meta(db: Client, barcode_id: str) -> BarcodeMetaResponse:
    """Direct O(1) lookup for barcode metadata."""
    doc = db.collection("barcodes").document(barcode_id).get()
    if not doc.exists:
        raise NotFoundError(message=f"Barcode '{barcode_id}' not found.")
    return _to_meta(doc.to_dict() or {})


def render_barcode_image(db: Client, barcode_id: str, fmt: str = "png") -> tuple[bytes, str]:
    """Render an active Code 128B barcode image as PNG or SVG bytes."""
    meta = get_barcode_meta(db, barcode_id)
    if not meta.is_active:
        raise ConflictError(
            error_code=REVOKED_BARCODE,
            message="This barcode has been revoked and cannot be rendered.",
        )

    fmt_norm = fmt.lower()
    if fmt_norm not in ("png", "svg"):
        raise BadRequestError(message="Format must be 'png' or 'svg'.")

    code128_cls = barcode.get_barcode_class("code128")
    buffer = io.BytesIO()
    if fmt_norm == "png":
        code = code128_cls(barcode_id, writer=ImageWriter())
        code.write(buffer, options={"write_text": True, "quiet_zone": 6.5})
        return buffer.getvalue(), "image/png"

    code = code128_cls(barcode_id, writer=SVGWriter())
    code.write(buffer, options={"write_text": True, "quiet_zone": 6.5})
    return buffer.getvalue(), "image/svg+xml"
