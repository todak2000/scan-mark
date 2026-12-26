export interface ScanRequest {
  barcode_id: string;
  session_id: string;
}

export interface ScanResponse {
  status: string;
  message: string;
  record_id: string;
  student_id: string;
  full_name: string;
  matric_number: string;
  course_id: string;
  course_code: string;
  session_id: string;
  barcode_id: string;
  recorded_at: string;
}

export type ScanBannerVariant = "success" | "duplicate" | "error" | "offline";

export interface ScanBannerState {
  variant: ScanBannerVariant;
  title: string;
  message: string;
  detail?: string;
}

export interface CourseReportSession {
  session_id: string;
  title: string;
  start_time: string | null;
}

export interface CourseReportStudentRow {
  student_id: string;
  full_name: string;
  matric_number: string;
  sessions_attended: number;
  sessions_counted: number;
  attendance_percentage: number | string;
  session_statuses: Record<string, string>;
}

export interface CourseReport {
  course_id: string;
  course_code: string;
  course_title: string;
  sessions: CourseReportSession[];
  students: CourseReportStudentRow[];
}

export interface StudentAttendanceRecord {
  record_id: string;
  session_id: string;
  course_id: string;
  course_code: string;
  recorded_at: string | null;
  status: string;
}

export interface StudentCourseSummary {
  course_id: string;
  course_code: string;
  course_title: string;
  sessions_attended: number;
  sessions_counted: number;
  attendance_percentage: number | string;
}

export interface StudentAttendanceHistory {
  student_id: string;
  overall_attendance_percentage: number | string;
  courses: StudentCourseSummary[];
  records: StudentAttendanceRecord[];
}

export interface StudentEnrolmentSummary {
  course_id: string;
  course_code: string;
  course_title: string;
  enrolled_at: string | null;
  is_active: boolean;
}
