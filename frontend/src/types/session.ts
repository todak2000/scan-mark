export type SessionStatus = "scheduled" | "active" | "closed" | "cancelled";

export interface AttendanceSession {
  session_id: string;
  course_id: string;
  title: string;
  status: SessionStatus;
  start_time: string | null;
  end_time: string | null;
  created_by: string;
  created_at: string | null;
}

export interface SessionCreatePayload {
  course_id: string;
  title: string;
  start_time: string;
  end_time: string;
}

export interface SessionStatusUpdatePayload {
  status: Exclude<SessionStatus, "scheduled">;
}
