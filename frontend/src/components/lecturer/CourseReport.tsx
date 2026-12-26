"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Download } from "lucide-react";

import { ErrorBanner } from "@/components/shared/ErrorBanner";
import { Skeleton } from "@/components/shared/Skeleton";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { Button } from "@/components/ui/button";
import { queryKeys } from "@/hooks/use-api";
import { api } from "@/lib/api";
import { API_BASE_URL } from "@/lib/constants";
import { getFirebaseAuth } from "@/lib/firebase";
import type { PaginatedResponse } from "@/types/api";
import type { Course } from "@/types/course";
import type { CourseReport } from "@/types/attendance";

export function CourseReportView() {
  const [selectedCourseId, setSelectedCourseId] = useState("");
  const [exporting, setExporting] = useState(false);

  const coursesQuery = useQuery({
    queryKey: queryKeys.courses.list({}),
    queryFn: () => api.get<PaginatedResponse<Course>>("/api/courses?page=1&page_size=100"),
  });

  const activeCourseId =
    selectedCourseId || coursesQuery.data?.items?.[0]?.course_id || "";

  const reportQuery = useQuery({
    queryKey: queryKeys.reports.course(activeCourseId),
    queryFn: () =>
      api.get<CourseReport>(`/api/reports/course/${activeCourseId}?export=json`),
    enabled: Boolean(activeCourseId),
  });

  async function handleExportCsv() {
    if (!activeCourseId) return;
    setExporting(true);
    try {
      const token = await getFirebaseAuth().currentUser?.getIdToken();
      const res = await fetch(
        `${API_BASE_URL}/api/reports/course/${activeCourseId}?export=csv`,
        {
          headers: token ? { Authorization: `Bearer ${token}` } : {},
        },
      );
      if (!res.ok) return;
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${(reportQuery.data?.course_code ?? activeCourseId).replace(/\s+/g, "_")}_attendance.csv`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } finally {
      setExporting(false);
    }
  }

  const courses = coursesQuery.data?.items ?? [];
  const report = reportQuery.data;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-[-0.96px] text-navy dark:text-foreground">
            Course Reports
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Attendance percentages computed from closed sessions only.
          </p>
        </div>
        <Button
          onClick={() => void handleExportCsv()}
          disabled={!report || exporting}
          className="min-h-[44px] w-full bg-navy text-white hover:bg-navy-800 sm:min-h-[36px] sm:w-auto"
        >
          <Download className="mr-2 h-4 w-4" />
          {exporting ? "Exporting..." : "Export CSV"}
        </Button>
      </div>

      <div className="sm:max-w-sm">
        <label htmlFor="report-course" className="mb-1 block text-sm font-medium text-navy dark:text-foreground">
          Course
        </label>
        {coursesQuery.isLoading ? (
          <Skeleton className="h-10 w-full" />
        ) : (
          <select
            id="report-course"
            value={activeCourseId}
            onChange={(e) => setSelectedCourseId(e.target.value)}
            className="h-11 w-full rounded-md border border-slate-200 bg-white px-3 text-sm text-navy dark:border-slate-700 dark:bg-slate-900 dark:text-foreground sm:h-9"
          >
            {courses.map((c) => (
              <option key={c.course_id} value={c.course_id}>
                {c.course_code} — {c.course_title}
              </option>
            ))}
          </select>
        )}
      </div>

      {reportQuery.isLoading ? (
        <div className="space-y-2">
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-10 w-full" />
        </div>
      ) : reportQuery.isError ? (
        <ErrorBanner message="Failed to load course report." />
      ) : report ? (
        <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 text-xs text-slate-500 dark:border-slate-800">
              <tr>
                <th className="px-4 py-2.5 font-medium">Student</th>
                <th className="px-4 py-2.5 font-medium">Matric No.</th>
                <th className="px-4 py-2.5 font-medium">Attended</th>
                <th className="px-4 py-2.5 font-medium">AP (%)</th>
                {report.sessions.map((s) => (
                  <th key={s.session_id} className="px-3 py-2.5 font-medium whitespace-nowrap">
                    {s.title}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {report.students.length === 0 ? (
                <tr>
                  <td
                    colSpan={4 + report.sessions.length}
                    className="px-4 py-8 text-center text-xs text-slate-500"
                  >
                    No students enrolled in this course yet.
                  </td>
                </tr>
              ) : (
                report.students.map((row) => (
                  <tr key={row.student_id} className="h-11 hover:bg-slate-50 dark:hover:bg-slate-800/50">
                    <td className="px-4 font-medium text-navy dark:text-foreground">
                      {row.full_name}
                    </td>
                    <td className="px-4 font-mono text-xs text-slate-600 dark:text-slate-300">
                      {row.matric_number}
                    </td>
                    <td className="px-4 font-mono text-xs text-slate-600 dark:text-slate-300">
                      {row.sessions_attended} / {row.sessions_counted}
                    </td>
                    <td className="px-4 font-mono text-xs font-semibold text-navy dark:text-foreground">
                      {typeof row.attendance_percentage === "number"
                        ? `${row.attendance_percentage.toFixed(1)}%`
                        : row.attendance_percentage}
                    </td>
                    {report.sessions.map((s) => (
                      <td key={s.session_id} className="px-3">
                        <StatusBadge
                          variant={
                            row.session_statuses[s.session_id] === "present"
                              ? "present"
                              : "absent"
                          }
                        />
                      </td>
                    ))}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      ) : null}
    </div>
  );
}
