"use client";

import { useQuery } from "@tanstack/react-query";

import { ErrorBanner } from "@/components/shared/ErrorBanner";
import { Skeleton } from "@/components/shared/Skeleton";
import { AttendanceHistory } from "@/components/student/AttendanceHistory";
import { BarcodeView } from "@/components/student/BarcodeView";
import { EnrolledCourses } from "@/components/student/EnrolledCourses";
import { queryKeys } from "@/hooks/use-api";
import { useCurrentUser } from "@/hooks/use-current-user";
import { api } from "@/lib/api";
import type { Student } from "@/types/student";
import type { StudentAttendanceHistory } from "@/types/attendance";

export default function StudentDashboardPage() {
  const { data: user, isLoading: userLoading } = useCurrentUser();
  const studentId = user?.uid ?? "";

  const studentQuery = useQuery({
    queryKey: queryKeys.students.detail(studentId),
    queryFn: () => api.get<Student>(`/api/students/${studentId}`),
    enabled: Boolean(studentId),
  });

  const historyQuery = useQuery({
    queryKey: queryKeys.attendance.byStudent(studentId),
    queryFn: () =>
      api.get<StudentAttendanceHistory>(`/api/attendance/student/${studentId}`),
    enabled: Boolean(studentId),
  });

  if (userLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-28 w-full" />
      </div>
    );
  }

  const history = historyQuery.data;
  const overallAp =
    history && typeof history.overall_attendance_percentage === "number"
      ? `${history.overall_attendance_percentage.toFixed(1)}%`
      : (history?.overall_attendance_percentage ?? "N/A");

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400">
          Student Dashboard
        </p>
        <h1 className="text-2xl font-semibold tracking-[-0.96px] text-navy dark:text-foreground">
          {studentQuery.data?.full_name?.trim() || user?.full_name?.trim()
            ? `Welcome, ${(studentQuery.data?.full_name ?? user?.full_name ?? "").trim()}`
            : "Welcome"}
        </h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          View your enrolled courses, attendance percentage, and scan history.
        </p>
      </div>

      {/* Barcode Card */}
      {studentQuery.isLoading ? (
        <Skeleton className="h-64 w-full" />
      ) : studentQuery.data ? (
        <BarcodeView
          studentId={studentQuery.data.student_id}
          studentName={studentQuery.data.full_name}
          matricNumber={studentQuery.data.matric_number}
          activeBarcodeId={studentQuery.data.active_barcode_id}
        />
      ) : null}

      {/* KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-lg border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
          <p className="text-sm text-slate-500 dark:text-slate-400">Overall AP</p>
          <div className="mt-2 font-mono text-[32px] font-bold leading-none text-navy dark:text-foreground">
            {historyQuery.isLoading ? <Skeleton className="h-8 w-20" /> : overallAp}
          </div>
        </div>
        <div className="rounded-lg border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
          <p className="text-sm text-slate-500 dark:text-slate-400">Courses Enrolled</p>
          <div className="mt-2 font-mono text-[32px] font-bold leading-none text-navy dark:text-foreground">
            {historyQuery.isLoading ? (
              <Skeleton className="h-8 w-12" />
            ) : (
              (history?.courses.length ?? 0)
            )}
          </div>
        </div>
        <div className="rounded-lg border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
          <p className="text-sm text-slate-500 dark:text-slate-400">Sessions Attended</p>
          <div className="mt-2 font-mono text-[32px] font-bold leading-none text-navy dark:text-foreground">
            {historyQuery.isLoading ? (
              <Skeleton className="h-8 w-12" />
            ) : (
              (history?.records.length ?? 0)
            )}
          </div>
        </div>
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
        <AttendanceHistory
          records={history?.records ?? []}
          courseSummaries={history?.courses ?? []}
        />
      </div>
    </div>
  );
}
