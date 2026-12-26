"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { BrowserMultiFormatReader, type IScannerControls } from "@zxing/browser";
import { BarcodeFormat, DecodeHintType } from "@zxing/library";

export interface CameraScanTiming {
  t_scan_start: string;
  t_decode_done: string;
}

interface UseCameraScannerOptions {
  onScan: (barcode: string, timing: CameraScanTiming) => void;
  debounceMs?: number;
}

/**
 * Wraps @zxing/browser BrowserMultiFormatReader restricted to Code 128 only.
 */
export function useCameraScanner({
  onScan,
  debounceMs = 1500,
}: UseCameraScannerOptions) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const controlsRef = useRef<IScannerControls | null>(null);
  const scanStartRef = useRef<string | null>(null);
  const lastSubmitRef = useRef<{ value: string; at: number } | null>(null);
  const onScanRef = useRef(onScan);
  onScanRef.current = onScan;

  const [isScanning, setIsScanning] = useState(false);
  const [lastScannedBarcode, setLastScannedBarcode] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const stopCamera = useCallback(() => {
    controlsRef.current?.stop();
    controlsRef.current = null;
    setIsScanning(false);
  }, []);

  const startCamera = useCallback(async () => {
    setError(null);
    if (!videoRef.current) {
      setError("Camera preview element is not ready.");
      return;
    }

    try {
      const hints = new Map<DecodeHintType, unknown>();
      hints.set(DecodeHintType.POSSIBLE_FORMATS, [BarcodeFormat.CODE_128]);
      hints.set(DecodeHintType.TRY_HARDER, true);
      const reader = new BrowserMultiFormatReader(hints);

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

      setIsScanning(true);
      scanStartRef.current = new Date().toISOString();
      const controls = await reader.decodeFromStream(
        stream,
        videoRef.current,
        (result) => {
          if (!result) return;
          const tDecodeDone = new Date().toISOString();
          const tScanStart = scanStartRef.current ?? tDecodeDone;
          // Reset scan start for the next decode attempt
          scanStartRef.current = tDecodeDone;
          const value = result.getText().trim();
          if (!value) return;

          const now = Date.now();
          const prev = lastSubmitRef.current;
          if (prev && prev.value === value && now - prev.at < debounceMs) {
            return;
          }
          lastSubmitRef.current = { value, at: now };
          setLastScannedBarcode(value);
          onScanRef.current(value, {
            t_scan_start: tScanStart,
            t_decode_done: tDecodeDone,
          });
        },
      );
      controlsRef.current = controls;
    } catch (err) {
      setIsScanning(false);
      setError(
        err instanceof Error
          ? err.message
          : "Unable to access camera. Check browser permissions.",
      );
    }
  }, [debounceMs]);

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
  };
}
