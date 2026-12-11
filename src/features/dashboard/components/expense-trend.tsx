import { BarChart3 } from "lucide-react";
import { EmptyState } from "@/components/shared/empty-state";
import { ErrorState } from "@/components/shared/error-state";
import { ExpenseTrendChart } from "@/features/dashboard/components/expense-trend-chart";
import type {
  ExpenseTrendPoint,
  SafeSectionResult,
} from "@/features/dashboard/types/dashboard.types";

interface ExpenseTrendProps {
  trend: SafeSectionResult<ExpenseTrendPoint[]>;
  currency: string;
  rangeLabel: string;
}

export function ExpenseTrend({
  trend,
  currency,
  rangeLabel,
}: ExpenseTrendProps) {
  const points = trend.data ?? [];
  const hasAnyData = points.some((p) => p.count > 0 || p.amount !== 0);

  return (
    <section className="rounded-xl border border-border bg-card p-5 shadow-2xs">
      <div className="mb-4 flex items-center justify-between gap-2">
        <div>
          <h2 className="text-sm font-semibold text-foreground">
            Verified Expense Trend
          </h2>
          <p className="text-xs text-muted-foreground">
            {rangeLabel} · {currency}
          </p>
        </div>
      </div>

      {trend.error ? (
        <ErrorState description={trend.error} />
      ) : !hasAnyData ? (
        <EmptyState
          icon={BarChart3}
          title="No verified expenses in this period"
          description="Verified expenses matching your selected date range and currency will appear here."
          className="py-10"
        />
      ) : (
        <ExpenseTrendChart data={points} currency={currency} />
      )}
    </section>
  );
}
