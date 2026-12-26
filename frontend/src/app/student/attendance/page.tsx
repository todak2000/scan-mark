"use client";

import { useQuery } from "@tanstack/react-query";

import { ErrorBanner } from "@/components/shared/ErrorBanner";
import { Skeleton } from "@/components/shared/Skeleton";
import { AttendanceHistory } from "@/components/student/AttendanceHistory";
import { EnrolledCourses } from "@/components/student/EnrolledCourses";
import { queryKeys } from "@/hooks/use-api";
import { useCurrentUser } from "@/hooks/use-current-user";
import { api } from "@/lib/api";
import type { StudentAttendanceHistory } from "@/types/attendance";

export default function StudentAttendancePage() {
  const { data: user, isLoading: userLoading } = useCurrentUser();
  const studentId = user?.uid ?? "";

  const historyQuery = useQuery({
    queryKey: queryKeys.attendance.byStudent(studentId),
    queryFn: () =>
      api.get<StudentAttendanceHistory>(`/api/attendance/student/${studentId}`),
    enabled: Boolean(studentId),
  });

  if (userLoading || historyQuery.isLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-48 w-full" />
      </div>
    );
  }

  const history = historyQuery.data;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-[-0.96px] text-navy dark:text-foreground">
          My Attendance
        </h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Review your course attendance percentages and scan timestamps.
        </p>
      </div>

      {historyQuery.isError && (
        <ErrorBanner message="Unable to load your attendance history." />
      )}

      <div className="space-y-2">
        <h2 className="text-sm font-semibold text-navy dark:text-foreground">
          Enrolled Courses
        </h2>
        <EnrolledCourses courses={history?.courses ?? []} />
      </div>

      <div className="space-y-2">
        <h2 className="text-sm font-semibold text-navy dark:text-foreground">
          Attendance History
        </h2>
        <AttendanceHistory records={history?.records ?? []} />
      </div>
    </div>
  );
}
