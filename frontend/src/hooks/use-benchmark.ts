"use client";

import { useCallback, useState } from "react";

export type BenchmarkDeviceType = "usb" | "webcam" | "mobile_camera";
export type BenchmarkLighting = "low_indoor" | "normal_classroom" | "bright_daylight";
export type BenchmarkDistance = "10" | "20" | "30";
export type BenchmarkAngle = "0" | "15" | "30" | "45";
export type BenchmarkMedium = "printed_matte" | "smartphone_screen";
export type BenchmarkQuality = "clear" | "faded" | "smudged_creased";

export interface BenchmarkConditions {
  device_type: BenchmarkDeviceType;
  lighting: BenchmarkLighting;
  distance_cm: BenchmarkDistance;
  angle_deg: BenchmarkAngle;
  medium: BenchmarkMedium;
  quality: BenchmarkQuality;
}

export interface BenchmarkTrialRow {
  trial_id: number;
  device_type: BenchmarkDeviceType;
  lighting: BenchmarkLighting;
  distance_cm: BenchmarkDistance;
  angle_deg: BenchmarkAngle;
  medium: BenchmarkMedium;
  quality: BenchmarkQuality;
  decode_success: boolean;
  t_scan_start: string;
  t_decode_done: string;
  t_req_sent: string;
  t_resp_recv: string;
  decode_time_ms: number | "";
  apt_ms: number | "";
  tct_ms: number | "";
  http_status: number | "";
}

const CSV_HEADERS = [
  "trial_id",
  "device_type",
  "lighting",
  "distance_cm",
  "angle_deg",
  "medium",
  "quality",
  "decode_success",
  "t_scan_start",
  "t_decode_done",
  "t_req_sent",
  "t_resp_recv",
  "decode_time_ms",
  "apt_ms",
  "tct_ms",
  "http_status",
] as const;

const DEFAULT_CONDITIONS: BenchmarkConditions = {
  device_type: "usb",
  lighting: "normal_classroom",
  distance_cm: "20",
  angle_deg: "0",
  medium: "printed_matte",
  quality: "clear",
};

function escapeCsvCell(value: string | number | boolean): string {
  const str = String(value);
  if (str.includes(",") || str.includes('"') || str.includes("\n") || str.includes("\r")) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function useBenchmark() {
  const [enabled, setEnabled] = useState(false);
  const [conditions, setConditions] = useState<BenchmarkConditions>(DEFAULT_CONDITIONS);
  const [trials, setTrials] = useState<BenchmarkTrialRow[]>([]);

  const recordTrial = useCallback(
    (input: {
      decode_success: boolean;
      t_scan_start: string;
      t_decode_done?: string;
      t_req_sent?: string;
      t_resp_recv?: string;
      http_status?: number;
    }) => {
      const decodeMs =
        input.decode_success && input.t_decode_done
          ? Math.max(0, new Date(input.t_decode_done).getTime() - new Date(input.t_scan_start).getTime())
          : "";
      const aptMs =
        input.decode_success && input.t_req_sent && input.t_resp_recv
          ? Math.max(0, new Date(input.t_resp_recv).getTime() - new Date(input.t_req_sent).getTime())
          : "";
      const tctMs =
        input.decode_success && input.t_resp_recv
          ? Math.max(0, new Date(input.t_resp_recv).getTime() - new Date(input.t_scan_start).getTime())
          : "";

      setTrials((prev) => [
        ...prev,
        {
          trial_id: prev.length + 1,
          ...conditions,
          decode_success: input.decode_success,
          t_scan_start: input.t_scan_start,
          t_decode_done: input.decode_success ? (input.t_decode_done ?? "") : "",
          t_req_sent: input.decode_success ? (input.t_req_sent ?? "") : "",
          t_resp_recv: input.decode_success ? (input.t_resp_recv ?? "") : "",
          decode_time_ms: decodeMs,
          apt_ms: aptMs,
          tct_ms: tctMs,
          http_status: input.http_status ?? "",
        },
      ]);
    },
    [conditions],
  );

  const logFailedDecode = useCallback(() => {
    recordTrial({
      decode_success: false,
      t_scan_start: new Date().toISOString(),
    });
  }, [recordTrial]);

  const resetTrials = useCallback(() => {
    setTrials([]);
  }, []);

  const exportCsv = useCallback(() => {
    const lines = [CSV_HEADERS.join(",")];
    for (const row of trials) {
      lines.push(CSV_HEADERS.map((h) => escapeCsvCell(row[h])).join(","));
    }
    const csv = lines.join("\r\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `scanmark_benchmark_${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }, [trials]);

  return {
    enabled,
    setEnabled,
    conditions,
    setConditions,
    trials,
    recordTrial,
    logFailedDecode,
    resetTrials,
    exportCsv,
  };
}
