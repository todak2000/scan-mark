"use client";

import { useQuery } from "@tanstack/react-query";

import { DataTable, type ColumnDef } from "@/components/shared/DataTable";
import { Skeleton } from "@/components/shared/Skeleton";
import { queryKeys } from "@/hooks/use-api";
import { useCurrentUser } from "@/hooks/use-current-user";
import { api } from "@/lib/api";
import { formatTimestamp } from "@/lib/utils";
import type { PaginatedResponse } from "@/types/api";
import type { Lecturer } from "@/types/lecturer";
import type { Student } from "@/types/student";

export default function AdminDashboardPage() {
  const { data: currentUser } = useCurrentUser();
  const displayName = currentUser?.full_name?.trim();

  const studentsQuery = useQuery({
    queryKey: queryKeys.students.list({ page: 1, page_size: 5 }),
    queryFn: () => api.get<PaginatedResponse<Student>>("/api/students?page=1&page_size=5"),
  });

  const lecturersQuery = useQuery({
    queryKey: queryKeys.lecturers.list({ page: 1, page_size: 1 }),
    queryFn: () => api.get<PaginatedResponse<Lecturer>>("/api/lecturers?page=1&page_size=1"),
  });

  const kpis = [
    {
      label: "Total Students",
      value: studentsQuery.isLoading ? null : String(studentsQuery.data?.total ?? 0),
    },
    {
      label: "Total Lecturers",
      value: lecturersQuery.isLoading ? null : String(lecturersQuery.data?.total ?? 0),
    },
    { label: "Active Courses", value: "0" },
    { label: "Average AP", value: "N/A" },
  ];

  const recentColumns: ColumnDef<Student>[] = [
    { key: "full_name", header: "Name", cell: (s) => <span className="font-medium">{s.full_name}</span> },
    {
      key: "matric_number",
      header: "Matric No.",
      cell: (s) => <span className="font-mono text-xs">{s.matric_number}</span>,
    },
    { key: "action", header: "Action", cell: () => "Student Provisioned" },
    {
      key: "created_at",
      header: "Time",
      cell: (s) => <span className="font-mono text-xs">{formatTimestamp(s.created_at)}</span>,
    },
  ];

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400">
          Admin Dashboard
        </p>
        <h1 className="text-2xl font-semibold tracking-[-0.96px] text-navy dark:text-foreground">
          {displayName ? `Welcome, ${displayName}` : "Welcome"}
        </h1>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
          System overview for ScanMark attendance monitoring.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {kpis.map((kpi) => (
          <div key={kpi.label} className="rounded-md border border-border bg-card p-4">
            {kpi.value === null ? (
              <Skeleton className="h-10 w-20" />
            ) : (
              <p className="font-mono text-[32px] font-bold leading-tight tracking-[-1.28px] text-navy dark:text-foreground">
                {kpi.value}
              </p>
            )}
            <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">{kpi.label}</p>
          </div>
        ))}
      </div>

      <div className="space-y-2">
        <h2 className="text-sm font-semibold text-foreground">Recent Students</h2>
        {studentsQuery.isLoading ? (
          <Skeleton className="h-40 w-full" />
        ) : (
          <DataTable
            columns={recentColumns}
            data={studentsQuery.data?.items ?? []}
            rowKey={(s) => s.student_id}
            emptyMessage="No students provisioned yet."
          />
        )}
      </div>
    </div>
  );
}
