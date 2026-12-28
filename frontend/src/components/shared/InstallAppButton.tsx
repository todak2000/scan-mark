"use client";

import { useEffect, useState } from "react";
import { Share, X } from "lucide-react";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

export function InstallAppButton() {
  const [deferredPrompt, setDeferredPrompt] =
    useState<BeforeInstallPromptEvent | null>(null);
  const [isInstalled, setIsInstalled] = useState(false);
  const [isApple, setIsApple] = useState(false);
  const [showHelp, setShowHelp] = useState(false);

  useEffect(() => {
    setIsApple(/Mac|iPhone|iPad|iPod/i.test(window.navigator.userAgent));
    const standalone =
      (typeof window.matchMedia === "function" &&
        window.matchMedia("(display-mode: standalone)").matches) ||
      (window.navigator as Navigator & { standalone?: boolean }).standalone ===
        true;
    if (standalone) {
      setIsInstalled(true);
      return;
    }

    function handleBeforeInstall(event: Event) {
      event.preventDefault();
      setDeferredPrompt(event as BeforeInstallPromptEvent);
    }

    function handleAppInstalled() {
      setIsInstalled(true);
      setDeferredPrompt(null);
      setShowHelp(false);
    }

    window.addEventListener("beforeinstallprompt", handleBeforeInstall);
    window.addEventListener("appinstalled", handleAppInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", handleBeforeInstall);
      window.removeEventListener("appinstalled", handleAppInstalled);
    };
  }, []);

  if (isInstalled) {
    return null;
  }

  async function handleClick() {
    if (deferredPrompt) {
      await deferredPrompt.prompt();
      const choice = await deferredPrompt.userChoice;
      if (choice.outcome === "accepted") {
        setIsInstalled(true);
      }
      setDeferredPrompt(null);
      return;
    }
    setShowHelp(true);
  }

  return (
    <>
      <button
        type="button"
        onClick={() => void handleClick()}
        aria-label="Install ScanMark app"
        className="inline-flex h-8 items-center gap-1.5 rounded-full bg-navy px-2.5 text-xs font-medium text-white transition-colors hover:bg-navy-800 dark:bg-white dark:text-navy dark:hover:bg-slate-100 sm:h-9 sm:gap-2 sm:px-3.5"
      >
        {isApple ? (
          <svg className="h-4 w-4 shrink-0 fill-current" viewBox="0 0 24 24" aria-hidden="true">
            <path d="M18.71 19.5c-.83 1.24-1.71 2.45-3.05 2.47-1.34.03-1.77-.79-3.29-.79-1.53 0-2 .77-3.27.82-1.31.05-2.3-1.32-3.14-2.53C4.25 17 2.94 12.45 4.7 9.39c.87-1.52 2.43-2.48 4.12-2.51 1.28-.02 2.5.87 3.29.87.78 0 2.26-1.07 3.81-.91.65.03 2.47.26 3.64 1.98-.09.06-2.17 1.28-2.15 3.81.03 3.02 2.65 4.03 2.68 4.04-.03.07-.42 1.44-1.38 2.83M15.96 6.32c.68-.82 1.14-1.97 1.01-3.12-.98.04-2.17.65-2.87 1.47-.62.72-1.17 1.89-1.02 3.01 1.1.09 2.21-.55 2.88-1.36z" />
          </svg>
        ) : (
          <svg className="h-4 w-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
            <path fill="#34A853" d="M3.6 2.3a1.5 1.5 0 0 0-.6 1.2v17c0 .5.2.9.6 1.2l9.7-9.7L3.6 2.3z" />
            <path fill="#4285F4" d="M16.9 8.4 5.2 1.8c-.6-.3-1.2-.2-1.6.5l9.7 9.7 3.6-3.6z" />
            <path fill="#FBBC04" d="m20.5 10.5-3.6-2.1-3.6 3.6 3.6 3.6 3.6-2.1c.8-.5.8-2.5 0-3z" />
            <path fill="#EA4335" d="M13.3 12 3.6 21.7c.4.7 1 .8 1.6.5l11.7-6.6-3.6-3.6z" />
          </svg>
        )}
        <span className="whitespace-nowrap">Download</span>
      </button>

      {showHelp && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
        >
          <div className="w-full max-w-sm space-y-4 rounded-lg border border-border bg-card p-5 shadow-lg">
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2.5">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src="/logo.svg" alt="ScanMark" className="h-7 w-7" />
                <div>
                  <h2 className="text-sm font-semibold text-foreground">
                    Install ScanMark
                  </h2>
                  <p className="text-xs text-slate-500">
                    Launch faster &amp; use full-screen
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowHelp(false)}
                aria-label="Close"
                className="rounded p-1 text-slate-500 hover:bg-muted"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-2 text-xs text-slate-600 dark:text-slate-300">
              <p className="flex items-center gap-2">
                <Share className="h-4 w-4 shrink-0 text-navy dark:text-slate-200" />
                <span>
                  <strong>iPhone / iPad (Safari):</strong> tap <strong>Share</strong> →{" "}
                  <strong>Add to Home Screen</strong>.
                </span>
              </p>
              <p>
                <strong>Desktop Chrome / Edge:</strong> click the install icon on
                the right side of your address bar.
              </p>
            </div>

            <button
              type="button"
              onClick={() => setShowHelp(false)}
              className="w-full rounded-md bg-navy py-2 text-xs font-medium text-white hover:bg-navy-800"
            >
              Got it
            </button>
          </div>
        </div>
      )}
    </>
  );
}
