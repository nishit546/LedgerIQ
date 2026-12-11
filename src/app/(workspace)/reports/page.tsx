import type { Metadata } from "next";
import { FileSpreadsheet } from "lucide-react";
import { APP_CONFIG } from "@/constants/app";
import { requireAuthenticatedUser } from "@/lib/auth/require-user";
import { tryCreateSupabaseServerClient } from "@/lib/supabase/server";
import { PageHeader } from "@/components/shared/page-header";
import { TablePagination } from "@/components/shared/table-pagination";
import { EmptyState } from "@/components/shared/empty-state";
import { ErrorState } from "@/components/shared/error-state";
import { FinancialAmount } from "@/components/shared/financial-amount";
import { StatusBadge, type ExpenseStatus } from "@/components/shared/status-badge";

export const metadata: Metadata = {
  title: "Reports",
  description: "Draft and finalized expense reports.",
};

const PAGE_SIZE = 15;

function mapReportBadge(status: string): { badge: ExpenseStatus; label: string } {
  switch (status) {
    case "finalized":
      return { badge: "verified", label: "Finalized" };
    case "archived":
      return { badge: "pending", label: "Archived" };
    default:
      return { badge: "needs_review", label: "Draft" };
  }
}

export default async function ReportsPage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string }>;
}) {
  await requireAuthenticatedUser(APP_CONFIG.routes.reports);
  const [params, supabase] = await Promise.all([
    searchParams,
    tryCreateSupabaseServerClient(),
  ]);

  if (!supabase) {
    return (
      <ErrorState
        title="Database connection not configured"
        description="Configure Supabase environment variables to view your reports."
      />
    );
  }

  const page = Math.max(1, Number.parseInt(params.page ?? "1", 10) || 1);
  const offset = (page - 1) * PAGE_SIZE;

  const { data, count, error } = await supabase
    .from("reports")
    .select(
      "id, report_name, report_number, period_start, period_end, currency, total_amount, expense_count, status",
      { count: "exact" }
    )
    .order("created_at", { ascending: false })
    .range(offset, offset + PAGE_SIZE);

  const rows = (data ?? []).slice(0, PAGE_SIZE);
  const hasNextPage = (data?.length ?? 0) > PAGE_SIZE;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Expense Reports"
        description="Structured reports compiled from verified expenses. PDF and Excel exports arrive in Phase 09."
        badge={typeof count === "number" ? `${count} total` : undefined}
      />

      {error ? (
        <ErrorState description="Unable to load expense reports right now." />
      ) : rows.length === 0 ? (
        <EmptyState
          icon={FileSpreadsheet}
          title="No expense reports yet"
          description="Once you verify extracted expenses, you will be able to compile and export PDF or Excel reports."
        />
      ) : (
        <div className="overflow-hidden rounded-xl border border-border bg-card shadow-2xs">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[560px] text-left text-xs">
              <thead>
                <tr className="border-b border-border bg-muted/40 text-[11px] text-muted-foreground">
                  <th className="px-4 py-3 font-medium">Report</th>
                  <th className="px-4 py-3 font-medium">Period</th>
                  <th className="px-4 py-3 text-right font-medium">Items</th>
                  <th className="px-4 py-3 text-right font-medium">Total</th>
                  <th className="px-4 py-3 text-right font-medium">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {rows.map((report) => {
                  const badge = mapReportBadge(report.status);
                  const period =
                    report.period_start && report.period_end
                      ? `${report.period_start} → ${report.period_end}`
                      : report.report_number;
                  return (
                    <tr key={report.id}>
                      <td className="px-4 py-3 font-medium text-foreground">
                        {report.report_name}
                      </td>
                      <td className="px-4 py-3 font-mono text-muted-foreground">
                        {period}
                      </td>
                      <td className="px-4 py-3 text-right font-mono text-foreground tabular-nums">
                        {report.expense_count}
                      </td>
                      <td className="px-4 py-3 text-right text-foreground">
                        <FinancialAmount
                          amount={Number(report.total_amount)}
                          currency={report.currency}
                        />
                      </td>
                      <td className="px-4 py-3 text-right">
                        <StatusBadge
                          status={badge.badge}
                          labelOverride={badge.label}
                        />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <TablePagination
            basePath={APP_CONFIG.routes.reports}
            page={page}
            pageSize={PAGE_SIZE}
            hasNextPage={hasNextPage}
          />
        </div>
      )}
    </div>
  );
}
