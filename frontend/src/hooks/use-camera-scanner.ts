"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { BrowserCodeReader, type IScannerControls } from "@zxing/browser";
import { BarcodeFormat, Code128Reader, DecodeHintType } from "@zxing/library";

export interface CameraScanTiming {
  t_scan_start: string;
  t_decode_done: string;
}

export type ScanAlignmentState = "idle" | "poor" | "adjust" | "good" | "captured";

export interface ScanGuidance {
  state: ScanAlignmentState;
  message: string;
}

interface UseCameraScannerOptions {
  onScan: (barcode: string, timing: CameraScanTiming) => void;
  debounceMs?: number;
}

interface NativeDetectedBarcode {
  rawValue?: string;
}

interface NativeBarcodeDetector {
  detect: (source: HTMLVideoElement) => Promise<NativeDetectedBarcode[]>;
}

interface NativeBarcodeDetectorConstructor {
  new (options?: { formats?: string[] }): NativeBarcodeDetector;
  getSupportedFormats?: () => Promise<string[]>;
}

const DEFAULT_GUIDANCE: ScanGuidance = {
  state: "idle",
  message: "Point camera at a Code 128 barcode",
};

/**
 * Inspects the center barcode strip of the video frame and returns real-time
 * positioning/clarity guidance for 1D Code 128 scanning.
 */
function analyzeVideoFrame(
  video: HTMLVideoElement,
  canvas: HTMLCanvasElement,
): ScanGuidance {
  if (video.readyState < 2 || video.videoWidth === 0 || video.videoHeight === 0) {
    return { state: "adjust", message: "Initializing camera focus..." };
  }

  const vw = video.videoWidth;
  const vh = video.videoHeight;
  // Center 70% width x 30% height matches the wide 1D Code 128 scan box
  const sx = Math.floor(vw * 0.15);
  const sy = Math.floor(vh * 0.35);
  const sw = Math.max(1, Math.floor(vw * 0.7));
  const sh = Math.max(1, Math.floor(vh * 0.3));

  const w = 160;
  const h = 48;
  if (canvas.width !== w) canvas.width = w;
  if (canvas.height !== h) canvas.height = h;

  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) {
    return { state: "adjust", message: "Align barcode inside the box" };
  }

  ctx.drawImage(video, sx, sy, sw, sh, 0, 0, w, h);
  const { data } = ctx.getImageData(0, 0, w, h);

  let sumLuma = 0;
  let overexposed = 0;
  let edgeSum = 0;
  let edgeCount = 0;
  const pixelCount = w * h;

  for (let y = 0; y < h; y++) {
    let prevLuma = -1;
    const isCenterBand = y >= 12 && y < h - 12;
    for (let x = 0; x < w; x++) {
      const idx = (y * w + x) * 4;
      const luma = 0.299 * data[idx] + 0.587 * data[idx + 1] + 0.114 * data[idx + 2];
      sumLuma += luma;
      if (luma > 245) overexposed++;
      if (isCenterBand && prevLuma >= 0) {
        edgeSum += Math.abs(luma - prevLuma);
        edgeCount++;
      }
      prevLuma = luma;
    }
  }

  const avgLuma = sumLuma / pixelCount;
  const overexposedRatio = overexposed / pixelCount;
  const avgEdge = edgeCount > 0 ? edgeSum / edgeCount : 0;

  if (avgLuma < 42) {
    return { state: "poor", message: "Too dark — move to better lighting" };
  }
  if (overexposedRatio > 0.65 && avgEdge < 14) {
    return { state: "adjust", message: "Glare detected — tilt barcode slightly" };
  }
  if (avgEdge < 7.5) {
    return { state: "poor", message: "No barcode detected — center barcode in the box" };
  }
  if (avgEdge < 15) {
    return { state: "adjust", message: "Not clear yet — move closer or hold steady" };
  }
  return { state: "good", message: "Good alignment — hold steady..." };
}

async function createNativeCode128Detector(): Promise<NativeBarcodeDetector | null> {
  if (typeof window === "undefined") return null;
  const Ctor = (
    window as unknown as { BarcodeDetector?: NativeBarcodeDetectorConstructor }
  ).BarcodeDetector;
  if (!Ctor) return null;
  try {
    if (typeof Ctor.getSupportedFormats === "function") {
      const formats = await Ctor.getSupportedFormats();
      if (!formats.includes("code_128")) return null;
    }
    return new Ctor({ formats: ["code_128"] });
  } catch {
    return null;
  }
}

/**
 * Code 128 camera scanner using native BarcodeDetector when available
 * with automatic fallback to @zxing/browser Code128Reader, plus real-time
 * positioning and clarity feedback.
 */
export function useCameraScanner({
  onScan,
  debounceMs = 1500,
}: UseCameraScannerOptions) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const controlsRef = useRef<IScannerControls | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const nativeTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const analysisTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const captureHoldUntilRef = useRef<number>(0);
  const analysisCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const scanStartRef = useRef<string | null>(null);
  const lastSubmitRef = useRef<{ value: string; at: number } | null>(null);
  const onScanRef = useRef(onScan);
  onScanRef.current = onScan;

  const [isScanning, setIsScanning] = useState(false);
  const [lastScannedBarcode, setLastScannedBarcode] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [guidance, setGuidance] = useState<ScanGuidance>(DEFAULT_GUIDANCE);

  const handleDecodedValue = useCallback(
    (rawValue: string) => {
      const value = rawValue.trim();
      if (!value) return;

      const tDecodeDone = new Date().toISOString();
      const tScanStart = scanStartRef.current ?? tDecodeDone;
      scanStartRef.current = tDecodeDone;

      const now = Date.now();
      const prev = lastSubmitRef.current;
      if (prev && prev.value === value && now - prev.at < debounceMs) {
        return;
      }
      lastSubmitRef.current = { value, at: now };
      captureHoldUntilRef.current = now + 1500;
      setGuidance({ state: "captured", message: "Barcode captured! Verifying..." });
      setLastScannedBarcode(value);
      onScanRef.current(value, {
        t_scan_start: tScanStart,
        t_decode_done: tDecodeDone,
      });
    },
    [debounceMs],
  );

  const stopCamera = useCallback(() => {
    if (nativeTimerRef.current) {
      clearInterval(nativeTimerRef.current);
      nativeTimerRef.current = null;
    }
    if (analysisTimerRef.current) {
      clearInterval(analysisTimerRef.current);
      analysisTimerRef.current = null;
    }
    controlsRef.current?.stop();
    controlsRef.current = null;
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setIsScanning(false);
    setGuidance(DEFAULT_GUIDANCE);
  }, []);

  const startCamera = useCallback(async () => {
    setError(null);
    if (!videoRef.current) {
      setError("Camera preview element is not ready.");
      return;
    }

    try {
      let stream: MediaStream;
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: {
            width: { ideal: 1280 },
            height: { ideal: 720 },
            facingMode: { ideal: "environment" },
          },
          audio: false,
        });
      } catch {
        stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
      }

      streamRef.current = stream;

      // Enable continuous autofocus where supported (major boost on mobile cameras)
      const [videoTrack] = stream.getVideoTracks();
      if (videoTrack && typeof videoTrack.applyConstraints === "function") {
        try {
          await videoTrack.applyConstraints({
            advanced: [{ focusMode: "continuous" } as MediaTrackConstraintSet],
          });
        } catch {
          // Ignore if browser/device does not support focusMode constraint
        }
      }

      setIsScanning(true);
      setGuidance({ state: "adjust", message: "Center barcode inside the box" });
      scanStartRef.current = new Date().toISOString();

      // Start real-time frame quality & alignment analysis
      if (!analysisCanvasRef.current && typeof document !== "undefined") {
        analysisCanvasRef.current = document.createElement("canvas");
      }
      analysisTimerRef.current = setInterval(() => {
        if (Date.now() < captureHoldUntilRef.current) return;
        const vid = videoRef.current;
        const canvas = analysisCanvasRef.current;
        if (!vid || !canvas) return;
        setGuidance(analyzeVideoFrame(vid, canvas));
      }, 300);

      // Prefer hardware-accelerated native BarcodeDetector when supported
      const nativeDetector = await createNativeCode128Detector();
      if (nativeDetector) {
        const vid = videoRef.current;
        vid.srcObject = stream;
        await vid.play();
        let busy = false;
        nativeTimerRef.current = setInterval(() => {
          if (busy || !videoRef.current || videoRef.current.readyState < 2) return;
          busy = true;
          nativeDetector
            .detect(videoRef.current)
            .then((barcodes) => {
              const first = barcodes.find((b) => b.rawValue && b.rawValue.trim().length > 0);
              if (first?.rawValue) {
                handleDecodedValue(first.rawValue);
              }
            })
            .catch(() => {
              // Ignore transient frame detection errors
            })
            .finally(() => {
              busy = false;
            });
        }, 140);
        return;
      }

      // Fallback: @zxing/browser with Code128Reader directly
      const hints = new Map<DecodeHintType, unknown>();
      hints.set(DecodeHintType.POSSIBLE_FORMATS, [BarcodeFormat.CODE_128]);
      const reader = new BrowserCodeReader(new Code128Reader(), hints);

      const controls = await reader.decodeFromStream(
        stream,
        videoRef.current,
        (result) => {
          if (!result) return;
          handleDecodedValue(result.getText());
        },
      );
      controlsRef.current = controls;
    } catch (err) {
      stopCamera();
      setError(
        err instanceof Error
          ? err.message
          : "Unable to access camera. Check browser permissions.",
      );
    }
  }, [handleDecodedValue, stopCamera]);

  useEffect(() => {
    return () => {
      stopCamera();
    };
  }, [stopCamera]);

  return {
    videoRef,
    startCamera,
    stopCamera,
    lastScannedBarcode,
    isScanning,
    error,
    guidance,
  };
}
