export interface Course {
  course_id: string;
  course_code: string;
  course_title: string;
  semester: string;
  academic_session: string;
  lecturer_id: string;
  is_active: boolean;
  created_at: string | null;
}

export interface CourseCreatePayload {
  course_code: string;
  course_title: string;
  semester: string;
  academic_session: string;
  lecturer_id: string;
}
