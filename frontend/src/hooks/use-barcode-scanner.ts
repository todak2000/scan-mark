"use client";

import { useCallback, useEffect, useRef, useState } from "react";

export interface ScanTiming {
  t_scan_start: string;
  t_decode_done: string;
}

interface UseBarcodeScannerOptions {
  enabled?: boolean;
  debounceMs?: number;
  onScan: (barcode: string, timing: ScanTiming) => void;
}

/**
 * Listens for rapid keypress bursts ending in Enter (USB keyboard-wedge scanners).
 * Ignores keystrokes when the user is typing inside an input, textarea, or select.
 */
export function useBarcodeScanner({
  enabled = true,
  debounceMs = 300,
  onScan,
}: UseBarcodeScannerOptions) {
  const [lastScannedBarcode, setLastScannedBarcode] = useState<string | null>(null);
  const bufferRef = useRef("");
  const scanStartRef = useRef<string | null>(null);
  const lastKeyTimeRef = useRef(0);
  const lastSubmitRef = useRef<{ value: string; at: number } | null>(null);
  const onScanRef = useRef(onScan);
  onScanRef.current = onScan;

  const clearLastScan = useCallback(() => {
    setLastScannedBarcode(null);
  }, []);

  useEffect(() => {
    if (!enabled) return;

    function handleKeyDown(event: KeyboardEvent) {
      const target = event.target as HTMLElement | null;
      const tag = target?.tagName?.toLowerCase();
      if (tag === "input" || tag === "textarea" || tag === "select") {
        return;
      }

      const now = Date.now();
      if (now - lastKeyTimeRef.current > 150) {
        bufferRef.current = "";
        scanStartRef.current = null;
      }
      lastKeyTimeRef.current = now;

      if (event.key === "Enter") {
        const value = bufferRef.current.trim();
        const tDecodeDone = new Date().toISOString();
        const tScanStart = scanStartRef.current ?? tDecodeDone;
        bufferRef.current = "";
        scanStartRef.current = null;
        if (!value) return;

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
        return;
      }

      if (event.key.length === 1) {
        if (bufferRef.current.length === 0) {
          scanStartRef.current = new Date().toISOString();
        }
        bufferRef.current += event.key;
      }
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [enabled, debounceMs]);

  return {
    lastScannedBarcode,
    isListening: enabled,
    clearLastScan,
  };
}
