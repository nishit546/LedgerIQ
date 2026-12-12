import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { APP_CONFIG } from "@/constants/app";
import { requireAuthenticatedUser } from "@/lib/auth/require-user";
import { getCurrentUserProfile } from "@/lib/auth/get-profile";
import { tryCreateSupabaseServerClient } from "@/lib/supabase/server";
import { getAvailableCurrencies } from "@/features/dashboard/services/dashboard.service";
import { PageHeader } from "@/components/shared/page-header";
import { ErrorState } from "@/components/shared/error-state";
import { buttonVariants } from "@/components/ui/button";
import {
  ReportBuilder,
  type BuilderVerifiedExpense,
} from "@/features/reports/components/report-builder";

export const metadata: Metadata = {
  title: "Create Expense Report",
  description: "Select verified expenses and configure a new expense report.",
};

export default async function NewReportPage({
  searchParams,
}: {
  searchParams: Promise<{ expenseIds?: string }>;
}) {
  const user = await requireAuthenticatedUser(`${APP_CONFIG.routes.reports}/new`);
  const [params, profileData, supabase] = await Promise.all([
    searchParams,
    getCurrentUserProfile(),
    tryCreateSupabaseServerClient(),
  ]);

  if (!supabase) {
    return (
      <ErrorState
        title="Database connection not configured"
        description="Configure Supabase environment variables to create reports."
      />
    );
  }

  const preferredCurrency = profileData?.profile?.preferred_currency ?? "INR";
  const ownerInfo = {
    name:
      profileData?.profile?.full_name?.trim() ||
      user.email ||
      "LedgerIQ User",
    email: user.email ?? null,
  };

  const preselectedIds = (params.expenseIds ?? "")
    .split(",")
    .map((s) => s.trim())
    .filter((s) => /^[0-9a-f-]{36}$/i.test(s));

  const [currencies, expensesRes, priorReportsRes] = await Promise.all([
    getAvailableCurrencies(supabase, preferredCurrency),
    supabase
      .from("expenses")
      .select(
        "id, receipt_id, merchant_name, transaction_date, receipt_number, category_id, payment_method, description, notes, currency, subtotal, tax_amount, discount_amount, total_amount, verified_at, categories(name), receipts(original_filename, page_count)"
      )
      .eq("user_id", user.id)
      .eq("status", "verified")
      .order("transaction_date", { ascending: false })
      .limit(500),
    supabase
      .from("report_items")
      .select("expense_id, reports!inner(report_number, status)")
      .eq("user_id", user.id),
  ]);

  const priorMap = new Map<string, string[]>();
  for (const row of priorReportsRes.data ?? []) {
    const rel = row.reports as
      | { report_number?: string; status?: string }
      | Array<{ report_number?: string; status?: string }>
      | null;
    const info = Array.isArray(rel) ? rel[0] : rel;
    if (info?.status === "finalized" && info.report_number) {
      const list = priorMap.get(row.expense_id) ?? [];
      list.push(info.report_number);
      priorMap.set(row.expense_id, list);
    }
  }

  const verifiedExpenses: BuilderVerifiedExpense[] = (
    expensesRes.data ?? []
  ).map((row) => {
    const catRel = row.categories as
      | { name?: string }
      | Array<{ name?: string }>
      | null;
    const categoryName = Array.isArray(catRel)
      ? catRel[0]?.name ?? "Uncategorized"
      : catRel?.name ?? "Uncategorized";

    const recRel = row.receipts as
      | { original_filename?: string; page_count?: number | null }
      | Array<{ original_filename?: string; page_count?: number | null }>
      | null;
    const recInfo = Array.isArray(recRel) ? recRel[0] : recRel;

    return {
      id: row.id,
      receiptId: row.receipt_id,
      receiptFilename: recInfo?.original_filename ?? null,
      receiptPageCount: recInfo?.page_count ?? null,
      merchantName: row.merchant_name || "Unknown Merchant",
      transactionDate: row.transaction_date || "",
      receiptNumber: row.receipt_number,
      categoryId: row.category_id,
      categoryName,
      paymentMethod: row.payment_method,
      description: row.description,
      notes: row.notes,
      currency: row.currency ?? preferredCurrency,
      subtotal: row.subtotal !== null ? Number(row.subtotal) : null,
      taxAmount: row.tax_amount !== null ? Number(row.tax_amount) : null,
      discountAmount:
        row.discount_amount !== null ? Number(row.discount_amount) : null,
      totalAmount: Number(row.total_amount ?? 0),
      verifiedAt: row.verified_at,
      previouslyReportedIn: priorMap.get(row.id) ?? [],
    };
  });

  // If preselected expenses share a currency, default to that currency
  let defaultCurrency = preferredCurrency;
  if (preselectedIds.length > 0) {
    const firstMatch = verifiedExpenses.find((e) =>
      preselectedIds.includes(e.id)
    );
    if (firstMatch) defaultCurrency = firstMatch.currency;
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Create Expense Report"
        description="Select verified expenses, configure sections, preview totals, and export."
        actions={
          <Link
            href={APP_CONFIG.routes.reports}
            className={buttonVariants({ variant: "outline", size: "sm" })}
          >
            <ArrowLeft className="mr-1.5 h-4 w-4" />
            Back to Reports
          </Link>
        }
      />

      <ReportBuilder
        verifiedExpenses={verifiedExpenses}
        availableCurrencies={currencies}
        defaultCurrency={defaultCurrency}
        ownerInfo={ownerInfo}
        preselectedIds={preselectedIds}
      />
    </div>
  );
}
