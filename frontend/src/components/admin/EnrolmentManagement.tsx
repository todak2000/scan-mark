"use client";

import { useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Download, Upload } from "lucide-react";

import { DataTable, type ColumnDef } from "@/components/shared/DataTable";
import { ErrorBanner } from "@/components/shared/ErrorBanner";
import { Skeleton } from "@/components/shared/Skeleton";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { Button } from "@/components/ui/button";
import { queryKeys, useOptimisticMutation } from "@/hooks/use-api";
import { ApiError, api } from "@/lib/api";
import type { PaginatedResponse } from "@/types/api";
import type { Course } from "@/types/course";
import type { BulkEnrolmentResult, Enrolment } from "@/types/enrolment";
import type { Student } from "@/types/student";

export function EnrolmentManagement() {
  const queryClient = useQueryClient();
  const [selectedCourseId, setSelectedCourseId] = useState("");
  const [selectedStudentId, setSelectedStudentId] = useState("");
  const [csvFile, setCsvFile] = useState<File | null>(null);
  const [bulkResult, setBulkResult] = useState<BulkEnrolmentResult | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const coursesQuery = useQuery({
    queryKey: queryKeys.courses.list({}),
    queryFn: () => api.get<PaginatedResponse<Course>>("/api/courses?page=1&page_size=100"),
  });

  const studentsQuery = useQuery({
    queryKey: queryKeys.students.list({ page: 1, page_size: 100 }),
    queryFn: () => api.get<PaginatedResponse<Student>>("/api/students?page=1&page_size=100"),
  });

  const listKey = queryKeys.enrolments.list({ course_id: selectedCourseId });
  const enrolmentsQuery = useQuery({
    queryKey: listKey,
    queryFn: () => api.get<PaginatedResponse<Enrolment>>(`/api/enrolments?course_id=${encodeURIComponent(selectedCourseId)}&page=1&page_size=100`),
    enabled: Boolean(selectedCourseId),
  });

  const enrolMutation = useMutation({
    mutationFn: (payload: { student_id: string; course_id: string }) =>
      api.post<Enrolment>("/api/enrolments", payload),
    onSuccess: () => {
      setSelectedStudentId("");
      setActionError(null);
      void queryClient.invalidateQueries({ queryKey: queryKeys.enrolments.all });
    },
    onError: (err) => {
      setActionError(err instanceof ApiError ? err.message : "Failed to enrol student.");
    },
  });

  const bulkMutation = useMutation({
    mutationFn: (formData: FormData) => api.post<BulkEnrolmentResult>("/api/enrolments/bulk", formData),
    onSuccess: (res) => {
      setBulkResult(res);
      setCsvFile(null);
      setActionError(null);
      void queryClient.invalidateQueries({ queryKey: queryKeys.enrolments.all });
    },
    onError: (err) => {
      setActionError(err instanceof ApiError ? err.message : "Bulk enrolment failed.");
    },
  });

  const toggleMutation = useOptimisticMutation<
    PaginatedResponse<Enrolment>,
    { enrolmentId: string; nextActive: boolean }
  >({
    queryKey: listKey,
    mutationFn: ({ enrolmentId, nextActive }) =>
      api.patch<Enrolment>(`/api/enrolments/${enrolmentId}`, { is_active: nextActive }),
    optimisticUpdate: (oldData, { enrolmentId, nextActive }) => ({
      ...oldData,
      items: oldData.items.map((e) => (e.enrolment_id === enrolmentId ? { ...e, is_active: nextActive } : e)),
    }),
    invalidateKeys: [queryKeys.enrolments.all],
  });

  function handleEnrol(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    if (!selectedCourseId || !selectedStudentId) return;
    setActionError(null);
    enrolMutation.mutate({ course_id: selectedCourseId, student_id: selectedStudentId });
  }

  function handleDownloadTemplate(): void {
    const csv = "matric_number\r\nMAT-E2E-001\r\n";
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "enrolment_template.csv";
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }

  function handleBulkUpload(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    if (!selectedCourseId || !csvFile) return;
    const formData = new FormData();
    formData.append("course_id", selectedCourseId);
    formData.append("file", csvFile);
    bulkMutation.mutate(formData);
  }

  const students = studentsQuery.data?.items ?? [];
  const studentMap = new Map(students.map((s) => [s.student_id, s]));

  const columns: ColumnDef<Enrolment>[] = [
    {
      key: "matric",
      header: "Matric No.",
      cell: (e) => (
        <span className="font-mono text-xs">
          {studentMap.get(e.student_id)?.matric_number ?? e.student_id}
        </span>
      ),
    },
    {
      key: "name",
      header: "Student",
      cell: (e) => studentMap.get(e.student_id)?.full_name ?? "—",
    },
    {
      key: "status",
      header: "Status",
      cell: (e) => (
        <StatusBadge
          variant={e.is_active ? "active" : "cancelled"}
          label={e.is_active ? "Active" : "Inactive"}
        />
      ),
    },
    {
      key: "actions",
      header: "Actions",
      cell: (e) => (
        <Button
          variant="outline"
          size="sm"
          onClick={() => toggleMutation.mutate({ enrolmentId: e.enrolment_id, nextActive: !e.is_active })}
        >
          {e.is_active ? "Deactivate" : "Reactivate"}
        </Button>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-[-0.96px] text-navy dark:text-foreground">
          Enrolments
        </h1>
        <p className="text-sm text-slate-500">
          Enrol students individually or upload a CSV with a <code>matric_number</code> column.
        </p>
      </div>

      {actionError && <ErrorBanner message={actionError} onDismiss={() => setActionError(null)} />}

      <div className="space-y-2 max-w-md">
        <label htmlFor="course-select" className="block text-sm font-medium text-foreground">
          Select Course
        </label>
        <select
          id="course-select"
          value={selectedCourseId}
          onChange={(e) => {
            setSelectedCourseId(e.target.value);
            setBulkResult(null);
          }}
          className="flex h-11 w-full rounded-md border border-border bg-card px-3 py-2 text-sm text-foreground md:h-9"
        >
          <option value="">Choose a course...</option>
          {(coursesQuery.data?.items ?? []).map((c) => (
            <option key={c.course_id} value={c.course_id}>
              {c.course_code} — {c.course_title}
            </option>
          ))}
        </select>
      </div>

      {selectedCourseId && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <form onSubmit={handleEnrol} className="space-y-3 rounded-md border border-border bg-card p-4">
            <h2 className="text-sm font-semibold text-foreground">Individual Enrolment</h2>
            <div className="flex flex-col gap-2 sm:flex-row">
              <select
                required
                value={selectedStudentId}
                onChange={(e) => setSelectedStudentId(e.target.value)}
                className="flex h-11 min-w-0 flex-1 rounded-md border border-border bg-card px-3 py-2 text-sm text-foreground md:h-9"
              >
                <option value="">Select student...</option>
                {students.map((s) => (
                  <option key={s.student_id} value={s.student_id}>
                    {s.full_name} ({s.matric_number})
                  </option>
                ))}
              </select>
              <Button type="submit" disabled={enrolMutation.isPending} className="shrink-0">
                Enrol
              </Button>
            </div>
          </form>

          <form onSubmit={handleBulkUpload} className="space-y-3 rounded-md border border-border bg-card p-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-semibold text-foreground">Bulk CSV Upload</h2>
              <Button type="button" variant="outline" size="sm" onClick={handleDownloadTemplate} className="h-8 gap-1.5 text-xs">
                <Download className="h-3.5 w-3.5" />
                Template
              </Button>
            </div>
            <label className="flex cursor-pointer items-center justify-between gap-3 rounded-md border border-dashed border-slate-300 bg-slate-50 px-3 py-2.5 text-xs text-slate-600 transition-colors hover:border-navy hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900/50 dark:text-slate-300 dark:hover:border-slate-500">
              <span className="truncate font-medium">
                {csvFile ? csvFile.name : "Choose a .csv file (matric_number)"}
              </span>
              <span className="shrink-0 rounded bg-white px-2 py-1 text-[11px] font-medium text-navy shadow-sm ring-1 ring-slate-200 dark:bg-slate-800 dark:text-foreground dark:ring-slate-700">
                Browse
              </span>
              <input
                type="file"
                accept=".csv,text/csv"
                onChange={(e) => setCsvFile(e.target.files?.[0] ?? null)}
                className="sr-only"
              />
            </label>
            <Button
              type="submit"
              size="sm"
              disabled={!csvFile || bulkMutation.isPending}
              className="w-full gap-1.5"
            >
              <Upload className="h-3.5 w-3.5" />
              {bulkMutation.isPending ? "Uploading..." : "Upload CSV"}
            </Button>
            {bulkResult && (
              <p className="text-xs text-slate-600 dark:text-slate-300">
                Enrolled: <strong>{bulkResult.enrolled_count}</strong> | Failed:{" "}
                <strong>{bulkResult.failed_count}</strong>
              </p>
            )}
          </form>
        </div>
      )}

      {selectedCourseId && (
        enrolmentsQuery.isLoading ? (
          <Skeleton className="h-64 w-full" />
        ) : (
          <DataTable
            columns={columns}
            data={enrolmentsQuery.data?.items ?? []}
            rowKey={(e) => e.enrolment_id}
            emptyMessage="No students enrolled in this course yet."
          />
        )
      )}
    </div>
  );
}
