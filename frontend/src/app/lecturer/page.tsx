"use client";

import { useMemo } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { BookOpen, CalendarClock, BarChart3, ScanBarcode } from "lucide-react";

import { Skeleton } from "@/components/shared/Skeleton";
import { Button } from "@/components/ui/button";
import { queryKeys } from "@/hooks/use-api";
import { useCurrentUser } from "@/hooks/use-current-user";
import { api } from "@/lib/api";
import type { PaginatedResponse } from "@/types/api";
import type { Course } from "@/types/course";
import type { AttendanceSession } from "@/types/session";

export default function LecturerDashboardPage() {
  const { data: currentUser } = useCurrentUser();
  const displayName = currentUser?.full_name?.trim();

  const coursesQuery = useQuery({
    queryKey: queryKeys.courses.list({}),
    queryFn: () => api.get<PaginatedResponse<Course>>("/api/courses?page=1&page_size=100"),
  });

  const courses = coursesQuery.data?.items ?? [];
  const assignedCount = courses.length;
  const firstCourseId = courses[0]?.course_id ?? "";

  const sessionsQuery = useQuery({
    queryKey: queryKeys.sessions.list({ course_id: firstCourseId, _dashboard: true }),
    queryFn: async () => {
      const allSessions: AttendanceSession[] = [];
      for (const c of courses) {
        const response = await api.get<PaginatedResponse<AttendanceSession>>(
          `/api/sessions?course_id=${encodeURIComponent(c.course_id)}&page=1&page_size=100`,
        );
        allSessions.push(...response.items);
      }
      return allSessions;
    },
    enabled: courses.length > 0,
  });

  const activeSessionCount = useMemo(
    () => (sessionsQuery.data ?? []).filter((s) => s.status === "active").length,
    [sessionsQuery.data],
  );

  const todayAttendanceRate = useMemo(() => {
    if (!sessionsQuery.data) return null;
    const now = new Date();
    const startOfDay = new Date(now.getFullYear(), now.getMonth(), now.getDate()).toISOString();
    const todaySessions = sessionsQuery.data.filter(
      (s) => s.status === "closed" && s.start_time && s.start_time >= startOfDay,
    );
    if (todaySessions.length === 0) return "N/A";
    return `${todaySessions.length} closed`;
  }, [sessionsQuery.data]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-xs font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Lecturer Dashboard
          </p>
          <h1 className="text-2xl font-semibold tracking-[-0.96px] text-navy dark:text-foreground">
            {displayName ? `Welcome, ${displayName}` : "Welcome"}
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Manage attendance sessions, scan student barcodes, and export course reports.
          </p>
        </div>
        <Button asChild className="min-h-[44px] w-full bg-navy text-white hover:bg-navy-800 sm:min-h-[36px] sm:w-auto">
          <Link href="/lecturer/scan">
            <ScanBarcode className="mr-2 h-4 w-4" />
            Scan Attendance
          </Link>
        </Button>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {/* Assigned Courses */}
        <div className="rounded-lg border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400">
            <span className="text-sm">Assigned Courses</span>
            <BookOpen className="h-4 w-4" />
          </div>
          <div className="mt-2 font-mono text-[32px] font-bold leading-none text-navy dark:text-foreground">
            {coursesQuery.isLoading ? <Skeleton className="h-8 w-16" /> : assignedCount}
          </div>
        </div>

        {/* Active Sessions */}
        <div className="rounded-lg border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400">
            <span className="text-sm">Active Sessions</span>
            <CalendarClock className="h-4 w-4" />
          </div>
          <div className="mt-2 font-mono text-[32px] font-bold leading-none text-navy dark:text-foreground">
            {coursesQuery.isLoading || sessionsQuery.isLoading ? (
              <Skeleton className="h-8 w-16" />
            ) : (
              activeSessionCount
            )}
          </div>
        </div>

        {/* Today's Attendance Rate */}
        <div className="rounded-lg border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400">
            <span className="text-sm">Today&apos;s Attendance</span>
            <BarChart3 className="h-4 w-4" />
          </div>
          <div className="mt-2 font-mono text-[32px] font-bold leading-none text-navy dark:text-foreground">
            {coursesQuery.isLoading || sessionsQuery.isLoading ? (
              <Skeleton className="h-8 w-16" />
            ) : (
              todayAttendanceRate ?? "N/A"
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
