export interface Lecturer {
  lecturer_id: string;
  uid: string;
  full_name: string;
  email: string;
  staff_number: string;
  department: string;
  is_active: boolean;
  created_at: string | null;
}

export interface LecturerCreatePayload {
  full_name: string;
  email: string;
  staff_number: string;
  department: string;
}

export interface LecturerCreateResponse extends Lecturer {
  temp_password: string;
}

export interface LecturerUpdatePayload {
  full_name?: string;
  department?: string;
  is_active?: boolean;
}
