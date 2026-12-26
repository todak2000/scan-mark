"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft } from "lucide-react";

import { BarcodeActions } from "@/components/admin/BarcodeActions";
import { BarcodeCard } from "@/components/shared/BarcodeCard";
import { ErrorBanner } from "@/components/shared/ErrorBanner";
import { Skeleton } from "@/components/shared/Skeleton";
import { queryKeys } from "@/hooks/use-api";
import { ApiError, api } from "@/lib/api";
import type { BarcodeMeta } from "@/types/barcode";
import type { Student } from "@/types/student";

export default function AdminStudentBarcodePage() {
  const params = useParams<{ id: string }>();
  const studentId = params.id;

  const studentQuery = useQuery({
    queryKey: queryKeys.students.detail(studentId),
    queryFn: () => api.get<Student>(`/api/students/${studentId}`),
  });

  const barcodeQuery = useQuery({
    queryKey: queryKeys.barcodes.detail(studentId),
    queryFn: () => api.get<BarcodeMeta>(`/api/students/${studentId}/barcode`),
    enabled: Boolean(studentQuery.data?.active_barcode_id),
    retry: false,
  });

  if (studentQuery.isLoading) {
    return <Skeleton className="h-64 w-full max-w-xl" />;
  }

  if (studentQuery.error || !studentQuery.data) {
    return (
      <ErrorBanner
        message={
          studentQuery.error instanceof ApiError
            ? studentQuery.error.message
            : "Student not found."
        }
      />
    );
  }

  const student = studentQuery.data;

  return (
    <div className="max-w-xl space-y-6">
      <div className="flex items-center justify-between gap-4">
        <div>
          <Link
            href="/admin/students"
            className="inline-flex items-center gap-1.5 text-sm text-slate-500 hover:text-navy dark:hover:text-foreground"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to Students
          </Link>
          <h1 className="mt-2 text-2xl font-semibold tracking-[-0.96px] text-navy dark:text-foreground">
            Barcode Management
          </h1>
        </div>
      </div>

      <BarcodeActions
        studentId={student.student_id}
        hasActiveBarcode={Boolean(student.active_barcode_id)}
      />

      {barcodeQuery.isLoading ? (
        <Skeleton className="h-64 w-full" />
      ) : barcodeQuery.data ? (
        <BarcodeCard
          studentName={student.full_name}
          matricNumber={student.matric_number}
          studentId={student.student_id}
          barcode={barcodeQuery.data}
        />
      ) : (
        <div className="rounded-md border border-border bg-card p-6 text-sm text-slate-500">
          No active barcode issued for this student yet. Click &quot;Issue Barcode&quot; above to generate one.
        </div>
      )}
    </div>
  );
}
