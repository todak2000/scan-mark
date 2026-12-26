import { AlertCircle, X } from "lucide-react";

import { cn } from "@/lib/utils";

export interface ErrorBannerProps {
  message: string;
  onDismiss?: () => void;
  className?: string;
}

export function ErrorBanner({ message, onDismiss, className }: ErrorBannerProps) {
  return (
    <div
      role="alert"
      className={cn(
        "flex items-start justify-between gap-3 rounded-md border border-destructive/30 border-l-4 border-l-destructive bg-destructive-light px-4 py-3 text-sm text-red-700 dark:bg-red-950/50 dark:text-red-300",
        className,
      )}
    >
      <div className="flex items-start gap-2.5">
        <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-destructive" aria-hidden="true" />
        <span>{message}</span>
      </div>
      {onDismiss && (
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Dismiss error"
          className="rounded p-0.5 text-red-700 hover:bg-red-100 dark:text-red-300 dark:hover:bg-red-900/50"
        >
          <X className="h-4 w-4" />
        </button>
      )}
    </div>
  );
}
