import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  CopyX,
  FileWarning,
  type LucideIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";

export type ExpenseStatus =
  | "verified"
  | "needs_review"
  | "flagged"
  | "duplicate"
  | "pending";

const STATUS_META: Record<
  ExpenseStatus,
  { label: string; icon: LucideIcon; classes: string }
> = {
  verified: {
    label: "Verified",
    icon: CheckCircle2,
    classes:
      "border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-900/60 dark:bg-emerald-950/60 dark:text-emerald-300",
  },
  needs_review: {
    label: "Needs review",
    icon: AlertTriangle,
    classes:
      "border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-900/60 dark:bg-amber-950/60 dark:text-amber-300",
  },
  flagged: {
    label: "Missing field",
    icon: FileWarning,
    classes:
      "border-red-200 bg-red-50 text-red-800 dark:border-red-900/60 dark:bg-red-950/60 dark:text-red-300",
  },
  duplicate: {
    label: "Duplicate",
    icon: CopyX,
    classes:
      "border-red-200 bg-red-50 text-red-800 dark:border-red-900/60 dark:bg-red-950/60 dark:text-red-300",
  },
  pending: {
    label: "Pending",
    icon: Clock,
    classes:
      "border-slate-200 bg-slate-100 text-slate-700 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300",
  },
};

interface StatusBadgeProps {
  status: ExpenseStatus;
  labelOverride?: string;
  className?: string;
}

export function StatusBadge({
  status,
  labelOverride,
  className,
}: StatusBadgeProps) {
  const meta = STATUS_META[status];
  const Icon = meta.icon;

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 text-xs font-medium leading-tight",
        meta.classes,
        className
      )}
    >
      <Icon className="size-3 shrink-0" aria-hidden="true" />
      <span>{labelOverride ?? meta.label}</span>
    </span>
  );
}
