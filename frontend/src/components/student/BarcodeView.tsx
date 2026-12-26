"use client";

import { useQuery } from "@tanstack/react-query";

import { BarcodeCard } from "@/components/shared/BarcodeCard";
import { Skeleton } from "@/components/shared/Skeleton";
import { queryKeys } from "@/hooks/use-api";
import { api } from "@/lib/api";
import type { BarcodeMeta } from "@/types/barcode";

interface BarcodeViewProps {
  studentId: string;
  studentName: string;
  matricNumber: string;
  activeBarcodeId: string | null;
}

export function BarcodeView({
  studentId,
  studentName,
  matricNumber,
  activeBarcodeId,
}: BarcodeViewProps) {
  const barcodeQuery = useQuery({
    queryKey: queryKeys.barcodes.detail(studentId),
    queryFn: () => api.get<BarcodeMeta>(`/api/students/${studentId}/barcode`),
    enabled: Boolean(activeBarcodeId),
    retry: false,
  });

  if (!activeBarcodeId) {
    return (
      <div className="rounded-lg border border-border bg-card p-6 text-sm text-slate-500">
        No active barcode has been issued for your account yet. Contact your
        administrator to receive one.
      </div>
    );
  }

  if (barcodeQuery.isLoading) {
    return <Skeleton className="h-64 w-full" />;
  }

  if (!barcodeQuery.data) {
    return (
      <div className="rounded-lg border border-border bg-card p-6 text-sm text-slate-500">
        Unable to load barcode data.
      </div>
    );
  }

  return (
    <BarcodeCard
      studentName={studentName}
      matricNumber={matricNumber}
      studentId={studentId}
      barcode={barcodeQuery.data}
    />
  );
}
