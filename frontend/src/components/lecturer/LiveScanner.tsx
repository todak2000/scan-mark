"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import {
  AlertTriangle,
  Camera,
  CheckCircle2,
  ScanBarcode,
  WifiOff,
  X,
  XCircle,
} from "lucide-react";

import { BenchmarkPanel } from "@/components/lecturer/BenchmarkPanel";
import { ErrorBanner } from "@/components/shared/ErrorBanner";
import { Skeleton } from "@/components/shared/Skeleton";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { queryKeys } from "@/hooks/use-api";
import { useBarcodeScanner } from "@/hooks/use-barcode-scanner";
import { useBenchmark } from "@/hooks/use-benchmark";
import { useCameraScanner } from "@/hooks/use-camera-scanner";
import { api, ApiError } from "@/lib/api";
import { formatTimestamp } from "@/lib/utils";
import type { PaginatedResponse } from "@/types/api";
import type { ScanBannerState, ScanResponse } from "@/types/attendance";
import type { Course } from "@/types/course";
import type { Enrolment } from "@/types/enrolment";
import type { AttendanceSession } from "@/types/session";

type ScanMode = "usb" | "camera";

function triggerHaptic(pattern: number | number[]) {
  if (typeof navigator !== "undefined" && typeof navigator.vibrate === "function") {
    navigator.vibrate(pattern);
  }
}

export function LiveScanner() {
  const [selectedCourseId, setSelectedCourseId] = useState("");
  const [selectedSessionId, setSelectedSessionId] = useState("");
  const [mode, setMode] = useState<ScanMode>("usb");
  const [manualInput, setManualInput] = useState("");
  const [banner, setBanner] = useState<ScanBannerState | null>(null);
  const [records, setRecords] = useState<ScanResponse[]>([]);
  const dismissTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const benchmark = useBenchmark();
  const timingRef = useRef<{ t_scan_start: string; t_decode_done: string; t_req_sent: string } | null>(null);

  const coursesQuery = useQuery({
    queryKey: queryKeys.courses.list({}),
    queryFn: () => api.get<PaginatedResponse<Course>>("/api/courses?page=1&page_size=100"),
  });

  const activeCourseId =
    selectedCourseId || coursesQuery.data?.items?.[0]?.course_id || "";

  const sessionsQuery = useQuery({
    queryKey: queryKeys.sessions.list({
      course_id: activeCourseId,
      status: "active",
    }),
    queryFn: () =>
      api.get<PaginatedResponse<AttendanceSession>>(
        `/api/sessions?course_id=${encodeURIComponent(activeCourseId)}&status=active&page=1&page_size=100`,
      ),
    enabled: Boolean(activeCourseId),
  });

  const activeSessionId =
    selectedSessionId || sessionsQuery.data?.items?.[0]?.session_id || "";

  const enrolmentsQuery = useQuery({
    queryKey: queryKeys.enrolments.list({ course_id: activeCourseId }),
    queryFn: () =>
      api.get<PaginatedResponse<Enrolment>>(
        `/api/enrolments?course_id=${encodeURIComponent(activeCourseId)}&page=1&page_size=100`,
      ),
    enabled: Boolean(activeCourseId),
  });

  const totalEnrolled = enrolmentsQuery.data?.items?.length ?? 0;

  const existingAttendanceQuery = useQuery({
    queryKey: [
      ...queryKeys.attendance.byCourse(activeCourseId),
      { session_id: activeSessionId },
    ],
    queryFn: () =>
      api.get<PaginatedResponse<{ record_id: string; session_id: string; recorded_at: string | null; status: string }>>(
        `/api/attendance/course/${encodeURIComponent(activeCourseId)}?session_id=${encodeURIComponent(activeSessionId)}&page=1&page_size=100`,
      ),
    enabled: Boolean(activeCourseId && activeSessionId),
  });

  // Hydrate persisted count when switching sessions or refreshing
  const persistedIds = new Set(
    (existingAttendanceQuery.data?.items ?? []).map((r) => r.record_id),
  );
  const newLocalCount = records.filter((r) => !persistedIds.has(r.record_id)).length;
  const checkedInCount = persistedIds.size + newLocalCount;

  const showBanner = useCallback(
    (next: ScanBannerState, autoDismissMs?: number) => {
      if (dismissTimerRef.current) {
        clearTimeout(dismissTimerRef.current);
        dismissTimerRef.current = null;
      }
      setBanner(next);
      if (autoDismissMs) {
        dismissTimerRef.current = setTimeout(() => {
          setBanner(null);
        }, autoDismissMs);
      }
    },
    [],
  );

  useEffect(() => {
    return () => {
      if (dismissTimerRef.current) {
        clearTimeout(dismissTimerRef.current);
      }
    };
  }, []);

  const scanMutation = useMutation({
    mutationFn: (barcodeId: string) => {
      if (benchmark.enabled && timingRef.current) {
        timingRef.current.t_req_sent = new Date().toISOString();
      }
      return api.post<ScanResponse>("/api/attendance/scan", {
        barcode_id: barcodeId,
        session_id: activeSessionId,
      });
    },
    onSuccess: (data) => {
      if (benchmark.enabled && timingRef.current) {
        benchmark.recordTrial({
          decode_success: true,
          t_scan_start: timingRef.current.t_scan_start,
          t_decode_done: timingRef.current.t_decode_done,
          t_req_sent: timingRef.current.t_req_sent,
          t_resp_recv: new Date().toISOString(),
          http_status: 201,
        });
        timingRef.current = null;
      }
      setRecords((prev) => [data, ...prev]);
      triggerHaptic(50);
      showBanner(
        {
          variant: "success",
          title: "Attendance Recorded",
          message: `${data.full_name} (${data.matric_number})`,
          detail: `${data.course_code} • ${formatTimestamp(data.recorded_at)}`,
        },
        5000,
      );
    },
    onError: (err) => {
      if (benchmark.enabled && timingRef.current) {
        benchmark.recordTrial({
          decode_success: true,
          t_scan_start: timingRef.current.t_scan_start,
          t_decode_done: timingRef.current.t_decode_done,
          t_req_sent: timingRef.current.t_req_sent,
          t_resp_recv: new Date().toISOString(),
          http_status: err instanceof ApiError ? err.status : 0,
        });
        timingRef.current = null;
      }
      triggerHaptic([100, 50, 100]);
      if (err instanceof ApiError) {
        if (err.status === 0) {
          showBanner({
            variant: "offline",
            title: "Connection Lost",
            message: "Connection lost. Retry scan.",
          });
          return;
        }
        if (err.status === 409 && err.errorCode === "DUPLICATE_ATTENDANCE") {
          showBanner(
            {
              variant: "duplicate",
              title: "Duplicate Scan",
              message: err.message,
            },
            5000,
          );
          return;
        }
        if (err.status === 409 && err.errorCode === "REVOKED_BARCODE") {
          showBanner({
            variant: "error",
            title: "Revoked Barcode",
            message: "This barcode has been revoked. Issue a new barcode to continue.",
          });
          return;
        }
        if (err.status === 409 && err.errorCode === "SESSION_NOT_ACTIVE") {
          showBanner({
            variant: "error",
            title: "Session Not Active",
            message: "The attendance session is not currently active or is outside the time window.",
          });
          return;
        }
        if (err.status === 403) {
          const title =
            err.errorCode === "STUDENT_NOT_ACTIVE"
              ? "Student Deactivated"
              : err.errorCode === "NOT_ENROLLED"
                ? "Not Enrolled"
                : "Access Denied";
          showBanner({
            variant: "error",
            title,
            message: err.message,
          });
          return;
        }
        if (err.status === 404) {
          showBanner({
            variant: "error",
            title: "Not Found",
            message: err.message || "The scanned barcode or session was not found.",
          });
          return;
        }
        showBanner({
          variant: "error",
          title: err.errorCode || "Scan Rejected",
          message: err.message,
        });
        return;
      }
      showBanner({
        variant: "offline",
        title: "Connection Lost",
        message: "Connection lost. Retry scan.",
      });
    },
  });

  const handleScan = useCallback(
    (barcode: string, timing?: { t_scan_start: string; t_decode_done: string }) => {
      const cleaned = barcode.trim();
      if (!cleaned) return;
      if (!activeSessionId) {
        showBanner({
          variant: "error",
          title: "No Active Session",
          message: "Select an active attendance session before scanning.",
        });
        return;
      }
      if (scanMutation.isPending) return;
      if (benchmark.enabled) {
        const nowIso = new Date().toISOString();
        timingRef.current = {
          t_scan_start: timing?.t_scan_start ?? nowIso,
          t_decode_done: timing?.t_decode_done ?? nowIso,
          t_req_sent: nowIso,
        };
      }
      scanMutation.mutate(cleaned);
    },
    [activeSessionId, benchmark.enabled, scanMutation, showBanner],
  );

  useBarcodeScanner({
    enabled: mode === "usb",
    debounceMs: 300,
    onScan: handleScan,
  });

  const camera = useCameraScanner({
    onScan: handleScan,
  });

  useEffect(() => {
    if (mode !== "camera" && camera.isScanning) {
      camera.stopCamera();
    }
  }, [mode, camera]);

  const courses = coursesQuery.data?.items ?? [];
  const activeSessions = sessionsQuery.data?.items ?? [];

  const bannerStyles: Record<ScanBannerState["variant"], string> = {
    success: "border-l-4 border-success bg-success-light text-emerald-800",
    duplicate: "border-l-4 border-warning bg-warning-light text-amber-800",
    error: "border-l-4 border-destructive bg-destructive-light text-red-800",
    offline: "border-l-4 border-destructive bg-destructive-light text-red-800",
  };

  /* ------------------------------------------------------------------ */
  /*  Shared selector fragments (reused in desktop and mobile layouts)   */
  /* ------------------------------------------------------------------ */

  const courseSelector = (compact?: boolean) => (
    <div className={compact ? "flex-1 min-w-0" : "space-y-1"}>
      {!compact && (
        <label htmlFor="scan-course" className="text-sm font-medium text-navy dark:text-foreground">
          Course
        </label>
      )}
      {coursesQuery.isLoading ? (
        <Skeleton className={compact ? "h-8 w-full" : "h-10 w-full"} />
      ) : (
        <select
          id="scan-course"
          value={activeCourseId}
          onChange={(e) => {
            setSelectedCourseId(e.target.value);
            setSelectedSessionId("");
            setRecords([]);
          }}
          className={`w-full rounded-md border border-slate-200 bg-white px-3 text-sm text-navy dark:border-slate-700 dark:bg-slate-900 dark:text-foreground ${compact ? "h-8 text-xs" : "h-11 sm:h-9"}`}
        >
          {courses.map((c) => (
            <option key={c.course_id} value={c.course_id}>
              {c.course_code} {compact ? "" : `\u2014 ${c.course_title}`}
            </option>
          ))}
        </select>
      )}
    </div>
  );

  const sessionSelector = (compact?: boolean) => (
    <div className={compact ? "flex-1 min-w-0" : "space-y-1"}>
      {!compact && (
        <label htmlFor="scan-session" className="text-sm font-medium text-navy dark:text-foreground">
          Active Session
        </label>
      )}
      {sessionsQuery.isLoading ? (
        <Skeleton className={compact ? "h-8 w-full" : "h-10 w-full"} />
      ) : (
        <select
          id="scan-session"
          value={activeSessionId}
          onChange={(e) => {
            setSelectedSessionId(e.target.value);
            setRecords([]);
          }}
          className={`w-full rounded-md border border-slate-200 bg-white px-3 text-sm text-navy dark:border-slate-700 dark:bg-slate-900 dark:text-foreground ${compact ? "h-8 text-xs" : "h-11 sm:h-9"}`}
        >
          {activeSessions.length === 0 ? (
            <option value="">No active sessions</option>
          ) : (
            activeSessions.map((s) => (
              <option key={s.session_id} value={s.session_id}>
                {s.title}
              </option>
            ))
          )}
        </select>
      )}
    </div>
  );

  const modeSwitcher = (compact?: boolean) => (
    <div className={`inline-flex rounded-lg border border-slate-200 bg-slate-50 p-1 dark:border-slate-800 dark:bg-slate-900 ${compact ? "shrink-0" : ""}`}>
      <button
        type="button"
        onClick={() => setMode("usb")}
        className={`flex items-center gap-1.5 rounded-md px-3 text-sm font-medium transition-colors ${compact ? "min-h-[32px] text-xs" : "min-h-[40px] sm:min-h-[34px]"} ${
          mode === "usb"
            ? "bg-white text-navy shadow-sm dark:bg-slate-800 dark:text-foreground"
            : "text-slate-500 hover:text-navy dark:text-slate-400"
        }`}
      >
        <ScanBarcode className="h-4 w-4" />
        {compact ? "USB" : "USB Scanner"}
      </button>
      <button
        type="button"
        onClick={() => setMode("camera")}
        className={`flex items-center gap-1.5 rounded-md px-3 text-sm font-medium transition-colors ${compact ? "min-h-[32px] text-xs" : "min-h-[40px] sm:min-h-[34px]"} ${
          mode === "camera"
            ? "bg-white text-navy shadow-sm dark:bg-slate-800 dark:text-foreground"
            : "text-slate-500 hover:text-navy dark:text-slate-400"
        }`}
      >
        <Camera className="h-4 w-4" />
        Camera
      </button>
    </div>
  );

  const headcountPill = (floating?: boolean) => (
    <span
      className={`shrink-0 whitespace-nowrap rounded-full bg-slate-100/90 px-3 py-1 font-mono text-xs font-medium text-navy backdrop-blur-sm dark:bg-slate-800/90 dark:text-foreground ${
        floating ? "shadow-md" : ""
      }`}
    >
      {checkedInCount} / {totalEnrolled} students checked in
    </span>
  );

  const bannerContent = (mobile?: boolean) =>
    banner ? (
      <div
        className={`flex items-start justify-between gap-${mobile ? "2" : "3"} rounded-md p-${mobile ? "3" : "4"} ${bannerStyles[banner.variant]} ${
          mobile ? "shadow-lg" : ""
        }`}
        role="status"
        aria-live="polite"
      >
        <div className={`flex items-start gap-${mobile ? "2" : "3"}`}>
          {banner.variant === "success" && <CheckCircle2 className={`mt-0.5 shrink-0 ${mobile ? "h-4 w-4" : "h-5 w-5"}`} />}
          {banner.variant === "duplicate" && <AlertTriangle className={`mt-0.5 shrink-0 ${mobile ? "h-4 w-4" : "h-5 w-5"}`} />}
          {banner.variant === "error" && <XCircle className={`mt-0.5 shrink-0 ${mobile ? "h-4 w-4" : "h-5 w-5"}`} />}
          {banner.variant === "offline" && <WifiOff className={`mt-0.5 shrink-0 ${mobile ? "h-4 w-4" : "h-5 w-5"}`} />}
          <div>
            <p className={`font-semibold ${mobile ? "text-xs" : "text-sm"}`}>{banner.title}</p>
            <p className={mobile ? "text-xs" : "text-sm"}>{banner.message}</p>
            {!mobile && banner.detail && (
              <p className="mt-0.5 font-mono text-xs opacity-80">{banner.detail}</p>
            )}
          </div>
        </div>
        <button
          type="button"
          onClick={() => setBanner(null)}
          aria-label="Dismiss alert"
          className={`rounded hover:bg-black/5 ${mobile ? "p-0.5" : "p-1"}`}
        >
          <X className={mobile ? "h-3.5 w-3.5" : "h-4 w-4"} />
        </button>
      </div>
    ) : null;

  /* ------------------------------------------------------------------ */
  /*  Mobile camera fullscreen layout (below md / 768px)                 */
  /* ------------------------------------------------------------------ */

  if (mode === "camera") {
    const getOverlayFeedback = (): {
      tone: "green" | "yellow" | "red";
      text: string;
    } => {
      if (camera.error) {
        return { tone: "red", text: camera.error };
      }
      if (banner?.variant === "success") {
        return { tone: "green", text: `Captured! ${banner.message}` };
      }
      if (banner?.variant === "duplicate") {
        return { tone: "yellow", text: "Already captured for this session" };
      }
      if (banner?.variant === "error" || banner?.variant === "offline") {
        return { tone: "red", text: `${banner.title}: ${banner.message}` };
      }
      if (camera.guidance.state === "captured" || camera.guidance.state === "good") {
        return { tone: "green", text: camera.guidance.message };
      }
      if (camera.guidance.state === "poor") {
        return { tone: "red", text: camera.guidance.message };
      }
      return { tone: "yellow", text: camera.guidance.message };
    };

    const renderCameraOverlay = () => {
      if (!camera.isScanning && !camera.error && !banner) return null;
      const feedback = getOverlayFeedback();
      const borderClass =
        feedback.tone === "green"
          ? "border-emerald-400"
          : feedback.tone === "red"
            ? "border-red-500"
            : "border-amber-400";
      const pillClass =
        feedback.tone === "green"
          ? "bg-emerald-950/85 text-emerald-100 border-emerald-400/50"
          : feedback.tone === "red"
            ? "bg-red-950/85 text-red-100 border-red-400/50"
            : "bg-amber-950/85 text-amber-100 border-amber-400/50";
      const lineClass =
        feedback.tone === "green"
          ? "bg-emerald-400/80"
          : feedback.tone === "red"
            ? "bg-red-500/70"
            : "bg-amber-400/75";

      return (
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center gap-3 p-4">
          {/* 1D Code 128 barcode-shaped scan frame (3:1 wide rectangle) */}
          <div
            className={`relative aspect-[3/1] w-[78%] max-w-[340px] rounded-lg border-4 border-dotted transition-colors duration-200 ${borderClass}`}
          >
            {/* Center horizontal scan line */}
            <div
              className={`absolute inset-x-3 top-1/2 h-0.5 -translate-y-1/2 transition-colors duration-200 ${lineClass}`}
            />
          </div>
          {/* Live status feedback pill */}
          <div
            className={`max-w-[90%] rounded-full border px-3 py-1 text-center text-xs font-medium shadow-md backdrop-blur-sm transition-colors duration-200 ${pillClass}`}
          >
            {feedback.text}
          </div>
        </div>
      );
    };

    return (
      <>
        {/* Mobile: camera layout with Benchmark Mode below */}
        <div className="flex flex-col space-y-3 md:hidden">
          {/* Compact top bar: 2 clean rows so labels never truncate */}
          <div className="space-y-2 border-b border-slate-200 bg-white px-3 py-2.5 dark:border-slate-800 dark:bg-slate-900">
            <div className="grid grid-cols-2 gap-2">
              {courseSelector(true)}
              {sessionSelector(true)}
            </div>
            <div className="flex justify-center">
              {modeSwitcher(true)}
            </div>
          </div>

          {/* Camera viewport with positioning guide overlay */}
          <div className="relative flex min-h-[380px] flex-1 flex-col items-center justify-center overflow-hidden rounded-lg bg-black">
            {camera.error && (
              <div className="absolute inset-x-3 top-3 z-10">
                <ErrorBanner message={camera.error} />
              </div>
            )}
            <video
              ref={(el) => {
                if (el && el.offsetParent !== null) {
                  camera.videoRef.current = el;
                }
              }}
              className="h-full w-full object-contain"
              autoPlay
              muted
              playsInline
            />

            {renderCameraOverlay()}

            {/* Floating headcount pill */}
            <div className="absolute bottom-20 left-1/2 z-10 -translate-x-1/2 whitespace-nowrap">
              {headcountPill(true)}
            </div>

            {/* Camera control button in bottom third for thumb reach */}
            <div className="absolute bottom-4 left-1/2 z-10 -translate-x-1/2">
              {!camera.isScanning ? (
                <Button
                  type="button"
                  className="min-h-[56px] min-w-[56px] rounded-full bg-navy px-6 text-white shadow-lg hover:bg-navy-800"
                  onClick={() => void camera.startCamera()}
                >
                  <Camera className="mr-2 h-5 w-5" />
                  Start
                </Button>
              ) : (
                <Button
                  type="button"
                  variant="destructive"
                  className="min-h-[56px] min-w-[56px] rounded-full px-6 shadow-lg"
                  onClick={camera.stopCamera}
                >
                  Stop
                </Button>
              )}
            </div>
          </div>

          {/* Mobile Benchmark Mode Panel */}
          <BenchmarkPanel
            enabled={benchmark.enabled}
            onToggleEnabled={benchmark.setEnabled}
            conditions={benchmark.conditions}
            onChangeConditions={benchmark.setConditions}
            trialCount={benchmark.trials.length}
            onLogFailedDecode={benchmark.logFailedDecode}
            onExportCsv={benchmark.exportCsv}
            onResetTrials={benchmark.resetTrials}
          />

          {/* Mobile toast banner: fixed at top */}
          {banner && (
            <div className="fixed inset-x-3 top-3 z-50">
              {bannerContent(true)}
            </div>
          )}
        </div>

        {/* Desktop: standard layout (camera mode) */}
        <div className="hidden space-y-6 md:block">
          <div>
            <h1 className="text-2xl font-semibold tracking-[-0.96px] text-navy dark:text-foreground">
              Live Barcode Scanner
            </h1>
            <p className="text-sm text-slate-500 dark:text-slate-400">
              Select an active session and scan student Code 128 barcodes via USB or camera.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-4">
            {courseSelector()}
            {sessionSelector()}
          </div>

          {modeSwitcher()}

          <div className="rounded-lg border-2 border-dashed border-slate-300 bg-slate-50 p-6 text-center dark:border-slate-700 dark:bg-slate-900/50">
            <div className="mx-auto max-w-lg space-y-4">
              {camera.error && <ErrorBanner message={camera.error} />}
              <div className="relative overflow-hidden rounded-md bg-black">
                <video
                  ref={(el) => {
                    if (el && el.offsetParent !== null) {
                      camera.videoRef.current = el;
                    }
                  }}
                  className="aspect-video w-full object-cover"
                  autoPlay
                  muted
                  playsInline
                />
                {renderCameraOverlay()}
              </div>
              <div className="flex justify-center gap-3">
                {!camera.isScanning ? (
                  <Button
                    type="button"
                    className="min-h-[40px] bg-navy px-6 text-white hover:bg-navy-800"
                    onClick={() => void camera.startCamera()}
                  >
                    <Camera className="mr-2 h-4 w-4" />
                    Start Camera
                  </Button>
                ) : (
                  <Button
                    type="button"
                    variant="destructive"
                    className="min-h-[40px] px-6"
                    onClick={camera.stopCamera}
                  >
                    Stop Camera
                  </Button>
                )}
              </div>
            </div>
          </div>

          {bannerContent()}

          {/* Collapsible Benchmark Mode Panel */}
          <BenchmarkPanel
            enabled={benchmark.enabled}
            onToggleEnabled={benchmark.setEnabled}
            conditions={benchmark.conditions}
            onChangeConditions={benchmark.setConditions}
            trialCount={benchmark.trials.length}
            onLogFailedDecode={benchmark.logFailedDecode}
            onExportCsv={benchmark.exportCsv}
            onResetTrials={benchmark.resetTrials}
          />

          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-navy dark:text-foreground">
                Checked-In Students
              </h2>
              {headcountPill()}
            </div>

            <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 text-xs text-slate-500 dark:border-slate-800">
                  <tr>
                    <th className="px-4 py-2.5 font-medium">Student</th>
                    <th className="px-4 py-2.5 font-medium">Matric No.</th>
                    <th className="px-4 py-2.5 font-medium">Time</th>
                    <th className="px-4 py-2.5 font-medium">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {records.length === 0 ? (
                    <tr>
                      <td colSpan={4} className="px-4 py-8 text-center text-xs text-slate-500">
                        Scanned students will appear here in real time.
                      </td>
                    </tr>
                  ) : (
                    records.map((rec) => (
                      <tr key={rec.record_id} className="h-11 hover:bg-slate-50 dark:hover:bg-slate-800/50">
                        <td className="px-4 font-medium text-navy dark:text-foreground">
                          {rec.full_name}
                        </td>
                        <td className="px-4 font-mono text-xs text-slate-600 dark:text-slate-300">
                          {rec.matric_number}
                        </td>
                        <td className="px-4 font-mono text-xs text-slate-600 dark:text-slate-300">
                          {formatTimestamp(rec.recorded_at)}
                        </td>
                        <td className="px-4">
                          <StatusBadge variant="present" />
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </>
    );
  }

  /* ------------------------------------------------------------------ */
  /*  USB mode layout (same on mobile and desktop)                       */
  /* ------------------------------------------------------------------ */

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-[-0.96px] text-navy dark:text-foreground">
          Live Barcode Scanner
        </h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Select an active session and scan student Code 128 barcodes via USB or camera.
        </p>
      </div>

      {/* Course & Session Selectors */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        {courseSelector()}
        {sessionSelector()}
      </div>

      {/* Mode Switcher */}
      {modeSwitcher()}

      {/* USB Scan Area */}
      <div className="rounded-lg border-2 border-dashed border-slate-300 bg-slate-50 p-6 text-center dark:border-slate-700 dark:bg-slate-900/50">
        <div className="mx-auto max-w-md space-y-4">
          <ScanBarcode className="mx-auto h-10 w-10 text-slate-400" />
          <p className="text-sm font-medium text-navy dark:text-foreground">
            {scanMutation.isPending
              ? "Validating barcode..."
              : "Ready for USB barcode scan"}
          </p>
          <p className="text-xs text-slate-500">
            Point your USB scanner at a student ID card, or enter a barcode token manually below.
          </p>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleScan(manualInput);
              setManualInput("");
            }}
            className="flex gap-2"
          >
            <Input
              placeholder="e.g. ST-ABCD2345"
              value={manualInput}
              onChange={(e) => setManualInput(e.target.value)}
              className="font-mono"
            />
            <Button
              type="submit"
              className="min-h-[44px] bg-navy text-white hover:bg-navy-800 sm:min-h-[36px]"
              disabled={scanMutation.isPending || !manualInput.trim()}
            >
              Record
            </Button>
          </form>
        </div>
      </div>

      {/* Confirmation Banner: inline on desktop, toast-style on mobile */}
      {banner && (
        <>
          <div className="hidden md:block">{bannerContent()}</div>
          <div className="fixed inset-x-3 top-3 z-50 md:hidden">
            {bannerContent(true)}
          </div>
        </>
      )}

      {/* Collapsible Benchmark Mode Panel */}
      <BenchmarkPanel
        enabled={benchmark.enabled}
        onToggleEnabled={benchmark.setEnabled}
        conditions={benchmark.conditions}
        onChangeConditions={benchmark.setConditions}
        trialCount={benchmark.trials.length}
        onLogFailedDecode={benchmark.logFailedDecode}
        onExportCsv={benchmark.exportCsv}
        onResetTrials={benchmark.resetTrials}
      />

      {/* Running Headcount & Log */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold text-navy dark:text-foreground">
            Checked-In Students
          </h2>
          {headcountPill()}
        </div>

        <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 text-xs text-slate-500 dark:border-slate-800">
              <tr>
                <th className="px-4 py-2.5 font-medium">Student</th>
                <th className="px-4 py-2.5 font-medium">Matric No.</th>
                <th className="px-4 py-2.5 font-medium">Time</th>
                <th className="px-4 py-2.5 font-medium">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {records.length === 0 ? (
                <tr>
                  <td colSpan={4} className="px-4 py-8 text-center text-xs text-slate-500">
                    Scanned students will appear here in real time.
                  </td>
                </tr>
              ) : (
                records.map((rec) => (
                  <tr key={rec.record_id} className="h-11 hover:bg-slate-50 dark:hover:bg-slate-800/50">
                    <td className="px-4 font-medium text-navy dark:text-foreground">
                      {rec.full_name}
                    </td>
                    <td className="px-4 font-mono text-xs text-slate-600 dark:text-slate-300">
                      {rec.matric_number}
                    </td>
                    <td className="px-4 font-mono text-xs text-slate-600 dark:text-slate-300">
                      {formatTimestamp(rec.recorded_at)}
                    </td>
                    <td className="px-4">
                      <StatusBadge variant="present" />
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
