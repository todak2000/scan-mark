"use client";

import { AlertCircle, AlertTriangle, X } from "lucide-react";

import { useToast, type ToastVariant } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";

const VARIANT_STYLES: Record<
  ToastVariant,
  { container: string; icon: string; IconComponent: typeof AlertCircle }
> = {
  error: {
    container:
      "border-l-destructive bg-destructive-light text-red-700 dark:bg-red-950/50 dark:text-red-300",
    icon: "text-destructive",
    IconComponent: AlertCircle,
  },
  warning: {
    container:
      "border-l-warning bg-warning-light text-amber-700 dark:bg-amber-950/50 dark:text-amber-300",
    icon: "text-warning",
    IconComponent: AlertTriangle,
  },
};

export function ToastContainer() {
  const { items, dismiss } = useToast();

  if (items.length === 0) return null;

  return (
    <div
      aria-live="polite"
      className="fixed bottom-4 right-4 z-50 flex max-w-sm flex-col gap-2 md:bottom-6 md:right-6"
    >
      {items.map((item) => {
        const styles = VARIANT_STYLES[item.variant];
        const Icon = styles.IconComponent;

        return (
          <div
            key={item.id}
            role="alert"
            className={cn(
              "flex items-start gap-2.5 rounded-md border border-l-4 px-4 py-3 text-sm shadow-sm",
              "toast-enter",
              styles.container,
            )}
          >
            <Icon className={cn("mt-0.5 h-4 w-4 shrink-0", styles.icon)} aria-hidden="true" />
            <span className="flex-1">{item.message}</span>
            <button
              type="button"
              onClick={() => dismiss(item.id)}
              aria-label="Dismiss"
              className="shrink-0 rounded p-0.5 opacity-70 hover:opacity-100"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
