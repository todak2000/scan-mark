export interface Student {
  student_id: string;
  uid: string;
  full_name: string;
  email: string;
  matric_number: string;
  department: string;
  level: string;
  active_barcode_id: string | null;
  is_active: boolean;
  created_at: string | null;
}

export interface StudentCreatePayload {
  full_name: string;
  email: string;
  matric_number: string;
  department: string;
  level: string;
  issue_barcode?: boolean;
}

export interface StudentCreateResponse extends Student {
  temp_password: string;
}

export interface StudentUpdatePayload {
  full_name?: string;
  department?: string;
  level?: string;
  is_active?: boolean;
}
