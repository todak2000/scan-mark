import { cn } from "@/lib/utils";

export type StatusVariant =
  | "present"
  | "absent"
  | "late"
  | "duplicate"
  | "active"
  | "closed"
  | "cancelled"
  | "scheduled";

const VARIANT_STYLES: Record<StatusVariant, { container: string; dot: string; label: string }> = {
  present: {
    container: "bg-success-light text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300",
    dot: "bg-success",
    label: "Present",
  },
  active: {
    container: "bg-success-light text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300",
    dot: "bg-success",
    label: "Active",
  },
  absent: {
    container: "bg-destructive-light text-red-700 dark:bg-red-950/60 dark:text-red-300",
    dot: "bg-destructive",
    label: "Absent",
  },
  cancelled: {
    container: "bg-destructive-light text-red-700 dark:bg-red-950/60 dark:text-red-300",
    dot: "bg-destructive",
    label: "Cancelled",
  },
  late: {
    container: "bg-warning-light text-amber-700 dark:bg-amber-950/60 dark:text-amber-300",
    dot: "bg-warning",
    label: "Late",
  },
  duplicate: {
    container: "bg-warning-light text-amber-700 dark:bg-amber-950/60 dark:text-amber-300",
    dot: "bg-warning",
    label: "Duplicate",
  },
  closed: {
    container: "bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300",
    dot: "bg-slate-500",
    label: "Closed",
  },
  scheduled: {
    container: "bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300",
    dot: "bg-blue-500",
    label: "Scheduled",
  },
};

export interface StatusBadgeProps {
  variant: StatusVariant;
  label?: string;
  className?: string;
}

export function StatusBadge({ variant, label, className }: StatusBadgeProps) {
  const styles = VARIANT_STYLES[variant];
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium",
        styles.container,
        className,
      )}
    >
      <span className={cn("h-1.5 w-1.5 rounded-full", styles.dot)} aria-hidden="true" />
      {label ?? styles.label}
    </span>
  );
}
