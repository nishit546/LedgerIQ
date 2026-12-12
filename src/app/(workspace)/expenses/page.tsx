import type { Metadata } from "next";
import { Wallet } from "lucide-react";
import { APP_CONFIG } from "@/constants/app";
import { requireAuthenticatedUser } from "@/lib/auth/require-user";
import { getCurrentUserProfile } from "@/lib/auth/get-profile";
import { tryCreateSupabaseServerClient } from "@/lib/supabase/server";
import { expenseStatusSchema } from "@/lib/validations/expense.schema";
import { currencyCodeSchema } from "@/lib/validations/common.schema";
import { listCategories } from "@/services/categories.service";
import { getAvailableCurrencies } from "@/features/dashboard/services/dashboard.service";
import { PageHeader } from "@/components/shared/page-header";
import { WorkspaceFilterBar } from "@/components/shared/workspace-filter-bar";
import { TablePagination } from "@/components/shared/table-pagination";
import { EmptyState } from "@/components/shared/empty-state";
import { ErrorState } from "@/components/shared/error-state";
import { FinancialAmount } from "@/components/shared/financial-amount";
import { StatusBadge, type ExpenseStatus } from "@/components/shared/status-badge";

export const metadata: Metadata = {
  title: "Expenses",
  description: "Browse extracted and verified expense records.",
};

const PAGE_SIZE = 15;

const EXPENSE_STATUS_OPTIONS = [
  { value: "draft", label: "Draft" },
  { value: "needs_review", label: "Needs review" },
  { value: "verified", label: "Verified" },
  { value: "rejected", label: "Rejected" },
];

function mapExpenseBadge(status: string): { badge: ExpenseStatus; label: string } {
  switch (status) {
    case "verified":
      return { badge: "verified", label: "Verified" };
    case "needs_review":
      return { badge: "needs_review", label: "Needs review" };
    case "rejected":
      return { badge: "flagged", label: "Rejected" };
    default:
      return { badge: "pending", label: "Draft" };
  }
}

export default async function ExpensesPage({
  searchParams,
}: {
  searchParams: Promise<{
    q?: string;
    status?: string;
    category?: string;
    currency?: string;
    page?: string;
  }>;
}) {
  await requireAuthenticatedUser(APP_CONFIG.routes.expenses);
  const [params, profileData, supabase] = await Promise.all([
    searchParams,
    getCurrentUserProfile(),
    tryCreateSupabaseServerClient(),
  ]);

  if (!supabase) {
    return (
      <ErrorState
        title="Database connection not configured"
        description="Configure Supabase environment variables to view your expenses."
      />
    );
  }

  const preferredCurrency = profileData?.profile?.preferred_currency ?? "INR";
  const page = Math.max(1, Number.parseInt(params.page ?? "1", 10) || 1);
  const offset = (page - 1) * PAGE_SIZE;
  const searchQuery = params.q?.trim() ?? "";

  const parsedStatus = expenseStatusSchema.safeParse(params.status);
  const activeStatus = parsedStatus.success ? parsedStatus.data : undefined;

  const parsedCurrency = currencyCodeSchema.safeParse(params.currency);
  const activeCurrency = parsedCurrency.success ? parsedCurrency.data : undefined;

  const activeCategory =
    params.category && /^[0-9a-f-]{36}$/i.test(params.category)
      ? params.category
      : undefined;

  const [categories, currencies] = await Promise.all([
    listCategories(supabase),
    getAvailableCurrencies(supabase, preferredCurrency),
  ]);

  let query = supabase
    .from("expenses")
    .select(
      "id, merchant_name, transaction_date, currency, total_amount, status, categories(name)",
      { count: "exact" }
    )
    .order("transaction_date", { ascending: false, nullsFirst: false })
    .order("created_at", { ascending: false })
    .range(offset, offset + PAGE_SIZE);

  if (activeStatus) query = query.eq("status", activeStatus);
  if (activeCategory) query = query.eq("category_id", activeCategory);
  if (activeCurrency) query = query.eq("currency", activeCurrency);
  if (searchQuery) query = query.ilike("merchant_name", `%${searchQuery}%`);

  const { data, count, error } = await query;
  const rows = (data ?? []).slice(0, PAGE_SIZE);
  const hasNextPage = (data?.length ?? 0) > PAGE_SIZE;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Expenses"
        description="Review extracted expenses, filter by status or category, and inspect verified totals."
        badge={typeof count === "number" ? `${count} total` : undefined}
      />

      <WorkspaceFilterBar
        searchPlaceholder="Search by merchant..."
        initialSearch={searchQuery}
        statusOptions={EXPENSE_STATUS_OPTIONS}
        initialStatus={activeStatus ?? "all"}
        categoryOptions={categories.map((c) => ({ value: c.id, label: c.name }))}
        initialCategory={activeCategory ?? "all"}
        currencyOptions={currencies}
        initialCurrency={activeCurrency ?? "all"}
      />

      {error ? (
        <ErrorState description="Unable to load expense records right now." />
      ) : rows.length === 0 ? (
        <EmptyState
          icon={Wallet}
          title="No expenses found"
          description={
            searchQuery || activeStatus || activeCategory || activeCurrency
              ? "No expenses match your active filters."
              : "Expenses extracted from your receipts will appear here."
          }
        />
      ) : (
        <div className="overflow-hidden rounded-xl border border-border bg-card shadow-2xs">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[540px] text-left text-xs">
              <thead>
                <tr className="border-b border-border bg-muted/40 text-[11px] text-muted-foreground">
                  <th className="px-4 py-3 font-medium">Merchant</th>
                  <th className="px-4 py-3 font-medium">Category</th>
                  <th className="px-4 py-3 font-medium">Date</th>
                  <th className="px-4 py-3 text-right font-medium">Amount</th>
                  <th className="px-4 py-3 text-right font-medium">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {rows.map((item) => {
                  const cat = Array.isArray(item.categories)
                    ? item.categories[0]
                    : item.categories;
                  const badge = mapExpenseBadge(item.status);
                  return (
                    <tr key={item.id}>
                      <td className="px-4 py-3 font-medium text-foreground">
                        {item.merchant_name || "Unknown merchant"}
                      </td>
                      <td className="px-4 py-3 text-muted-foreground">
                        {cat?.name ?? "Uncategorized"}
                      </td>
                      <td className="px-4 py-3 font-mono text-muted-foreground">
                        {item.transaction_date || "Missing"}
                      </td>
                      <td className="px-4 py-3 text-right text-foreground">
                        {item.total_amount !== null && item.currency ? (
                          <FinancialAmount
                            amount={Number(item.total_amount)}
                            currency={item.currency}
                          />
                        ) : item.total_amount !== null ? (
                          <span className="font-mono tabular-nums">
                            {Number(item.total_amount).toFixed(2)} (No currency)
                          </span>
                        ) : (
                          <span className="text-muted-foreground">
                            Unavailable
                          </span>
                        )}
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
            basePath={APP_CONFIG.routes.expenses}
            page={page}
            pageSize={PAGE_SIZE}
            hasNextPage={hasNextPage}
            searchParams={{
              q: searchQuery || undefined,
              status: activeStatus,
              category: activeCategory,
              currency: activeCurrency,
            }}
          />
        </div>
      )}
    </div>
  );
}
