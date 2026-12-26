"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Download, KeyRound, Pencil, Plus, ScanBarcode, Upload } from "lucide-react";

import { CopyablePasswordDialog } from "@/components/shared/CopyablePasswordDialog";
import { DataTable, type ColumnDef } from "@/components/shared/DataTable";
import { ErrorBanner } from "@/components/shared/ErrorBanner";
import { Skeleton } from "@/components/shared/Skeleton";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { queryKeys, useOptimisticMutation } from "@/hooks/use-api";
import { ApiError, api } from "@/lib/api";
import type { PaginatedResponse } from "@/types/api";
import type {
  Student,
  StudentCreatePayload,
  StudentCreateResponse,
  StudentUpdatePayload,
} from "@/types/student";

const INITIAL_FORM: StudentCreatePayload = {
  full_name: "",
  email: "",
  matric_number: "",
  department: "",
  level: "",
  issue_barcode: true,
};

export function StudentManagement() {
  const queryClient = useQueryClient();
  const [search, setSearch] = useState("");
  const [appliedSearch, setAppliedSearch] = useState("");
  const [page, setPage] = useState(1);
  const [csvFile, setCsvFile] = useState<File | null>(null);
  const [bulkResult, setBulkResult] = useState<{
    total: number;
    succeeded: number;
    failed: number;
    errors: { row: number; matric_number: string; error: string }[];
  } | null>(null);
  const pageSize = 20;

  const [createOpen, setCreateOpen] = useState(false);
  const [form, setForm] = useState<StudentCreatePayload>(INITIAL_FORM);
  const [formError, setFormError] = useState<string | null>(null);
  const [created, setCreated] = useState<StudentCreateResponse | null>(null);

  const [editing, setEditing] = useState<Student | null>(null);
  const [editForm, setEditForm] = useState<StudentUpdatePayload>({});

  const listQueryKey = queryKeys.students.list({ q: appliedSearch, page, page_size: pageSize });

  const { data, isLoading, error } = useQuery({
    queryKey: listQueryKey,
    queryFn: () => {
      const params = new URLSearchParams({
        page: String(page),
        page_size: String(pageSize),
      });
      if (appliedSearch) params.set("q", appliedSearch);
      return api.get<PaginatedResponse<Student>>(`/api/students?${params.toString()}`);
    },
  });

  const createMutation = useMutation({
    mutationFn: (payload: StudentCreatePayload) =>
      api.post<StudentCreateResponse>("/api/students", payload),
    onSuccess: (res) => {
      setCreated(res);
      setForm(INITIAL_FORM);
      setFormError(null);
      setCreateOpen(false);
      void queryClient.invalidateQueries({ queryKey: queryKeys.students.all });
    },
    onError: (err) => {
      setFormError(err instanceof ApiError ? err.message : "Failed to create student.");
    },
  });

  const toggleActiveMutation = useOptimisticMutation<
    PaginatedResponse<Student>,
    { studentId: string; nextActive: boolean }
  >({
    queryKey: listQueryKey,
    mutationFn: ({ studentId, nextActive }) =>
      api.patch<Student>(`/api/students/${studentId}`, { is_active: nextActive }),
    optimisticUpdate: (oldData, { studentId, nextActive }) => ({
      ...oldData,
      items: oldData.items.map((s) =>
        s.student_id === studentId ? { ...s, is_active: nextActive } : s,
      ),
    }),
    invalidateKeys: [queryKeys.students.all],
  });

  const editMutation = useOptimisticMutation<
    PaginatedResponse<Student>,
    { studentId: string; payload: StudentUpdatePayload }
  >({
    queryKey: listQueryKey,
    mutationFn: ({ studentId, payload }) =>
      api.patch<Student>(`/api/students/${studentId}`, payload),
    optimisticUpdate: (oldData, { studentId, payload }) => ({
      ...oldData,
      items: oldData.items.map((s) =>
        s.student_id === studentId ? { ...s, ...payload } : s,
      ),
    }),
    invalidateKeys: [queryKeys.students.all],
  });

  function handleCreateSubmit(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    setFormError(null);
    createMutation.mutate(form);
  }

  function handleEditSubmit(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    if (!editing) return;
    editMutation.mutate({ studentId: editing.student_id, payload: editForm });
    setEditing(null);
  }

  const students = data?.items ?? [];
  const total = data?.total ?? 0;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));

  const columns: ColumnDef<Student>[] = [
    { key: "full_name", header: "Name", cell: (s) => <span className="font-medium">{s.full_name}</span> },
    { key: "email", header: "Email", cell: (s) => <span className="text-xs text-slate-500">{s.email}</span> },
    {
      key: "matric_number",
      header: "Matric No.",
      cell: (s) => <span className="font-mono text-xs">{s.matric_number}</span>,
    },
    { key: "department", header: "Department", cell: (s) => s.department },
    { key: "level", header: "Level", cell: (s) => s.level },
    {
      key: "status",
      header: "Status",
      cell: (s) => (
        <StatusBadge
          variant={s.is_active ? "active" : "cancelled"}
          label={s.is_active ? "Active" : "Inactive"}
        />
      ),
    },
    {
      key: "actions",
      header: "Actions",
      cell: (s) => (
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              setEditing(s);
              setEditForm({ full_name: s.full_name, department: s.department, level: s.level });
            }}
            aria-label={`Edit ${s.full_name}`}
          >
            <Pencil className="h-3.5 w-3.5" />
          </Button>
          <Button variant="outline" size="sm" asChild>
            <Link href={`/admin/students/${s.student_id}/barcode`} aria-label={`Barcode for ${s.full_name}`}>
              <ScanBarcode className="mr-1.5 h-3.5 w-3.5" />
              Barcode
            </Link>
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={async () => {
              try {
                const res = await api.post<{ uid: string; temp_password: string }>(
                  `/api/users/${s.uid}/reset-password`,
                  {},
                );
                setCreated({ ...s, temp_password: res.temp_password });
              } catch (err) {
                setFormError(err instanceof ApiError ? err.message : "Failed to reset password.");
              }
            }}
            aria-label={`Reset password for ${s.full_name}`}
          >
            <KeyRound className="mr-1.5 h-3.5 w-3.5" />
            Reset PW
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() =>
              toggleActiveMutation.mutate({ studentId: s.student_id, nextActive: !s.is_active })
            }
          >
            {s.is_active ? "Deactivate" : "Reactivate"}
          </Button>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-4">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-semibold tracking-[-0.96px] text-navy dark:text-foreground">
            Students
          </h1>
          <p className="text-sm text-slate-500">Provision and manage student accounts.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            variant="outline"
            onClick={() => {
              const csv =
                "full_name,email,matric_number,department,level\r\n" +
                "Jane Doe,jane.doe@university.edu,210401001,Computer Science,400\r\n";
              const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
              const url = URL.createObjectURL(blob);
              const a = document.createElement("a");
              a.href = url;
              a.download = "students_template.csv";
              document.body.appendChild(a);
              a.click();
              a.remove();
              URL.revokeObjectURL(url);
            }}
            className="gap-2"
          >
            <Download className="h-4 w-4" />
            CSV Template
          </Button>
          <Button onClick={() => setCreateOpen(true)} className="gap-2">
            <Plus className="h-4 w-4" />
            Create Student
          </Button>
        </div>
      </div>

      <form
        onSubmit={async (e) => {
          e.preventDefault();
          if (!csvFile) return;
          setFormError(null);
          try {
            const fd = new FormData();
            fd.append("file", csvFile);
            const res = await api.post<{
              total: number;
              succeeded: number;
              failed: number;
              errors: { row: number; matric_number: string; error: string }[];
            }>("/api/students/bulk", fd);
            setBulkResult(res);
            setCsvFile(null);
            void queryClient.invalidateQueries({ queryKey: queryKeys.students.all });
          } catch (err) {
            setFormError(err instanceof ApiError ? err.message : "Bulk student upload failed.");
          }
        }}
        className="space-y-3 rounded-md border border-border bg-card p-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-semibold text-foreground">Bulk Register Students (CSV)</h2>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => {
              const csv =
                "full_name,email,matric_number,department,level\r\n" +
                "Jane Doe,jane.doe@university.edu,210401001,Computer Science,400\r\n";
              const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
              const url = URL.createObjectURL(blob);
              const a = document.createElement("a");
              a.href = url;
              a.download = "students_template.csv";
              document.body.appendChild(a);
              a.click();
              a.remove();
              URL.revokeObjectURL(url);
            }}
            className="h-8 gap-1.5 text-xs"
          >
            <Download className="h-3.5 w-3.5" />
            Template
          </Button>
        </div>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <label className="flex flex-1 cursor-pointer items-center justify-between gap-3 rounded-md border border-dashed border-slate-300 bg-slate-50 px-3 py-2 text-xs text-slate-600 transition-colors hover:border-navy hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900/50 dark:text-slate-300 dark:hover:border-slate-500">
            <span className="truncate font-medium">
              {csvFile ? csvFile.name : "Choose a .csv file (full_name, email, matric_number, department, level)"}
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
          <Button type="submit" size="sm" disabled={!csvFile} className="gap-1.5 sm:shrink-0">
            <Upload className="h-3.5 w-3.5" />
            Upload CSV
          </Button>
        </div>
        {bulkResult && (
          <div className="w-full space-y-1 text-xs text-slate-600 dark:text-slate-300">
            <p>
              Total: {bulkResult.total} | Created (with barcodes): {bulkResult.succeeded} | Failed: {bulkResult.failed}
            </p>
            {bulkResult.errors.length > 0 && (
              <ul className="list-disc space-y-0.5 pl-5 text-red-600 dark:text-red-400">
                {bulkResult.errors.map((err, i) => (
                  <li key={`${err.row}-${i}`}>
                    Row {err.row} ({err.matric_number}): {err.error}
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
      </form>

      {error && (
        <ErrorBanner
          message={error instanceof ApiError ? error.message : "Failed to load students."}
        />
      )}

      <form
        onSubmit={(e) => {
          e.preventDefault();
          setPage(1);
          setAppliedSearch(search.trim());
        }}
        className="flex max-w-md gap-2"
      >
        <Input
          placeholder="Search by name, matric no., or email..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <Button type="submit" variant="outline">
          Search
        </Button>
      </form>

      {isLoading ? (
        <Skeleton className="h-64 w-full" />
      ) : (
        <>
          <DataTable
            columns={columns}
            data={students}
            rowKey={(s) => s.student_id}
            emptyMessage="No students found."
          />
          <div className="flex items-center justify-between text-sm text-slate-500">
            <span>
              Page {page} of {totalPages} ({total} total)
            </span>
            <div className="flex gap-2">
              <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>
                Previous
              </Button>
              <Button
                variant="outline"
                size="sm"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => p + 1)}
              >
                Next
              </Button>
            </div>
          </div>
        </>
      )}

      {createOpen && (
        <div role="dialog" aria-modal="true" className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <form
            onSubmit={handleCreateSubmit}
            className="w-full max-w-lg space-y-4 rounded-md border border-border bg-card p-6"
          >
            <h2 className="text-lg font-semibold text-foreground">Create Student</h2>
            {formError && <ErrorBanner message={formError} onDismiss={() => setFormError(null)} />}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <Input
                placeholder="Full name"
                required
                value={form.full_name}
                onChange={(e) => setForm({ ...form, full_name: e.target.value })}
              />
              <Input
                type="email"
                placeholder="Email address"
                required
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
              />
              <Input
                placeholder="Matric number (e.g. CSC/2022/001)"
                required
                value={form.matric_number}
                onChange={(e) => setForm({ ...form, matric_number: e.target.value })}
              />
              <Input
                placeholder="Department"
                required
                value={form.department}
                onChange={(e) => setForm({ ...form, department: e.target.value })}
              />
              <Input
                placeholder="Level (e.g. 300)"
                required
                value={form.level}
                onChange={(e) => setForm({ ...form, level: e.target.value })}
              />
            </div>
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setCreateOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={createMutation.isPending}>
                {createMutation.isPending ? "Saving..." : "Save Student"}
              </Button>
            </div>
          </form>
        </div>
      )}

      {editing && (
        <div role="dialog" aria-modal="true" className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <form
            onSubmit={handleEditSubmit}
            className="w-full max-w-md space-y-4 rounded-md border border-border bg-card p-6"
          >
            <h2 className="text-lg font-semibold text-foreground">Edit Student</h2>
            <div className="space-y-3">
              <Input
                placeholder="Full name"
                required
                value={editForm.full_name ?? ""}
                onChange={(e) => setEditForm({ ...editForm, full_name: e.target.value })}
              />
              <Input
                placeholder="Department"
                required
                value={editForm.department ?? ""}
                onChange={(e) => setEditForm({ ...editForm, department: e.target.value })}
              />
              <Input
                placeholder="Level"
                required
                value={editForm.level ?? ""}
                onChange={(e) => setEditForm({ ...editForm, level: e.target.value })}
              />
            </div>
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setEditing(null)}>
                Cancel
              </Button>
              <Button type="submit">Update Student</Button>
            </div>
          </form>
        </div>
      )}

      <CopyablePasswordDialog
        open={created !== null}
        accountName={created?.full_name ?? ""}
        email={created?.email ?? ""}
        tempPassword={created?.temp_password ?? ""}
        onClose={() => setCreated(null)}
      />
    </div>
  );
}
