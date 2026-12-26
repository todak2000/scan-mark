"use client";

import { useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CalendarClock, Lock, Play, Plus, Users, XCircle } from "lucide-react";

import { ConfirmDialog } from "@/components/shared/ConfirmDialog";
import { DataTable, type ColumnDef } from "@/components/shared/DataTable";
import { ErrorBanner } from "@/components/shared/ErrorBanner";
import { LoadingSpinner } from "@/components/shared/LoadingSpinner";
import { Skeleton } from "@/components/shared/Skeleton";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { queryKeys, useOptimisticMutation } from "@/hooks/use-api";
import { api, ApiError } from "@/lib/api";
import { formatTimestamp } from "@/lib/utils";
import type { Course } from "@/types/course";
import type { PaginatedResponse } from "@/types/api";
import type {
  AttendanceSession,
  SessionCreatePayload,
  SessionStatus,
} from "@/types/session";

type TargetStatus = Exclude<SessionStatus, "scheduled">;

interface PendingTransition {
  session: AttendanceSession;
  nextStatus: TargetStatus;
}

export function SessionManagement() {
  const queryClient = useQueryClient();

  const [selectedCourseId, setSelectedCourseId] = useState("");
  const [title, setTitle] = useState("");
  const [startTime, setStartTime] = useState("");
  const [endTime, setEndTime] = useState("");
  const [formError, setFormError] = useState<string | null>(null);
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [pendingTransition, setPendingTransition] =
    useState<PendingTransition | null>(null);
  const [viewingSession, setViewingSession] = useState<AttendanceSession | null>(null);

  const coursesQuery = useQuery({
    queryKey: queryKeys.courses.list({}),
    queryFn: () =>
      api.get<PaginatedResponse<Course>>("/api/courses?page=1&page_size=100"),
  });

  const activeCourseId =
    selectedCourseId || coursesQuery.data?.items?.[0]?.course_id || "";

  const attendanceListQuery = useQuery({
    queryKey: [
      ...queryKeys.attendance.byCourse(activeCourseId),
      { session_id: viewingSession?.session_id ?? "" },
    ],
    queryFn: () =>
      api.get<
        PaginatedResponse<{
          record_id: string;
          session_id: string;
          course_code: string;
          student_id: string;
          full_name: string;
          matric_number: string;
          recorded_at: string | null;
          status: string;
        }>
      >(
        `/api/attendance/course/${encodeURIComponent(activeCourseId)}?session_id=${encodeURIComponent(viewingSession?.session_id ?? "")}&page=1&page_size=1000`,
      ),
    enabled: Boolean(activeCourseId && viewingSession),
  });

  const sessionsQuery = useQuery({
    queryKey: queryKeys.sessions.list({ course_id: activeCourseId }),
    queryFn: () =>
      api.get<PaginatedResponse<AttendanceSession>>(
        `/api/sessions?course_id=${encodeURIComponent(activeCourseId)}&page=1&page_size=100`,
      ),
    enabled: Boolean(activeCourseId),
  });

  const createMutation = useMutation({
    mutationFn: (payload: SessionCreatePayload) =>
      api.post<AttendanceSession>("/api/sessions", payload),
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: queryKeys.sessions.list({ course_id: activeCourseId }),
      });
      setTitle("");
      setStartTime("");
      setEndTime("");
      setFormError(null);
      setShowCreateForm(false);
    },
    onError: (err) => {
      setFormError(
        err instanceof ApiError ? err.message : "Failed to create session.",
      );
    },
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

  function handleCreateSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError(null);

    if (!activeCourseId) {
      setFormError("Please select a course.");
      return;
    }
    if (!title.trim() || !startTime || !endTime) {
      setFormError("All fields are required.");
      return;
    }
    const startIso = new Date(startTime).toISOString();
    const endIso = new Date(endTime).toISOString();
    if (new Date(startIso) >= new Date(endIso)) {
      setFormError("Start time must be before end time.");
      return;
    }

    createMutation.mutate({
      course_id: activeCourseId,
      title: title.trim(),
      start_time: startIso,
      end_time: endIso,
    });
  }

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
          {row.start_time ? formatTimestamp(row.start_time) : "—"}
        </span>
      ),
    },
    {
      key: "end_time",
      header: "End",
      cell: (row) => (
        <span className="font-mono text-xs text-slate-600 dark:text-slate-300">
          {row.end_time ? formatTimestamp(row.end_time) : "—"}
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
        <div className="flex items-center gap-2 whitespace-nowrap">
          <Button
            size="sm"
            variant="outline"
            className="min-h-[36px] gap-1.5"
            onClick={() => setViewingSession(row)}
          >
            <Users className="h-3.5 w-3.5" />
            Attendance
          </Button>
          {row.status === "scheduled" && (
            <Button
              size="sm"
              className="min-h-[36px] gap-1.5 bg-navy text-white hover:bg-navy-800"
              onClick={() =>
                setPendingTransition({ session: row, nextStatus: "active" })
              }
            >
              <Play className="h-3.5 w-3.5" />
              Activate
            </Button>
          )}
          {row.status === "active" && (
            <Button
              size="sm"
              variant="outline"
              className="min-h-[36px] gap-1.5"
              onClick={() =>
                setPendingTransition({ session: row, nextStatus: "closed" })
              }
            >
              <Lock className="h-3.5 w-3.5" />
              Close
            </Button>
          )}
          {(row.status === "scheduled" || row.status === "active") && (
            <Button
              size="sm"
              variant="destructive"
              className="min-h-[36px] gap-1.5"
              onClick={() =>
                setPendingTransition({ session: row, nextStatus: "cancelled" })
              }
            >
              <XCircle className="h-3.5 w-3.5" />
              Cancel
            </Button>
          )}
        </div>
      ),
    },
  ];

  const courses = coursesQuery.data?.items ?? [];

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-[-0.96px] text-navy dark:text-foreground">
            Attendance Sessions
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Schedule, activate, close, or cancel attendance sessions for your courses.
          </p>
        </div>
        <Button
          className="min-h-[44px] w-full bg-navy text-white hover:bg-navy-800 sm:min-h-[36px] sm:w-auto"
          onClick={() => setShowCreateForm((prev) => !prev)}
          disabled={courses.length === 0}
        >
          <Plus className="mr-2 h-4 w-4" />
          New Session
        </Button>
      </div>

      {/* Course Selector */}
      <div className="flex flex-col gap-2 sm:max-w-sm">
        <label
          htmlFor="session-course-select"
          className="text-sm font-medium text-navy dark:text-foreground"
        >
          Course
        </label>
        {coursesQuery.isLoading ? (
          <Skeleton className="h-10 w-full" />
        ) : coursesQuery.isError ? (
          <ErrorBanner message="Failed to load courses." />
        ) : courses.length === 0 ? (
          <p className="text-sm text-slate-500">
            No courses assigned yet. Ask an administrator to assign a course.
          </p>
        ) : (
          <select
            id="session-course-select"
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

      {/* Create Session Form */}
      {showCreateForm && (
        <form
          onSubmit={handleCreateSubmit}
          className="space-y-4 rounded-lg border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900"
        >
          <div className="flex items-center gap-2 text-sm font-semibold text-navy dark:text-foreground">
            <CalendarClock className="h-4 w-4" />
            Create Attendance Session
          </div>
          {formError && <ErrorBanner message={formError} />}
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            <div className="space-y-1">
              <label htmlFor="session-title" className="text-xs font-medium text-slate-600 dark:text-slate-300">
                Session Title
              </label>
              <Input
                id="session-title"
                placeholder="e.g. Week 4 Lecture"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                required
              />
            </div>
            <div className="space-y-1">
              <label htmlFor="session-start" className="text-xs font-medium text-slate-600 dark:text-slate-300">
                Start Time
              </label>
              <Input
                id="session-start"
                type="datetime-local"
                value={startTime}
                onChange={(e) => setStartTime(e.target.value)}
                required
              />
            </div>
            <div className="space-y-1">
              <label htmlFor="session-end" className="text-xs font-medium text-slate-600 dark:text-slate-300">
                End Time
              </label>
              <Input
                id="session-end"
                type="datetime-local"
                value={endTime}
                onChange={(e) => setEndTime(e.target.value)}
                required
              />
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Button
              type="submit"
              className="min-h-[44px] bg-navy text-white hover:bg-navy-800 sm:min-h-[36px]"
              disabled={createMutation.isPending}
            >
              {createMutation.isPending ? <LoadingSpinner className="mr-2 h-4 w-4" /> : null}
              Create Session
            </Button>
            <Button
              type="button"
              variant="outline"
              className="min-h-[44px] sm:min-h-[36px]"
              onClick={() => {
                setShowCreateForm(false);
                setFormError(null);
              }}
            >
              Cancel
            </Button>
          </div>
        </form>
      )}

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
          emptyMessage="No attendance sessions scheduled for this course yet."
        />
      )}

      {/* Session Attendance List Modal */}
      {viewingSession && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
        >
          <div className="w-full max-w-2xl space-y-4 rounded-lg border border-border bg-card p-6">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-lg font-semibold text-foreground">
                  {viewingSession.title} — Attendance
                </h2>
                <p className="text-xs text-slate-500">
                  {attendanceListQuery.data?.items?.length ?? 0} checked in
                </p>
              </div>
              <Button
                variant="outline"
                size="sm"
                onClick={() => setViewingSession(null)}
              >
                Close
              </Button>
            </div>

            {attendanceListQuery.isLoading ? (
              <div className="space-y-2">
                <Skeleton className="h-9 w-full" />
                <Skeleton className="h-9 w-full" />
              </div>
            ) : attendanceListQuery.isError ? (
              <ErrorBanner message="Failed to load attendance list." />
            ) : (attendanceListQuery.data?.items?.length ?? 0) === 0 ? (
              <p className="py-6 text-center text-sm text-slate-500">
                No students checked in for this session yet.
              </p>
            ) : (
              <div className="max-h-80 overflow-y-auto rounded-md border border-border">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-border text-xs text-slate-500">
                    <tr>
                      <th className="whitespace-nowrap px-4 py-2 font-medium">Student</th>
                      <th className="whitespace-nowrap px-4 py-2 font-medium">Matric No.</th>
                      <th className="whitespace-nowrap px-4 py-2 font-medium">Recorded At</th>
                      <th className="whitespace-nowrap px-4 py-2 font-medium">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {(attendanceListQuery.data?.items ?? []).map((rec) => (
                      <tr key={rec.record_id}>
                        <td className="whitespace-nowrap px-4 py-2.5 text-sm font-medium text-foreground">
                          {rec.full_name || rec.student_id || rec.record_id}
                        </td>
                        <td className="whitespace-nowrap px-4 py-2.5 font-mono text-xs text-slate-500">
                          {rec.matric_number || "—"}
                        </td>
                        <td className="whitespace-nowrap px-4 py-2.5 font-mono text-xs text-slate-500">
                          {rec.recorded_at ? formatTimestamp(rec.recorded_at) : "—"}
                        </td>
                        <td className="whitespace-nowrap px-4 py-2.5">
                          <StatusBadge
                            variant={rec.status === "present" ? "present" : "absent"}
                          />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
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
