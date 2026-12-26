"use client";

import type { StudentCourseSummary } from "@/types/attendance";

interface EnrolledCoursesProps {
  courses: StudentCourseSummary[];
}

export function EnrolledCourses({ courses }: EnrolledCoursesProps) {
  return (
    <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
      <table className="w-full text-left text-sm">
        <thead className="border-b border-slate-200 text-xs text-slate-500 dark:border-slate-800">
          <tr>
            <th className="px-4 py-2.5 font-medium">Course Code</th>
            <th className="px-4 py-2.5 font-medium">Course Title</th>
            <th className="px-4 py-2.5 font-medium">Sessions Attended</th>
            <th className="px-4 py-2.5 font-medium">AP (%)</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
          {courses.length === 0 ? (
            <tr>
              <td colSpan={4} className="px-4 py-8 text-center text-xs text-slate-500">
                You are not enrolled in any courses yet.
              </td>
            </tr>
          ) : (
            courses.map((course) => (
              <tr key={course.course_id} className="h-11 hover:bg-slate-50 dark:hover:bg-slate-800/50">
                <td className="px-4 font-mono text-xs font-medium text-navy dark:text-foreground">
                  {course.course_code}
                </td>
                <td className="px-4 text-slate-700 dark:text-slate-300">
                  {course.course_title}
                </td>
                <td className="px-4 font-mono text-xs text-slate-600 dark:text-slate-300">
                  {course.sessions_attended} / {course.sessions_counted}
                </td>
                <td className="px-4 font-mono text-xs font-semibold text-navy dark:text-foreground">
                  {typeof course.attendance_percentage === "number"
                    ? `${course.attendance_percentage.toFixed(1)}%`
                    : course.attendance_percentage}
                </td>
              </tr>
            ))
          )}
        </tbody>
      </table>
    </div>
  );
}
