import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import { FinancialAmount } from "@/components/shared/financial-amount";

interface FinancialSummaryCardProps {
  label: string;
  value: number | string;
  currency?: string;
  hint?: string;
  icon?: LucideIcon;
  className?: string;
}

export function FinancialSummaryCard({
  label,
  value,
  currency = "INR",
  hint,
  icon: Icon,
  className,
}: FinancialSummaryCardProps) {
  return (
    <div
      className={cn(
        "rounded-xl border border-border bg-card p-5 shadow-2xs",
        className
      )}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-medium text-muted-foreground">
          {label}
        </span>
        {Icon ? (
          <Icon className="size-4 text-muted-foreground" aria-hidden="true" />
        ) : null}
      </div>
      <div className="mt-2 text-2xl font-semibold tracking-tight text-foreground">
        {typeof value === "number" ? (
          <FinancialAmount amount={value} currency={currency} />
        ) : (
          <span className="tabular-nums">{value}</span>
        )}
      </div>
      {hint ? (
        <p className="mt-1 text-xs text-muted-foreground">{hint}</p>
      ) : null}
    </div>
  );
}
