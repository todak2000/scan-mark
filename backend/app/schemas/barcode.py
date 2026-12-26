from datetime import datetime

from app.schemas.common import StrictBaseModel


class BarcodeMetaResponse(StrictBaseModel):
    barcode_id: str
    student_id: str
    is_active: bool
    issued_by: str
    issued_at: datetime | None = None
    revoked_at: datetime | None = None


class BarcodeResponse(BarcodeMetaResponse):
    message: str
