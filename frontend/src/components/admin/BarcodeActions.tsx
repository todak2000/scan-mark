"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { RefreshCw, ShieldOff } from "lucide-react";

import { Button } from "@/components/ui/button";
import { queryKeys } from "@/hooks/use-api";
import { api } from "@/lib/api";
import type { BarcodeResponse } from "@/types/barcode";

export interface BarcodeActionsProps {
  studentId: string;
  hasActiveBarcode: boolean;
}

export function BarcodeActions({ studentId, hasActiveBarcode }: BarcodeActionsProps) {
  const queryClient = useQueryClient();

  const invalidate = () => {
    void queryClient.invalidateQueries({ queryKey: queryKeys.barcodes.detail(studentId) });
    void queryClient.invalidateQueries({ queryKey: queryKeys.students.all });
  };

  const issueMutation = useMutation({
    mutationFn: () => api.post<BarcodeResponse>(`/api/students/${studentId}/barcode`),
    onSuccess: invalidate,
  });

  const revokeMutation = useMutation({
    mutationFn: () => api.delete<BarcodeResponse>(`/api/students/${studentId}/barcode`),
    onSuccess: invalidate,
  });

  return (
    <div className="flex flex-wrap gap-2">
      <Button
        size="sm"
        onClick={() => issueMutation.mutate()}
        disabled={issueMutation.isPending}
        className="gap-1.5"
      >
        <RefreshCw className="h-3.5 w-3.5" />
        {hasActiveBarcode ? "Reissue Barcode" : "Issue Barcode"}
      </Button>
      {hasActiveBarcode && (
        <Button
          variant="destructive"
          size="sm"
          onClick={() => revokeMutation.mutate()}
          disabled={revokeMutation.isPending}
          className="gap-1.5"
        >
          <ShieldOff className="h-3.5 w-3.5" />
          Revoke
        </Button>
      )}
    </div>
  );
}
