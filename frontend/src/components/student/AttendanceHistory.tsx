"use client";

import { StatusBadge } from "@/components/shared/StatusBadge";
import { formatTimestamp } from "@/lib/utils";
import type { StudentAttendanceRecord, StudentCourseSummary } from "@/types/attendance";

interface AttendanceHistoryProps {
  records: StudentAttendanceRecord[];
  courseSummaries?: StudentCourseSummary[];
}

export function AttendanceHistory({ records, courseSummaries = [] }: AttendanceHistoryProps) {
  const apByCourse: Record<string, number | string> = {};
  for (const cs of courseSummaries) {
    apByCourse[cs.course_id] = cs.attendance_percentage;
  }

  return (
    <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
      <table className="w-full text-left text-sm">
        <thead className="border-b border-slate-200 text-xs text-slate-500 dark:border-slate-800">
          <tr>
            <th className="px-4 py-2.5 font-medium">Course</th>
            <th className="px-4 py-2.5 font-medium">Session ID</th>
            <th className="px-4 py-2.5 font-medium">Timestamp</th>
            <th className="px-4 py-2.5 font-medium">Status</th>
            <th className="px-4 py-2.5 font-medium">Course AP</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
          {records.length === 0 ? (
            <tr>
              <td colSpan={5} className="px-4 py-8 text-center text-xs text-slate-500">
                No attendance records yet.
              </td>
            </tr>
          ) : (
            records.map((rec) => {
              const ap = apByCourse[rec.course_id];
              const apDisplay =
                ap === "N/A" || ap === undefined
                  ? "N/A"
                  : `${typeof ap === "number" ? ap.toFixed(1) : ap}%`;

              return (
                <tr key={rec.record_id} className="h-11 hover:bg-slate-50 dark:hover:bg-slate-800/50">
                  <td className="px-4 font-medium text-navy dark:text-foreground">
                    {rec.course_code}
                  </td>
                  <td className="px-4 font-mono text-xs text-slate-600 dark:text-slate-300">
                    {rec.session_id}
                  </td>
                  <td className="px-4 font-mono text-xs text-slate-600 dark:text-slate-300">
                    {rec.recorded_at ? formatTimestamp(rec.recorded_at) : "—"}
                  </td>
                  <td className="px-4">
                    <StatusBadge variant={rec.status === "present" ? "present" : "absent"} />
                  </td>
                  <td className="px-4 font-mono text-xs font-semibold text-navy dark:text-foreground">
                    {apDisplay}
                  </td>
                </tr>
              );
            })
          )}
        </tbody>
      </table>
    </div>
  );
}
