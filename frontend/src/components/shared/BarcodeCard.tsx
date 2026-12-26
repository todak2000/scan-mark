"use client";

import { useEffect, useState } from "react";
import { Download, Printer } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/shared/Skeleton";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { API_BASE_URL } from "@/lib/constants";
import { getFirebaseAuth } from "@/lib/firebase";
import { formatTimestamp } from "@/lib/utils";
import type { BarcodeMeta } from "@/types/barcode";

export interface BarcodeCardProps {
  studentName: string;
  matricNumber: string;
  studentId: string;
  barcode: BarcodeMeta;
  imageUrl?: string;
}

export function BarcodeCard({
  studentName,
  matricNumber,
  studentId,
  barcode,
  imageUrl,
}: BarcodeCardProps) {
  const remoteUrl = imageUrl ?? `${API_BASE_URL}/api/students/${studentId}/barcode?format=png`;
  const [blobUrl, setBlobUrl] = useState<string | null>(imageUrl ?? null);
  const [imgError, setImgError] = useState(false);

  useEffect(() => {
    if (!barcode.is_active) {
      setBlobUrl(null);
      return;
    }
    if (imageUrl) {
      setBlobUrl(imageUrl);
      return;
    }

    let cancelled = false;
    let objectUrl: string | null = null;
    setImgError(false);

    async function loadBarcodeImage() {
      try {
        const token = await getFirebaseAuth().currentUser?.getIdToken();
        const res = await fetch(remoteUrl, {
          headers: token ? { Authorization: `Bearer ${token}` } : {},
        });
        if (!res.ok) {
          throw new Error(`Failed to load barcode image (${res.status})`);
        }
        const blob = await res.blob();
        objectUrl = URL.createObjectURL(blob);
        if (!cancelled) {
          setBlobUrl(objectUrl);
        }
      } catch {
        if (!cancelled) {
          setImgError(true);
        }
      }
    }

    void loadBarcodeImage();

    return () => {
      cancelled = true;
      if (objectUrl) {
        URL.revokeObjectURL(objectUrl);
      }
    };
  }, [barcode.barcode_id, barcode.is_active, imageUrl, remoteUrl]);

  function handlePrint(): void {
    window.print();
  }

  return (
    <div className="rounded-lg border border-border bg-card p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-navy dark:text-foreground">{studentName}</h2>
          <p className="font-mono text-sm text-slate-500">{matricNumber}</p>
        </div>
        <StatusBadge
          variant={barcode.is_active ? "active" : "cancelled"}
          label={barcode.is_active ? "Active" : "Revoked"}
        />
      </div>

      <div className="mt-6 flex flex-col items-center justify-center rounded-md border border-border bg-white p-6">
        {!barcode.is_active ? (
          <p className="text-sm text-destructive">This barcode has been revoked.</p>
        ) : imgError ? (
          <p className="text-sm text-destructive">Unable to load barcode image.</p>
        ) : blobUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={blobUrl}
            alt={`Code 128 barcode ${barcode.barcode_id}`}
            className="max-h-36 w-auto"
          />
        ) : (
          <Skeleton className="h-28 w-64" />
        )}
        <p className="mt-3 font-mono text-sm font-medium text-navy">{barcode.barcode_id}</p>
        <p className="mt-1 font-mono text-xs text-slate-500">
          Issued: {formatTimestamp(barcode.issued_at)}
        </p>
      </div>

      {barcode.is_active && (
        <div className="mt-4 flex flex-wrap gap-2 print:hidden">
          <Button asChild variant="outline" size="sm" disabled={!blobUrl}>
            <a
              href={blobUrl ?? "#"}
              download={`${barcode.barcode_id}.png`}
              className="gap-1.5"
              onClick={(e) => {
                if (!blobUrl) e.preventDefault();
              }}
            >
              <Download className="h-3.5 w-3.5" />
              Download PNG
            </a>
          </Button>
          <Button variant="outline" size="sm" onClick={handlePrint} className="gap-1.5">
            <Printer className="h-3.5 w-3.5" />
            Print
          </Button>
        </div>
      )}
    </div>
  );
}
