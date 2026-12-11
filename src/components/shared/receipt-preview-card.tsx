import { FileText } from "lucide-react";
import { cn } from "@/lib/utils";
import { FinancialAmount } from "@/components/shared/financial-amount";
import { StatusBadge, type ExpenseStatus } from "@/components/shared/status-badge";

export interface ReceiptPreviewCardProps {
  merchant: string;
  date: string;
  category: string;
  amount: number;
  currency?: string;
  status: ExpenseStatus;
  fileName?: string;
  selected?: boolean;
  onClick?: () => void;
  className?: string;
}

export function ReceiptPreviewCard({
  merchant,
  date,
  category,
  amount,
  currency = "INR",
  status,
  fileName,
  selected = false,
  onClick,
  className,
}: ReceiptPreviewCardProps) {
  const Component = onClick ? "button" : "div";

  return (
    <Component
      type={onClick ? "button" : undefined}
      onClick={onClick}
      aria-pressed={onClick ? selected : undefined}
      className={cn(
        "w-full rounded-lg border bg-card p-3.5 text-left transition-colors",
        selected
          ? "border-primary bg-accent/50 ring-1 ring-primary/30"
          : "border-border hover:border-slate-300 hover:bg-muted/40",
        onClick &&
          "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
        className
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <FileText
              className="size-3.5 shrink-0 text-muted-foreground"
              aria-hidden="true"
            />
            <p className="truncate text-sm font-medium text-foreground">
              {merchant}
            </p>
          </div>
          <p className="mt-1 text-xs text-muted-foreground">
            {date} · {category}
          </p>
          {fileName ? (
            <p className="mt-0.5 truncate font-mono text-[11px] text-muted-foreground">
              {fileName}
            </p>
          ) : null}
        </div>
        <div className="flex flex-col items-end gap-1.5 shrink-0">
          <FinancialAmount
            amount={amount}
            currency={currency}
            className="text-sm text-foreground"
          />
          <StatusBadge status={status} />
        </div>
      </div>
    </Component>
  );
}
