export interface BarcodeMeta {
  barcode_id: string;
  student_id: string;
  is_active: boolean;
  issued_by: string;
  issued_at: string | null;
  revoked_at: string | null;
}

export interface BarcodeResponse extends BarcodeMeta {
  message: string;
}
