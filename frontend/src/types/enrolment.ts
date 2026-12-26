export interface Enrolment {
  enrolment_id: string;
  student_id: string;
  course_id: string;
  is_active: boolean;
  enrolled_at: string | null;
}

export interface EnrolmentCreatePayload {
  student_id: string;
  course_id: string;
}

export interface BulkEnrolmentFailure {
  row: number;
  matric_number: string;
  reason: string;
}

export interface BulkEnrolmentResult {
  course_id: string;
  enrolled_count: number;
  failed_count: number;
  enrolled: Enrolment[];
  failures: BulkEnrolmentFailure[];
}
