"use client";

import { useState } from "react";
import { ChevronDown, ChevronUp, Download, RotateCcw, Timer } from "lucide-react";

import { ConfirmDialog } from "@/components/shared/ConfirmDialog";
import { Button } from "@/components/ui/button";
import type {
  BenchmarkAngle,
  BenchmarkConditions,
  BenchmarkDeviceType,
  BenchmarkDistance,
  BenchmarkLighting,
  BenchmarkMedium,
  BenchmarkQuality,
} from "@/hooks/use-benchmark";

interface BenchmarkPanelProps {
  enabled: boolean;
  onToggleEnabled: (enabled: boolean) => void;
  conditions: BenchmarkConditions;
  onChangeConditions: (next: BenchmarkConditions) => void;
  trialCount: number;
  onLogFailedDecode: () => void;
  onExportCsv: () => void;
  onResetTrials: () => void;
}

export function BenchmarkPanel({
  enabled,
  onToggleEnabled,
  conditions,
  onChangeConditions,
  trialCount,
  onLogFailedDecode,
  onExportCsv,
  onResetTrials,
}: BenchmarkPanelProps) {
  const [open, setOpen] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);

  return (
    <div className="rounded-lg border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        className="flex w-full items-center justify-between px-4 py-3 text-left"
      >
        <div className="flex items-center gap-2 text-sm font-medium text-navy dark:text-foreground">
          <Timer className="h-4 w-4 text-slate-500" />
          Benchmark Mode
          {enabled && (
            <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-xs font-medium text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
              Active • {trialCount} trials
            </span>
          )}
        </div>
        {open ? (
          <ChevronUp className="h-4 w-4 text-slate-500" />
        ) : (
          <ChevronDown className="h-4 w-4 text-slate-500" />
        )}
      </button>

      {open && (
        <div className="space-y-4 border-t border-slate-200 p-4 dark:border-slate-800">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <label className="flex cursor-pointer items-center gap-2 text-sm font-medium text-navy dark:text-foreground">
              <input
                type="checkbox"
                checked={enabled}
                onChange={(e) => onToggleEnabled(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300"
              />
              Enable telemetry capture
            </label>
            <span className="font-mono text-xs text-slate-500">
              Trials logged: {trialCount}
            </span>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <select
              aria-label="Device type"
              value={conditions.device_type}
              onChange={(e) =>
                onChangeConditions({
                  ...conditions,
                  device_type: e.target.value as BenchmarkDeviceType,
                })
              }
              className="h-9 rounded-md border border-slate-200 bg-white px-2.5 text-xs dark:border-slate-700 dark:bg-slate-900"
            >
              <option value="usb">USB 1D Scanner</option>
              <option value="webcam">Webcam</option>
              <option value="mobile_camera">Mobile Camera</option>
            </select>

            <select
              aria-label="Lighting"
              value={conditions.lighting}
              onChange={(e) =>
                onChangeConditions({
                  ...conditions,
                  lighting: e.target.value as BenchmarkLighting,
                })
              }
              className="h-9 rounded-md border border-slate-200 bg-white px-2.5 text-xs dark:border-slate-700 dark:bg-slate-900"
            >
              <option value="low_indoor">Low Indoor</option>
              <option value="normal_classroom">Normal Classroom</option>
              <option value="bright_daylight">Bright Daylight</option>
            </select>

            <select
              aria-label="Distance"
              value={conditions.distance_cm}
              onChange={(e) =>
                onChangeConditions({
                  ...conditions,
                  distance_cm: e.target.value as BenchmarkDistance,
                })
              }
              className="h-9 rounded-md border border-slate-200 bg-white px-2.5 text-xs dark:border-slate-700 dark:bg-slate-900"
            >
              <option value="10">10 cm</option>
              <option value="20">20 cm</option>
              <option value="30">30 cm</option>
            </select>

            <select
              aria-label="Angle"
              value={conditions.angle_deg}
              onChange={(e) =>
                onChangeConditions({
                  ...conditions,
                  angle_deg: e.target.value as BenchmarkAngle,
                })
              }
              className="h-9 rounded-md border border-slate-200 bg-white px-2.5 text-xs dark:border-slate-700 dark:bg-slate-900"
            >
              <option value="0">0 deg</option>
              <option value="15">15 deg</option>
              <option value="30">30 deg</option>
              <option value="45">45 deg</option>
            </select>

            <select
              aria-label="Medium"
              value={conditions.medium}
              onChange={(e) =>
                onChangeConditions({
                  ...conditions,
                  medium: e.target.value as BenchmarkMedium,
                })
              }
              className="h-9 rounded-md border border-slate-200 bg-white px-2.5 text-xs dark:border-slate-700 dark:bg-slate-900"
            >
              <option value="printed_matte">Printed Matte Card</option>
              <option value="smartphone_screen">Smartphone Screen (70%)</option>
            </select>

            <select
              aria-label="Print quality"
              value={conditions.quality}
              onChange={(e) =>
                onChangeConditions({
                  ...conditions,
                  quality: e.target.value as BenchmarkQuality,
                })
              }
              className="h-9 rounded-md border border-slate-200 bg-white px-2.5 text-xs dark:border-slate-700 dark:bg-slate-900"
            >
              <option value="clear">Clear</option>
              <option value="faded">Faded (50%)</option>
              <option value="smudged_creased">Smudged / Creased</option>
            </select>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={!enabled}
              onClick={onLogFailedDecode}
            >
              Log Failed Decode
            </Button>
            <Button
              type="button"
              size="sm"
              className="bg-navy text-white hover:bg-navy-800"
              disabled={trialCount === 0}
              onClick={onExportCsv}
            >
              <Download className="mr-1.5 h-3.5 w-3.5" />
              Download CSV
            </Button>
            <Button
              type="button"
              variant="destructive"
              size="sm"
              disabled={trialCount === 0}
              onClick={() => setConfirmReset(true)}
            >
              <RotateCcw className="mr-1.5 h-3.5 w-3.5" />
              Reset Trials
            </Button>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={confirmReset}
        title="Reset benchmark trials?"
        description="This will clear all accumulated trial rows from memory. Export CSV first if you want to keep them."
        confirmLabel="Reset"
        destructive
        onConfirm={() => {
          onResetTrials();
          setConfirmReset(false);
        }}
        onCancel={() => setConfirmReset(false)}
      />
    </div>
  );
}
