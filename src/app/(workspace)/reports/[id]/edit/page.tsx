import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { z } from "zod";
import { ArrowLeft } from "lucide-react";
import { APP_CONFIG } from "@/constants/app";
import { requireAuthenticatedUser } from "@/lib/auth/require-user";
import { getCurrentUserProfile } from "@/lib/auth/get-profile";
import { tryCreateSupabaseServerClient } from "@/lib/supabase/server";
import { getAvailableCurrencies } from "@/features/dashboard/services/dashboard.service";
import { getCanonicalReportForUser } from "@/features/reports/services/reports.service";
import { PageHeader } from "@/components/shared/page-header";
import { ErrorState } from "@/components/shared/error-state";
import { buttonVariants } from "@/components/ui/button";
import {
  ReportBuilder,
  type BuilderVerifiedExpense,
} from "@/features/reports/components/report-builder";

export const metadata: Metadata = {
  title: "Edit Draft Report",
  description: "Modify draft expense report details, expenses, and sections.",
};

export default async function EditDraftReportPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  if (!z.string().uuid().safeParse(id).success) {
    notFound();
  }

  const user = await requireAuthenticatedUser(
    `${APP_CONFIG.routes.reports}/${id}/edit`
  );
  const [profileData, supabase] = await Promise.all([
    getCurrentUserProfile(),
    tryCreateSupabaseServerClient(),
  ]);

  if (!supabase) {
    return (
      <ErrorState
        title="Database connection not configured"
        description="Configure Supabase environment variables to edit reports."
      />
    );
  }

  const loaded = await getCanonicalReportForUser(
    supabase,
    user.id,
    user.email ?? null,
    id
  );
  if (!loaded) {
    notFound();
  }

  if (loaded.report.status !== "draft") {
    redirect(`${APP_CONFIG.routes.reports}/${id}`);
  }

  const preferredCurrency = profileData?.profile?.preferred_currency ?? "INR";
  const ownerInfo = {
    name:
      profileData?.profile?.full_name?.trim() ||
      user.email ||
      "LedgerIQ User",
    email: user.email ?? null,
  };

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
      .select("expense_id, report_id, reports!inner(report_number, status)")
      .eq("user_id", user.id),
  ]);

  const priorMap = new Map<string, string[]>();
  for (const row of priorReportsRes.data ?? []) {
    if (row.report_id === id) continue;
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

  const { canonical } = loaded;

  return (
    <div className="space-y-6">
      <PageHeader
        title={`Edit Draft: ${canonical.reportNumber}`}
        description="Update report details, selected expenses, or configuration before finalizing."
        actions={
          <Link
            href={`${APP_CONFIG.routes.reports}/${id}`}
            className={buttonVariants({ variant: "outline", size: "sm" })}
          >
            <ArrowLeft className="mr-1.5 h-4 w-4" />
            Back to Report
          </Link>
        }
      />

      <ReportBuilder
        verifiedExpenses={verifiedExpenses}
        availableCurrencies={currencies}
        defaultCurrency={canonical.currency}
        ownerInfo={ownerInfo}
        initialDraft={{
          reportId: canonical.reportId,
          reportNumber: canonical.reportNumber,
          reportName: canonical.reportName,
          description: canonical.description ?? "",
          businessName: canonical.businessName ?? "",
          preparedFor: canonical.preparedFor ?? "",
          periodStart: canonical.periodStart ?? "",
          periodEnd: canonical.periodEnd ?? "",
          currency: canonical.currency,
          config: canonical.config,
          selectedExpenseIds: canonical.expenses.map((e) => e.expenseId),
        }}
      />
    </div>
  );
}
