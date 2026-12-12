import type { Metadata } from "next";
import Link from "next/link";
import {
  Archive,
  CheckCircle2,
  FileSpreadsheet,
  FileText,
  Plus,
} from "lucide-react";
import { APP_CONFIG } from "@/constants/app";
import { requireAuthenticatedUser } from "@/lib/auth/require-user";
import { getCurrentUserProfile } from "@/lib/auth/get-profile";
import { tryCreateSupabaseServerClient } from "@/lib/supabase/server";
import { getAvailableCurrencies } from "@/features/dashboard/services/dashboard.service";
import { PageHeader } from "@/components/shared/page-header";
import { WorkspaceFilterBar } from "@/components/shared/workspace-filter-bar";
import { TablePagination } from "@/components/shared/table-pagination";
import { EmptyState } from "@/components/shared/empty-state";
import { ErrorState } from "@/components/shared/error-state";
import { FinancialAmount } from "@/components/shared/financial-amount";
import {
  StatusBadge,
  type ExpenseStatus,
} from "@/components/shared/status-badge";
import { buttonVariants } from "@/components/ui/button";

export const metadata: Metadata = {
  title: "Expense Reports",
  description:
    "Transform your verified expenses into professional, downloadable financial reports.",
};

const PAGE_SIZE = 15;

const REPORT_STATUS_OPTIONS = [
  { value: "draft", label: "Draft" },
  { value: "finalized", label: "Finalized" },
  { value: "archived", label: "Archived" },
];

function mapReportBadge(status: string): {
  badge: ExpenseStatus;
  label: string;
} {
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
  searchParams: Promise<{
    q?: string;
    status?: string;
    currency?: string;
    sort?: string;
    page?: string;
  }>;
}) {
  const user = await requireAuthenticatedUser(APP_CONFIG.routes.reports);
  const [params, profileData, supabase] = await Promise.all([
    searchParams,
    getCurrentUserProfile(),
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

  const preferredCurrency = profileData?.profile?.preferred_currency ?? "INR";
  const page = Math.max(1, Number.parseInt(params.page ?? "1", 10) || 1);
  const offset = (page - 1) * PAGE_SIZE;
  const searchQuery = params.q?.trim() ?? "";

  const activeStatus =
    params.status === "draft" ||
    params.status === "finalized" ||
    params.status === "archived"
      ? params.status
      : undefined;

  const activeCurrency =
    params.currency && /^[A-Z]{3}$/i.test(params.currency.trim())
      ? params.currency.trim().toUpperCase()
      : undefined;

  const [
    currencies,
    totalCountRes,
    draftCountRes,
    finalizedCountRes,
    archivedCountRes,
  ] = await Promise.all([
    getAvailableCurrencies(supabase, preferredCurrency),
    supabase
      .from("reports")
      .select("id", { count: "exact", head: true })
      .eq("user_id", user.id),
    supabase
      .from("reports")
      .select("id", { count: "exact", head: true })
      .eq("user_id", user.id)
      .eq("status", "draft"),
    supabase
      .from("reports")
      .select("id", { count: "exact", head: true })
      .eq("user_id", user.id)
      .eq("status", "finalized"),
    supabase
      .from("reports")
      .select("id", { count: "exact", head: true })
      .eq("user_id", user.id)
      .eq("status", "archived"),
  ]);

  let query = supabase
    .from("reports")
    .select(
      "id, report_name, report_number, period_start, period_end, currency, total_amount, expense_count, status, pdf_status, excel_status, csv_status, created_at"
    )
    .eq("user_id", user.id);

  if (activeStatus) query = query.eq("status", activeStatus);
  if (activeCurrency) query = query.eq("currency", activeCurrency);
  if (searchQuery) {
    const escaped = searchQuery.replace(/[%_,()]/g, "");
    if (escaped) {
      query = query.or(
        `report_name.ilike.%${escaped}%,report_number.ilike.%${escaped}%`
      );
    }
  }

  if (params.sort === "amount_desc") {
    query = query.order("total_amount", { ascending: false });
  } else if (params.sort === "amount_asc") {
    query = query.order("total_amount", { ascending: true });
  } else {
    query = query.order("created_at", { ascending: false });
  }

  const { data, error } = await query.range(offset, offset + PAGE_SIZE);
  const rows = (data ?? []).slice(0, PAGE_SIZE);
  const hasNextPage = (data?.length ?? 0) > PAGE_SIZE;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Expense reports"
        description="Transform your verified expenses into professional, downloadable financial reports."
        actions={
          <Link
            href="/reports/new"
            className={buttonVariants({ size: "sm" })}
          >
            <Plus className="mr-1.5 h-4 w-4" />
            Create Report
          </Link>
        }
      />

      {/* Summary Cards */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="rounded-xl border border-border bg-card p-4">
          <div className="flex items-center justify-between text-xs text-muted-foreground">
            <span>Total reports</span>
            <FileSpreadsheet className="size-4 text-muted-foreground" />
          </div>
          <p className="mt-1.5 font-mono text-xl font-semibold tabular-nums">
            {totalCountRes.count ?? 0}
          </p>
        </div>
        <div className="rounded-xl border border-border bg-card p-4">
          <div className="flex items-center justify-between text-xs text-muted-foreground">
            <span>Draft reports</span>
            <FileText className="size-4 text-amber-600" />
          </div>
          <p className="mt-1.5 font-mono text-xl font-semibold tabular-nums">
            {draftCountRes.count ?? 0}
          </p>
        </div>
        <div className="rounded-xl border border-border bg-card p-4">
          <div className="flex items-center justify-between text-xs text-muted-foreground">
            <span>Finalized</span>
            <CheckCircle2 className="size-4 text-primary" />
          </div>
          <p className="mt-1.5 font-mono text-xl font-semibold tabular-nums">
            {finalizedCountRes.count ?? 0}
          </p>
        </div>
        <div className="rounded-xl border border-border bg-card p-4">
          <div className="flex items-center justify-between text-xs text-muted-foreground">
            <span>Archived</span>
            <Archive className="size-4 text-muted-foreground" />
          </div>
          <p className="mt-1.5 font-mono text-xl font-semibold tabular-nums">
            {archivedCountRes.count ?? 0}
          </p>
        </div>
      </div>

      <WorkspaceFilterBar
        searchPlaceholder="Search report name or reference (LIQ-...)..."
        initialSearch={searchQuery}
        statusOptions={REPORT_STATUS_OPTIONS}
        initialStatus={activeStatus ?? "all"}
        currencyOptions={currencies}
        initialCurrency={activeCurrency ?? "all"}
      />

      {error ? (
        <ErrorState description="Unable to load expense reports right now." />
      ) : rows.length === 0 ? (
        <EmptyState
          icon={FileSpreadsheet}
          title="No expense reports yet"
          description="Compile verified expenses into a draft or finalized PDF, Excel, and CSV report."
          action={
            <Link href="/reports/new" className={buttonVariants({ size: "sm" })}>
              Create your first report
            </Link>
          }
        />
      ) : (
        <div className="overflow-hidden rounded-xl border border-border bg-card shadow-2xs">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-left text-xs">
              <thead>
                <tr className="border-b border-border bg-muted/40 text-[11px] text-muted-foreground">
                  <th className="px-4 py-3 font-medium">Report</th>
                  <th className="px-4 py-3 font-medium">Reference</th>
                  <th className="px-4 py-3 font-medium">Period</th>
                  <th className="px-4 py-3 text-right font-medium">Expenses</th>
                  <th className="px-4 py-3 text-right font-medium">Total</th>
                  <th className="px-4 py-3 font-medium">Exports</th>
                  <th className="px-4 py-3 text-right font-medium">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {rows.map((report) => {
                  const badge = mapReportBadge(report.status);
                  const period =
                    report.period_start && report.period_end
                      ? `${report.period_start} → ${report.period_end}`
                      : "Manual selection";

                  return (
                    <tr key={report.id} className="hover:bg-muted/20">
                      <td className="px-4 py-3 font-medium text-foreground">
                        <Link
                          href={`/reports/${report.id}`}
                          className="hover:underline"
                        >
                          {report.report_name}
                        </Link>
                      </td>
                      <td className="px-4 py-3 font-mono text-muted-foreground">
                        {report.report_number}
                      </td>
                      <td className="px-4 py-3 text-muted-foreground">
                        {period}
                      </td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums">
                        {report.expense_count}
                      </td>
                      <td className="px-4 py-3 text-right font-mono font-semibold tabular-nums">
                        <FinancialAmount
                          amount={Number(report.total_amount)}
                          currency={report.currency}
                        />
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-1 text-[10px]">
                          {report.pdf_status === "generated" && (
                            <span className="rounded bg-emerald-50 px-1.5 py-0.5 font-medium text-emerald-700">
                              PDF
                            </span>
                          )}
                          {report.excel_status === "generated" && (
                            <span className="rounded bg-emerald-50 px-1.5 py-0.5 font-medium text-emerald-700">
                              XLSX
                            </span>
                          )}
                          {report.csv_status === "generated" && (
                            <span className="rounded bg-emerald-50 px-1.5 py-0.5 font-medium text-emerald-700">
                              CSV
                            </span>
                          )}
                          {report.pdf_status !== "generated" &&
                            report.excel_status !== "generated" &&
                            report.csv_status !== "generated" && (
                              <span className="text-muted-foreground">
                                {report.status === "draft"
                                  ? "Preview"
                                  : "Ready"}
                              </span>
                            )}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <StatusBadge status={badge.badge} />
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
            searchParams={params}
          />
        </div>
      )}
    </div>
  );
}
