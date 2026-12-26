"use client";

import { useQuery } from "@tanstack/react-query";

import { BarcodeCard } from "@/components/shared/BarcodeCard";
import { ErrorBanner } from "@/components/shared/ErrorBanner";
import { Skeleton } from "@/components/shared/Skeleton";
import { queryKeys } from "@/hooks/use-api";
import { useCurrentUser } from "@/hooks/use-current-user";
import { api } from "@/lib/api";
import type { BarcodeMeta } from "@/types/barcode";

export default function StudentBarcodePage() {
  const { data: user, isLoading: userLoading } = useCurrentUser();
  const studentId = user?.uid ?? "";

  const barcodeQuery = useQuery({
    queryKey: queryKeys.barcodes.detail(studentId),
    queryFn: () => api.get<BarcodeMeta>(`/api/students/${studentId}/barcode`),
    enabled: Boolean(studentId),
    retry: false,
  });

  if (userLoading || barcodeQuery.isLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-64 w-full max-w-md" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-[-0.96px] text-navy dark:text-foreground">
          My Barcode
        </h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Present this Code 128 barcode during attendance sessions to check in.
        </p>
      </div>

      {barcodeQuery.isError || !barcodeQuery.data ? (
        <ErrorBanner message="No active barcode found for your account. Contact an administrator." />
      ) : (
        <div className="max-w-md">
          <BarcodeCard
            studentName={user?.full_name ?? "Student"}
            matricNumber={barcodeQuery.data.barcode_id}
            studentId={studentId}
            barcode={barcodeQuery.data}
          />
        </div>
      )}
    </div>
  );
}
