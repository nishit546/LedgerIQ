import Link from "next/link";
import {
  AlertTriangle,
  CheckCircle2,
  FileSpreadsheet,
  Receipt,
} from "lucide-react";
import { APP_CONFIG } from "@/constants/app";
import { FinancialAmount } from "@/components/shared/financial-amount";
import type {
  DashboardSummary,
  SafeSectionResult,
} from "@/features/dashboard/types/dashboard.types";

interface OverviewCardsProps {
  summary: SafeSectionResult<DashboardSummary>;
  currency: string;
  rangeLabel: string;
}

export function OverviewCards({
  summary,
  currency,
  rangeLabel,
}: OverviewCardsProps) {
  const data = summary.data;
  const unavailable = Boolean(summary.error || !data);

  const cards = [
    {
      label: "Verified expenses",
      href: `${APP_CONFIG.routes.expenses}?status=verified&currency=${encodeURIComponent(currency)}`,
      icon: CheckCircle2,
      value: unavailable ? (
        <span className="text-base font-medium text-muted-foreground">
          Unavailable
        </span>
      ) : (
        <FinancialAmount
          amount={data!.verifiedTotal}
          currency={currency}
          className="text-2xl font-semibold text-foreground"
        />
      ),
      hint: unavailable
        ? "Database query failed"
        : `${data!.verifiedCount} verified · ${rangeLabel}`,
    },
    {
      label: "Total receipts",
      href: APP_CONFIG.routes.receipts,
      icon: Receipt,
      value: unavailable ? (
        <span className="text-base font-medium text-muted-foreground">
          Unavailable
        </span>
      ) : (
        <span className="tabular-nums text-2xl font-semibold text-foreground">
          {data!.totalReceipts}
        </span>
      ),
      hint: unavailable ? "Database query failed" : `Uploaded · ${rangeLabel}`,
    },
    {
      label: "Needs review",
      href: `${APP_CONFIG.routes.expenses}?status=needs_review`,
      icon: AlertTriangle,
      value: unavailable ? (
        <span className="text-base font-medium text-muted-foreground">
          Unavailable
        </span>
      ) : (
        <span className="tabular-nums text-2xl font-semibold text-foreground">
          {data!.needsReviewCount}
        </span>
      ),
      hint: unavailable
        ? "Database query failed"
        : "Draft or flagged expenses",
    },
    {
      label: "Generated reports",
      href: APP_CONFIG.routes.reports,
      icon: FileSpreadsheet,
      value: unavailable ? (
        <span className="text-base font-medium text-muted-foreground">
          Unavailable
        </span>
      ) : (
        <span className="tabular-nums text-2xl font-semibold text-foreground">
          {data!.finalizedReports}
        </span>
      ),
      hint: unavailable
        ? "Database query failed"
        : `Finalized · ${rangeLabel}`,
    },
  ] as const;

  return (
    <section aria-label="Financial overview">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {cards.map((card) => {
          const Icon = card.icon;
          return (
            <Link
              key={card.label}
              href={card.href}
              className="group rounded-xl border border-border bg-card p-5 shadow-2xs transition-colors hover:border-slate-300 hover:bg-muted/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-muted-foreground">
                  {card.label}
                </span>
                <Icon
                  className="size-4 text-muted-foreground transition-colors group-hover:text-primary"
                  aria-hidden="true"
                />
              </div>
              <div className="mt-2.5">{card.value}</div>
              <p className="mt-1.5 text-xs text-muted-foreground">{card.hint}</p>
            </Link>
          );
        })}
      </div>
    </section>
  );
}
