"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";

import { ConfirmDialog } from "@/components/shared/ConfirmDialog";
import { DataTable, type ColumnDef } from "@/components/shared/DataTable";
import { ErrorBanner } from "@/components/shared/ErrorBanner";
import { Skeleton } from "@/components/shared/Skeleton";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { Button } from "@/components/ui/button";
import { queryKeys, useOptimisticMutation } from "@/hooks/use-api";
import { api } from "@/lib/api";
import { formatTimestamp } from "@/lib/utils";
import type { PaginatedResponse } from "@/types/api";
import type { Course } from "@/types/course";
import type { AttendanceSession, SessionStatus } from "@/types/session";

type TargetStatus = Exclude<SessionStatus, "scheduled">;

interface PendingTransition {
  session: AttendanceSession;
  nextStatus: TargetStatus;
}

export function SessionOverview() {
  const [selectedCourseId, setSelectedCourseId] = useState("");
  const [pendingTransition, setPendingTransition] =
    useState<PendingTransition | null>(null);

  const coursesQuery = useQuery({
    queryKey: queryKeys.courses.list({}),
    queryFn: () =>
      api.get<PaginatedResponse<Course>>("/api/courses?page=1&page_size=100"),
  });

  const courses = coursesQuery.data?.items ?? [];
  const activeCourseId =
    selectedCourseId || courses[0]?.course_id || "";

  const sessionsQuery = useQuery({
    queryKey: queryKeys.sessions.list({ course_id: activeCourseId }),
    queryFn: () =>
      api.get<PaginatedResponse<AttendanceSession>>(
        `/api/sessions?course_id=${encodeURIComponent(activeCourseId)}&page=1&page_size=100`,
      ),
    enabled: Boolean(activeCourseId),
  });

  const transitionMutation = useOptimisticMutation<
    PaginatedResponse<AttendanceSession>,
    { sessionId: string; status: TargetStatus }
  >({
    queryKey: queryKeys.sessions.list({ course_id: activeCourseId }),
    mutationFn: ({ sessionId, status }) =>
      api.patch<AttendanceSession>(`/api/sessions/${sessionId}/status`, {
        status,
      }),
    optimisticUpdate: (oldData, { sessionId, status }) => ({
      ...oldData,
      items: oldData.items.map((s) =>
        s.session_id === sessionId ? { ...s, status } : s,
      ),
    }),
  });

  function confirmTransition() {
    if (!pendingTransition) return;
    transitionMutation.mutate({
      sessionId: pendingTransition.session.session_id,
      status: pendingTransition.nextStatus,
    });
    setPendingTransition(null);
  }

  const columns: ColumnDef<AttendanceSession>[] = [
    {
      key: "title",
      header: "Session Title",
      cell: (row) => (
        <span className="font-medium text-navy dark:text-foreground">
          {row.title}
        </span>
      ),
    },
    {
      key: "start_time",
      header: "Start",
      cell: (row) => (
        <span className="font-mono text-xs text-slate-600 dark:text-slate-300">
          {row.start_time ? formatTimestamp(row.start_time) : "\u2014"}
        </span>
      ),
    },
    {
      key: "end_time",
      header: "End",
      cell: (row) => (
        <span className="font-mono text-xs text-slate-600 dark:text-slate-300">
          {row.end_time ? formatTimestamp(row.end_time) : "\u2014"}
        </span>
      ),
    },
    {
      key: "status",
      header: "Status",
      cell: (row) => <StatusBadge variant={row.status} />,
    },
    {
      key: "actions",
      header: "Actions",
      cell: (row) => (
        <div className="flex flex-wrap items-center gap-2">
          {row.status === "scheduled" && (
            <Button
              size="sm"
              className="min-h-[36px] bg-navy text-white hover:bg-navy-800"
              onClick={() =>
                setPendingTransition({ session: row, nextStatus: "active" })
              }
            >
              Activate
            </Button>
          )}
          {row.status === "active" && (
            <Button
              size="sm"
              variant="outline"
              className="min-h-[36px]"
              onClick={() =>
                setPendingTransition({ session: row, nextStatus: "closed" })
              }
            >
              Close
            </Button>
          )}
          {(row.status === "scheduled" || row.status === "active") && (
            <Button
              size="sm"
              variant="destructive"
              className="min-h-[36px]"
              onClick={() =>
                setPendingTransition({ session: row, nextStatus: "cancelled" })
              }
            >
              Cancel
            </Button>
          )}
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-[-0.96px] text-navy dark:text-foreground">
          Attendance Sessions
        </h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          View and manage attendance sessions across all courses.
        </p>
      </div>

      {/* Course Selector */}
      <div className="flex flex-col gap-2 sm:max-w-sm">
        <label
          htmlFor="admin-session-course-select"
          className="text-sm font-medium text-navy dark:text-foreground"
        >
          Course
        </label>
        {coursesQuery.isLoading ? (
          <Skeleton className="h-10 w-full" />
        ) : coursesQuery.isError ? (
          <ErrorBanner message="Failed to load courses." />
        ) : courses.length === 0 ? (
          <p className="text-sm text-slate-500">No courses found.</p>
        ) : (
          <select
            id="admin-session-course-select"
            value={activeCourseId}
            onChange={(e) => setSelectedCourseId(e.target.value)}
            className="h-11 rounded-md border border-slate-200 bg-white px-3 text-sm text-navy focus:outline-none focus:ring-2 focus:ring-navy dark:border-slate-700 dark:bg-slate-900 dark:text-foreground sm:h-9"
          >
            {courses.map((course) => (
              <option key={course.course_id} value={course.course_id}>
                {course.course_code} — {course.course_title}
              </option>
            ))}
          </select>
        )}
      </div>

      {/* Sessions Table */}
      {sessionsQuery.isLoading ? (
        <div className="space-y-2">
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-10 w-full" />
        </div>
      ) : sessionsQuery.isError ? (
        <ErrorBanner message="Failed to load attendance sessions." />
      ) : (
        <DataTable
          columns={columns}
          data={sessionsQuery.data?.items ?? []}
          rowKey={(row) => row.session_id}
          emptyMessage="No attendance sessions for this course yet."
        />
      )}

      {/* Confirm Status Transition Dialog */}
      <ConfirmDialog
        open={pendingTransition !== null}
        title={
          pendingTransition
            ? `Mark session as ${pendingTransition.nextStatus}?`
            : ""
        }
        description={
          pendingTransition
            ? `This will change "${pendingTransition.session.title}" from ${pendingTransition.session.status} to ${pendingTransition.nextStatus}.`
            : ""
        }
        confirmLabel={
          pendingTransition?.nextStatus === "cancelled"
            ? "Cancel Session"
            : pendingTransition?.nextStatus === "closed"
              ? "Close Session"
              : "Activate Session"
        }
        destructive={pendingTransition?.nextStatus === "cancelled"}
        onConfirm={confirmTransition}
        onCancel={() => setPendingTransition(null)}
      />
    </div>
  );
}
