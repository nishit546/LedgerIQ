import Link from "next/link";
import { ArrowRight, FileSpreadsheet } from "lucide-react";
import { APP_CONFIG } from "@/constants/app";
import { EmptyState } from "@/components/shared/empty-state";
import { ErrorState } from "@/components/shared/error-state";
import { FinancialAmount } from "@/components/shared/financial-amount";
import { StatusBadge, type ExpenseStatus } from "@/components/shared/status-badge";
import type {
  DashboardReportItem,
  SafeSectionResult,
} from "@/features/dashboard/types/dashboard.types";

function mapReportStatus(
  status: DashboardReportItem["status"]
): { badge: ExpenseStatus; label: string } {
  switch (status) {
    case "finalized":
      return { badge: "verified", label: "Finalized" };
    case "archived":
      return { badge: "pending", label: "Archived" };
    case "draft":
    default:
      return { badge: "needs_review", label: "Draft" };
  }
}

export function RecentReports({
  reports,
}: {
  reports: SafeSectionResult<DashboardReportItem[]>;
}) {
  const items = reports.data ?? [];

  return (
    <section className="rounded-xl border border-border bg-card p-5 shadow-2xs">
      <div className="mb-4 flex items-center justify-between gap-2">
        <div>
          <h2 className="text-sm font-semibold text-foreground">
            Recent Reports
          </h2>
          <p className="text-xs text-muted-foreground">
            Draft and finalized expense reports
          </p>
        </div>
        <Link
          href={APP_CONFIG.routes.reports}
          className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
        >
          View all reports
          <ArrowRight className="size-3" aria-hidden="true" />
        </Link>
      </div>

      {reports.error ? (
        <ErrorState description={reports.error} />
      ) : items.length === 0 ? (
        <EmptyState
          icon={FileSpreadsheet}
          title="No expense reports yet"
          description="Verified expenses can be grouped into structured reports in Phase 09."
          className="py-8"
        />
      ) : (
        <div className="divide-y divide-border">
          {items.map((report) => {
            const badge = mapReportStatus(report.status);
            const period =
              report.periodStart && report.periodEnd
                ? `${report.periodStart} → ${report.periodEnd}`
                : report.reportNumber;

            return (
              <div
                key={report.id}
                className="flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0"
              >
                <div className="min-w-0">
                  <p className="truncate text-xs font-medium text-foreground">
                    {report.reportName}
                  </p>
                  <p className="mt-0.5 font-mono text-[11px] text-muted-foreground">
                    {period} · {report.expenseCount}{" "}
                    {report.expenseCount === 1 ? "item" : "items"}
                  </p>
                </div>
                <div className="flex shrink-0 flex-col items-end gap-1">
                  <FinancialAmount
                    amount={report.totalAmount}
                    currency={report.currency}
                    className="text-xs text-foreground"
                  />
                  <StatusBadge
                    status={badge.badge}
                    labelOverride={badge.label}
                  />
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
