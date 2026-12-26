"use client";

import { useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Plus } from "lucide-react";

import { DataTable, type ColumnDef } from "@/components/shared/DataTable";
import { ErrorBanner } from "@/components/shared/ErrorBanner";
import { Skeleton } from "@/components/shared/Skeleton";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { queryKeys } from "@/hooks/use-api";
import { ApiError, api } from "@/lib/api";
import type { PaginatedResponse } from "@/types/api";
import type { Course, CourseCreatePayload } from "@/types/course";
import type { Lecturer } from "@/types/lecturer";

const INITIAL_FORM: CourseCreatePayload = {
  course_code: "",
  course_title: "",
  semester: "First",
  academic_session: "2025/2026",
  lecturer_id: "",
};

export function CourseManagement() {
  const queryClient = useQueryClient();
  const [createOpen, setCreateOpen] = useState(false);
  const [form, setForm] = useState<CourseCreatePayload>(INITIAL_FORM);
  const [formError, setFormError] = useState<string | null>(null);

  const coursesQuery = useQuery({
    queryKey: queryKeys.courses.list({}),
    queryFn: () => api.get<PaginatedResponse<Course>>("/api/courses?page=1&page_size=100"),
  });

  const lecturersQuery = useQuery({
    queryKey: queryKeys.lecturers.list({ page: 1, page_size: 100 }),
    queryFn: () => api.get<PaginatedResponse<Lecturer>>("/api/lecturers?page=1&page_size=100"),
  });

  const createMutation = useMutation({
    mutationFn: (payload: CourseCreatePayload) => api.post<Course>("/api/courses", payload),
    onSuccess: () => {
      setForm(INITIAL_FORM);
      setFormError(null);
      setCreateOpen(false);
      void queryClient.invalidateQueries({ queryKey: queryKeys.courses.all });
    },
    onError: (err) => {
      setFormError(err instanceof ApiError ? err.message : "Failed to create course.");
    },
  });

  function handleSubmit(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    setFormError(null);
    createMutation.mutate(form);
  }

  const lecturers = lecturersQuery.data?.items ?? [];
  const lecturerMap = new Map(lecturers.map((l) => [l.lecturer_id, l.full_name]));

  const columns: ColumnDef<Course>[] = [
    {
      key: "course_code",
      header: "Code",
      cell: (c) => <span className="font-mono text-xs font-medium">{c.course_code}</span>,
    },
    { key: "course_title", header: "Title", cell: (c) => c.course_title },
    { key: "semester", header: "Semester", cell: (c) => c.semester },
    { key: "academic_session", header: "Session", cell: (c) => c.academic_session },
    {
      key: "lecturer",
      header: "Lecturer",
      cell: (c) => lecturerMap.get(c.lecturer_id) ?? c.lecturer_id,
    },
    {
      key: "status",
      header: "Status",
      cell: (c) => <StatusBadge variant={c.is_active ? "active" : "closed"} />,
    },
  ];

  return (
    <div className="space-y-4">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-semibold tracking-[-0.96px] text-navy dark:text-foreground">
            Courses
          </h1>
          <p className="text-sm text-slate-500">Create courses and assign lecturers.</p>
        </div>
        <Button onClick={() => setCreateOpen(true)} className="gap-2">
          <Plus className="h-4 w-4" />
          Create Course
        </Button>
      </div>

      {coursesQuery.error && (
        <ErrorBanner
          message={
            coursesQuery.error instanceof ApiError
              ? coursesQuery.error.message
              : "Failed to load courses."
          }
        />
      )}

      {coursesQuery.isLoading ? (
        <Skeleton className="h-64 w-full" />
      ) : (
        <DataTable
          columns={columns}
          data={coursesQuery.data?.items ?? []}
          rowKey={(c) => c.course_id}
          emptyMessage="No courses created yet."
        />
      )}

      {createOpen && (
        <div role="dialog" aria-modal="true" className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <form
            onSubmit={handleSubmit}
            className="w-full max-w-lg space-y-4 rounded-md border border-border bg-card p-6"
          >
            <h2 className="text-lg font-semibold text-foreground">Create Course</h2>
            {formError && <ErrorBanner message={formError} onDismiss={() => setFormError(null)} />}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <Input
                placeholder="Course code (e.g. CSC301)"
                required
                value={form.course_code}
                onChange={(e) => setForm({ ...form, course_code: e.target.value })}
              />
              <Input
                placeholder="Course title"
                required
                value={form.course_title}
                onChange={(e) => setForm({ ...form, course_title: e.target.value })}
              />
              <Input
                placeholder="Semester (e.g. First)"
                required
                value={form.semester}
                onChange={(e) => setForm({ ...form, semester: e.target.value })}
              />
              <Input
                placeholder="Session (e.g. 2025/2026)"
                required
                value={form.academic_session}
                onChange={(e) => setForm({ ...form, academic_session: e.target.value })}
              />
              <select
                required
                value={form.lecturer_id}
                onChange={(e) => setForm({ ...form, lecturer_id: e.target.value })}
                className="flex h-11 w-full rounded-md border border-border bg-card px-3 py-2 text-sm text-foreground sm:col-span-2 md:h-9"
              >
                <option value="">Select lecturer...</option>
                {lecturers
                  .filter((l) => l.is_active)
                  .map((l) => (
                    <option key={l.lecturer_id} value={l.lecturer_id}>
                      {l.full_name} ({l.staff_number})
                    </option>
                  ))}
              </select>
            </div>
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setCreateOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={createMutation.isPending}>
                {createMutation.isPending ? "Saving..." : "Save Course"}
              </Button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
