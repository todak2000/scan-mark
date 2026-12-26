from fastapi import APIRouter, Depends, Query, Response, status
from google.cloud.firestore import Client

from app.constants import ROLE_ADMIN, ROLE_STUDENT
from app.dependencies import CurrentUser, require_role
from app.exceptions import ForbiddenError, NotFoundError
from app.firebase_admin import get_db
from app.schemas.barcode import BarcodeMetaResponse, BarcodeResponse
from app.services import barcode_service

router = APIRouter(prefix="/api/students", tags=["Barcodes"])


@router.post("/{student_id}/barcode", response_model=BarcodeResponse, status_code=status.HTTP_201_CREATED)
def issue_student_barcode(
    student_id: str,
    admin: CurrentUser = Depends(require_role(ROLE_ADMIN)),
    db: Client = Depends(get_db),
) -> BarcodeResponse:
    return barcode_service.issue_barcode(db, student_id=student_id, issued_by=admin.uid)


@router.delete("/{student_id}/barcode", response_model=BarcodeResponse)
def revoke_student_barcode(
    student_id: str,
    _admin: CurrentUser = Depends(require_role(ROLE_ADMIN)),
    db: Client = Depends(get_db),
) -> BarcodeResponse:
    return barcode_service.revoke_barcode(db, student_id=student_id)


@router.get("/{student_id}/barcode", response_model=BarcodeMetaResponse)
def get_student_barcode(
    student_id: str,
    format: str | None = Query(default=None, description="Optional image format: png or svg"),
    current_user: CurrentUser = Depends(require_role(ROLE_ADMIN, ROLE_STUDENT)),
    db: Client = Depends(get_db),
) -> Response | BarcodeMetaResponse:
    student_doc = db.collection("students").document(student_id).get()
    if not student_doc.exists and current_user.role == ROLE_STUDENT and student_id == current_user.uid:
        matches = db.collection("students").where("uid", "==", current_user.uid).limit(1).get()
        if matches:
            student_doc = matches[0]
    if not student_doc.exists:
        raise NotFoundError(message=f"Student '{student_id}' not found.")

    student_data = student_doc.to_dict() or {}
    if current_user.role == ROLE_STUDENT and student_data.get("uid") != current_user.uid:
        raise ForbiddenError(message="Students may only access their own barcode.")

    active_barcode_id = student_data.get("active_barcode_id")
    if not isinstance(active_barcode_id, str) or not active_barcode_id:
        raise NotFoundError(message="Student does not have an active barcode.")

    if format is not None:
        image_bytes, media_type = barcode_service.render_barcode_image(db, active_barcode_id, fmt=format)
        return Response(content=image_bytes, media_type=media_type)

    return barcode_service.get_barcode_meta(db, active_barcode_id)
