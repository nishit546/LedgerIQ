import Link from "next/link";
import { ArrowRight, Tags } from "lucide-react";
import { APP_CONFIG } from "@/constants/app";
import { EmptyState } from "@/components/shared/empty-state";
import { ErrorState } from "@/components/shared/error-state";
import { FinancialAmount } from "@/components/shared/financial-amount";
import type {
  CategoryBreakdownResult,
  SafeSectionResult,
} from "@/features/dashboard/types/dashboard.types";

interface CategoryBreakdownProps {
  breakdown: SafeSectionResult<CategoryBreakdownResult>;
  currency: string;
}

export function CategoryBreakdown({
  breakdown,
  currency,
}: CategoryBreakdownProps) {
  const result = breakdown.data;

  return (
    <section className="rounded-xl border border-border bg-card p-5 shadow-2xs">
      <div className="mb-4 flex items-center justify-between gap-2">
        <div>
          <h2 className="text-sm font-semibold text-foreground">
            Category Breakdown
          </h2>
          <p className="text-xs text-muted-foreground">
            Verified spend by category ({currency})
          </p>
        </div>
        <Link
          href={APP_CONFIG.routes.analytics}
          className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
        >
          Analytics
          <ArrowRight className="size-3" aria-hidden="true" />
        </Link>
      </div>

      {breakdown.error || !result ? (
        <ErrorState
          description={breakdown.error ?? "Category breakdown unavailable."}
        />
      ) : result.items.length === 0 ? (
        <EmptyState
          icon={Tags}
          title="No categorized spend yet"
          description="Verify expenses to inspect category distribution."
          className="py-10"
        />
      ) : (
        <div className="space-y-3.5">
          {result.hasNegativeValues ? (
            <p className="rounded-md border border-border bg-background px-3 py-2 text-[11px] text-muted-foreground">
              Percentage shares are omitted because this period includes
              negative refund/credit amounts.
            </p>
          ) : null}

          {result.items.slice(0, 6).map((item) => (
            <div key={item.categoryName} className="space-y-1.5">
              <div className="flex items-center justify-between gap-2 text-xs">
                <div className="flex min-w-0 items-center gap-2">
                  <span
                    aria-hidden="true"
                    className="size-2.5 shrink-0 rounded-full"
                    style={{ backgroundColor: item.categoryColor }}
                  />
                  <span className="truncate font-medium text-foreground">
                    {item.categoryName}
                  </span>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <FinancialAmount
                    amount={item.amount}
                    currency={currency}
                    className="text-xs text-foreground"
                  />
                  {item.percentage !== null ? (
                    <span className="w-11 text-right font-mono text-[11px] text-muted-foreground tabular-nums">
                      {item.percentage.toFixed(0)}%
                    </span>
                  ) : null}
                </div>
              </div>

              {item.percentage !== null ? (
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
                  <div
                    className="h-full rounded-full"
                    style={{
                      width: `${Math.min(100, Math.max(2, item.percentage))}%`,
                      backgroundColor: item.categoryColor,
                    }}
                  />
                </div>
              ) : null}
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
