"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Wifi, WifiOff } from "lucide-react";

type BannerState = "hidden" | "offline" | "reconnected";

const RECONNECTED_DISPLAY_MS = 3000;

export function OfflineIndicator() {
  const [state, setState] = useState<BannerState>("hidden");
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const clearTimer = useCallback(() => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  useEffect(() => {
    if (!navigator.onLine) {
      setState("offline");
    }

    const handleOffline = () => {
      clearTimer();
      setState("offline");
    };

    const handleOnline = () => {
      clearTimer();
      setState("reconnected");
      timerRef.current = setTimeout(() => {
        setState("hidden");
        timerRef.current = null;
      }, RECONNECTED_DISPLAY_MS);
    };

    window.addEventListener("offline", handleOffline);
    window.addEventListener("online", handleOnline);

    return () => {
      clearTimer();
      window.removeEventListener("offline", handleOffline);
      window.removeEventListener("online", handleOnline);
    };
  }, [clearTimer]);

  if (state === "hidden") return null;

  const isReconnected = state === "reconnected";

  return (
    <div
      role="alert"
      className={`fixed top-0 left-0 z-50 flex w-full items-center justify-center gap-2 px-4 py-2 pt-[calc(0.5rem+env(safe-area-inset-top))] text-sm font-medium transition-colors duration-300 ${
        isReconnected
          ? "bg-success text-white"
          : "bg-warning text-navy"
      }`}
    >
      {isReconnected ? (
        <>
          <Wifi className="h-4 w-4 shrink-0" />
          <span>Back online.</span>
        </>
      ) : (
        <>
          <WifiOff className="h-4 w-4 shrink-0" />
          <span>You are offline. Data may not be current.</span>
        </>
      )}
    </div>
  );
}
