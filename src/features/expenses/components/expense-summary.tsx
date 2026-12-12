import { AlertTriangle, CheckCircle2, Copy, XCircle } from "lucide-react";
import { FinancialAmount } from "@/components/shared/financial-amount";

interface ExpenseSummaryProps {
  currency: string;
  verifiedTotal: number;
  verifiedCount: number;
  needsReviewCount: number;
  pendingDuplicateCount: number;
  rejectedCount: number;
}

export function ExpenseSummary({
  currency,
  verifiedTotal,
  verifiedCount,
  needsReviewCount,
  pendingDuplicateCount,
  rejectedCount,
}: ExpenseSummaryProps) {
  return (
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      <div className="rounded-xl border border-border bg-card p-4">
        <div className="flex items-center justify-between text-xs text-muted-foreground">
          <span>Verified total ({currency})</span>
          <CheckCircle2 className="size-4 text-primary" aria-hidden="true" />
        </div>
        <div className="mt-1.5 text-xl font-semibold text-foreground">
          <FinancialAmount amount={verifiedTotal} currency={currency} />
        </div>
        <p className="mt-0.5 text-[11px] text-muted-foreground">
          {verifiedCount} verified {verifiedCount === 1 ? "expense" : "expenses"}
        </p>
      </div>

      <div className="rounded-xl border border-border bg-card p-4">
        <div className="flex items-center justify-between text-xs text-muted-foreground">
          <span>Needs review</span>
          <AlertTriangle className="size-4 text-amber-600" aria-hidden="true" />
        </div>
        <p className="mt-1.5 font-mono text-xl font-semibold text-foreground tabular-nums">
          {needsReviewCount}
        </p>
        <p className="mt-0.5 text-[11px] text-muted-foreground">
          Draft &amp; flagged records
        </p>
      </div>

      <div className="rounded-xl border border-border bg-card p-4">
        <div className="flex items-center justify-between text-xs text-muted-foreground">
          <span>Duplicate warnings</span>
          <Copy className="size-4 text-amber-600" aria-hidden="true" />
        </div>
        <p className="mt-1.5 font-mono text-xl font-semibold text-foreground tabular-nums">
          {pendingDuplicateCount}
        </p>
        <p className="mt-0.5 text-[11px] text-muted-foreground">
          Unresolved candidates
        </p>
      </div>

      <div className="rounded-xl border border-border bg-card p-4">
        <div className="flex items-center justify-between text-xs text-muted-foreground">
          <span>Rejected</span>
          <XCircle className="size-4 text-destructive" aria-hidden="true" />
        </div>
        <p className="mt-1.5 font-mono text-xl font-semibold text-foreground tabular-nums">
          {rejectedCount}
        </p>
        <p className="mt-0.5 text-[11px] text-muted-foreground">
          Excluded from totals
        </p>
      </div>
    </div>
  );
}
