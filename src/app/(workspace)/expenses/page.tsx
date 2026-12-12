import type { Metadata } from "next";
import Link from "next/link";
import { Copy, Plus } from "lucide-react";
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
import { ErrorState } from "@/components/shared/error-state";
import { buttonVariants } from "@/components/ui/button";
import { ExpenseSummary } from "@/features/expenses/components/expense-summary";
import {
  ExpenseTable,
  type ExpenseTableRow,
} from "@/features/expenses/components/expense-table";

export const metadata: Metadata = {
  title: "Expenses",
  description: "Review, organize and verify your financial records.",
};

const PAGE_SIZE = 15;

const EXPENSE_STATUS_OPTIONS = [
  { value: "needs_review", label: "Needs review" },
  { value: "verified", label: "Verified" },
  { value: "draft", label: "Draft" },
  { value: "rejected", label: "Rejected" },
];

function buildTabHref(
  current: Record<string, string | undefined>,
  overrides: Record<string, string | undefined>
): string {
  const next = new URLSearchParams();
  const merged = { ...current, ...overrides, page: undefined };
  for (const [k, v] of Object.entries(merged)) {
    if (v) next.set(k, v);
  }
  const qs = next.toString();
  return qs ? `${APP_CONFIG.routes.expenses}?${qs}` : APP_CONFIG.routes.expenses;
}

export default async function ExpensesPage({
  searchParams,
}: {
  searchParams: Promise<{
    q?: string;
    status?: string;
    category?: string;
    currency?: string;
    duplicates?: string;
    sort?: string;
    page?: string;
  }>;
}) {
  const user = await requireAuthenticatedUser(APP_CONFIG.routes.expenses);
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
  const summaryCurrency = activeCurrency ?? preferredCurrency;

  const activeCategory =
    params.category && /^[0-9a-f-]{36}$/i.test(params.category)
      ? params.category
      : undefined;

  const duplicatesOnly = params.duplicates === "1";

  const [categories, currencies] = await Promise.all([
    listCategories(supabase),
    getAvailableCurrencies(supabase, preferredCurrency),
  ]);

  // Fetch summary counts & pending duplicate expense IDs in parallel
  const [
    allCountRes,
    needsReviewCountRes,
    verifiedCountRes,
    draftCountRes,
    rejectedCountRes,
    verifiedAmountsRes,
    pendingDupesRes,
  ] = await Promise.all([
    supabase
      .from("expenses")
      .select("id", { count: "exact", head: true })
      .eq("user_id", user.id),
    supabase
      .from("expenses")
      .select("id", { count: "exact", head: true })
      .eq("user_id", user.id)
      .eq("status", "needs_review"),
    supabase
      .from("expenses")
      .select("id", { count: "exact", head: true })
      .eq("user_id", user.id)
      .eq("status", "verified"),
    supabase
      .from("expenses")
      .select("id", { count: "exact", head: true })
      .eq("user_id", user.id)
      .eq("status", "draft"),
    supabase
      .from("expenses")
      .select("id", { count: "exact", head: true })
      .eq("user_id", user.id)
      .eq("status", "rejected"),
    supabase
      .from("expenses")
      .select("total_amount")
      .eq("user_id", user.id)
      .eq("status", "verified")
      .eq("currency", summaryCurrency),
    supabase
      .from("expense_duplicate_candidates")
      .select("expense_id, candidate_expense_id")
      .eq("user_id", user.id)
      .eq("status", "pending_review"),
  ]);

  const verifiedTotal = (verifiedAmountsRes.data ?? []).reduce(
    (sum, row) => sum + (Number(row.total_amount) || 0),
    0
  );

  const pendingDuplicateCountsByExpense = new Map<string, number>();
  for (const row of pendingDupesRes.data ?? []) {
    pendingDuplicateCountsByExpense.set(
      row.expense_id,
      (pendingDuplicateCountsByExpense.get(row.expense_id) ?? 0) + 1
    );
    pendingDuplicateCountsByExpense.set(
      row.candidate_expense_id,
      (pendingDuplicateCountsByExpense.get(row.candidate_expense_id) ?? 0) + 1
    );
  }
  const duplicateExpenseIds = Array.from(pendingDuplicateCountsByExpense.keys());

  // Build main table query
  let query = supabase
    .from("expenses")
    .select(
      "id, receipt_id, merchant_name, transaction_date, currency, total_amount, payment_method, status, source, validation_flags, categories(name)"
    )
    .eq("user_id", user.id);

  if (params.sort === "amount_desc") {
    query = query.order("total_amount", { ascending: false, nullsFirst: false });
  } else if (params.sort === "amount_asc") {
    query = query.order("total_amount", { ascending: true, nullsFirst: false });
  } else {
    query = query
      .order("transaction_date", { ascending: false, nullsFirst: false })
      .order("created_at", { ascending: false });
  }

  if (activeStatus) {
    query = query.eq("status", activeStatus);
  }
  if (activeCategory) {
    query = query.eq("category_id", activeCategory);
  }
  if (activeCurrency) {
    query = query.eq("currency", activeCurrency);
  }
  if (searchQuery) {
    const escaped = searchQuery.replace(/[%_,()]/g, "");
    if (escaped) {
      query = query.or(
        `merchant_name.ilike.%${escaped}%,receipt_number.ilike.%${escaped}%,description.ilike.%${escaped}%`
      );
    }
  }
  if (duplicatesOnly) {
    if (duplicateExpenseIds.length === 0) {
      // No pending duplicates — force empty result set cleanly
      query = query.in("id", ["00000000-0000-0000-0000-000000000000"]);
    } else {
      query = query.in("id", duplicateExpenseIds);
    }
  }

  const { data: rowsData, error: rowsError } = await query.range(
    offset,
    offset + PAGE_SIZE
  );

  if (rowsError) {
    return (
      <ErrorState
        title="Unable to load expenses"
        description={rowsError.message}
      />
    );
  }

  const rawRows = rowsData ?? [];
  const hasNextPage = rawRows.length > PAGE_SIZE;
  const pageRows = rawRows.slice(0, PAGE_SIZE);

  const expenses: ExpenseTableRow[] = pageRows.map((row) => {
    const catRelation = row.categories as
      | { name?: string }
      | Array<{ name?: string }>
      | null;
    const categoryName = Array.isArray(catRelation)
      ? catRelation[0]?.name ?? "Uncategorized"
      : catRelation?.name ?? "Uncategorized";

    const flagCount = Array.isArray(row.validation_flags)
      ? row.validation_flags.length
      : 0;
    const dupeCount = pendingDuplicateCountsByExpense.get(row.id) ?? 0;

    return {
      id: row.id,
      receipt_id: row.receipt_id,
      merchant_name: row.merchant_name,
      transaction_date: row.transaction_date,
      currency: row.currency,
      total_amount: row.total_amount !== null ? Number(row.total_amount) : null,
      payment_method: row.payment_method,
      status: row.status,
      source: row.source,
      category_name: categoryName,
      warning_count: flagCount + dupeCount,
    };
  });

  const tabs = [
    {
      key: "all",
      label: "All expenses",
      count: allCountRes.count ?? 0,
      href: buildTabHref(params, { status: undefined, duplicates: undefined }),
      active: !activeStatus && !duplicatesOnly,
    },
    {
      key: "needs_review",
      label: "Needs review",
      count: needsReviewCountRes.count ?? 0,
      href: buildTabHref(params, { status: "needs_review", duplicates: undefined }),
      active: activeStatus === "needs_review" && !duplicatesOnly,
    },
    {
      key: "verified",
      label: "Verified",
      count: verifiedCountRes.count ?? 0,
      href: buildTabHref(params, { status: "verified", duplicates: undefined }),
      active: activeStatus === "verified" && !duplicatesOnly,
    },
    {
      key: "draft",
      label: "Drafts",
      count: draftCountRes.count ?? 0,
      href: buildTabHref(params, { status: "draft", duplicates: undefined }),
      active: activeStatus === "draft" && !duplicatesOnly,
    },
    {
      key: "rejected",
      label: "Rejected",
      count: rejectedCountRes.count ?? 0,
      href: buildTabHref(params, { status: "rejected", duplicates: undefined }),
      active: activeStatus === "rejected" && !duplicatesOnly,
    },
  ];

  const hasActiveFilters = Boolean(
    searchQuery || activeStatus || activeCategory || activeCurrency || duplicatesOnly
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title="Expenses"
        description="Review, organize and verify your financial records."
        actions={
          <Link href="/expenses/new" className={buttonVariants({ size: "sm" })}>
            <Plus className="mr-1.5 h-4 w-4" />
            New Expense
          </Link>
        }
      />

      <ExpenseSummary
        currency={summaryCurrency}
        verifiedTotal={verifiedTotal}
        verifiedCount={verifiedCountRes.count ?? 0}
        needsReviewCount={needsReviewCountRes.count ?? 0}
        pendingDuplicateCount={(pendingDupesRes.data ?? []).length}
        rejectedCount={rejectedCountRes.count ?? 0}
      />

      {/* Status Tabs & Duplicate Queue Filter */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {tabs.map((tab) => (
            <Link
              key={tab.key}
              href={tab.href}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                tab.active
                  ? "bg-primary text-primary-foreground"
                  : "bg-muted/60 text-muted-foreground hover:bg-muted hover:text-foreground"
              }`}
            >
              <span>{tab.label}</span>
              <span
                className={`rounded-full px-1.5 py-0.5 text-[10px] tabular-nums ${
                  tab.active
                    ? "bg-primary-foreground/20 text-primary-foreground"
                    : "bg-background text-foreground"
                }`}
              >
                {tab.count}
              </span>
            </Link>
          ))}
        </div>

        <Link
          href={buildTabHref(params, {
            duplicates: duplicatesOnly ? undefined : "1",
            status: undefined,
          })}
          className={`inline-flex items-center gap-1.5 rounded-md border px-3 py-1.5 text-xs font-medium transition-colors ${
            duplicatesOnly
              ? "border-amber-400 bg-amber-50 text-amber-900"
              : "border-border bg-card text-muted-foreground hover:text-foreground"
          }`}
        >
          <Copy className="h-3.5 w-3.5" />
          Duplicate warnings ({duplicateExpenseIds.length})
        </Link>
      </div>

      <WorkspaceFilterBar
        searchPlaceholder="Search merchant, receipt #, or description..."
        initialSearch={searchQuery}
        statusOptions={EXPENSE_STATUS_OPTIONS}
        initialStatus={activeStatus ?? "all"}
        categoryOptions={categories.map((c) => ({ value: c.id, label: c.name }))}
        initialCategory={activeCategory ?? "all"}
        currencyOptions={currencies}
        initialCurrency={activeCurrency ?? "all"}
      />

      <ExpenseTable
        expenses={expenses}
        categories={categories}
        page={page}
        pageSize={PAGE_SIZE}
        hasNextPage={hasNextPage}
        hasActiveFilters={hasActiveFilters}
        searchParams={params}
      />
    </div>
  );
}
