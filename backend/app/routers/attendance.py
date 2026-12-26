from fastapi import APIRouter, Depends, status
from google.cloud.firestore import Client

from app.constants import ROLE_ADMIN, ROLE_LECTURER
from app.dependencies import CurrentUser, require_role
from app.firebase_admin import get_db
from app.schemas.attendance import ScanRequest, ScanResponse
from app.services import attendance_service

router = APIRouter(prefix="/api/attendance", tags=["Attendance"])


@router.post("/scan", response_model=ScanResponse, status_code=status.HTTP_201_CREATED)
def scan_barcode(
    payload: ScanRequest,
    current_user: CurrentUser = Depends(require_role(ROLE_LECTURER, ROLE_ADMIN)),
    db: Client = Depends(get_db),
) -> ScanResponse:
    return attendance_service.validate_and_record_scan(
        db=db,
        barcode_id=payload.barcode_id,
        session_id=payload.session_id,
        current_user=current_user,
    )
