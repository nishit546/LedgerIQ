import "server-only";

import type { TypedSupabaseClient } from "@/lib/supabase/types";
import type { Json } from "@/types/database.types";
import { validateExpenseForVerification } from "@/features/expenses/utils/verification-validation";
import {
  DEFAULT_REPORT_CONFIG,
  type CanonicalReportData,
  type ReportConfig,
  type ReportExpenseSnapshot,
  type ReportLineItemSnapshot,
  type ReportStatus,
} from "../types/report.types";
import { buildCanonicalReportData } from "./report-calculation.service";

export interface ExpenseEligibilityIssue {
  expenseId: string;
  merchantName: string | null;
  reason: string;
}

export interface ExpenseEligibilityWarning {
  expenseId: string;
  merchantName: string | null;
  code: "PREVIOUSLY_REPORTED" | "OUTSIDE_PERIOD";
  message: string;
  existingReportNumbers?: string[];
}

export interface HydratedExpenseValidation {
  snapshots: ReportExpenseSnapshot[];
  ineligible: ExpenseEligibilityIssue[];
  warnings: ExpenseEligibilityWarning[];
}

export async function generateUniqueReportNumber(
  supabase: TypedSupabaseClient
): Promise<string> {
  const year = new Date().getUTCFullYear();
  const { data, error } = await supabase.rpc("generate_next_report_number", {
    p_year: year,
  });

  if (!error && typeof data === "string" && data.trim()) {
    return data.trim();
  }

  // Safe fallback if RPC is unavailable in an unmigrated environment
  const randomSuffix = Math.floor(1000 + Math.random() * 9000);
  return `LIQ-${year}-${randomSuffix}`;
}

function extractGstComponents(
  confidenceMetadata: Json | null
): { cgst: number | null; sgst: number | null; igst: number | null } | null {
  if (
    !confidenceMetadata ||
    typeof confidenceMetadata !== "object" ||
    Array.isArray(confidenceMetadata)
  ) {
    return null;
  }
  const obj = confidenceMetadata as Record<string, Json | undefined>;
  const gst = obj.gst_components;
  if (!gst || typeof gst !== "object" || Array.isArray(gst)) return null;
  const g = gst as Record<string, Json | undefined>;
  const toNum = (v: Json | undefined) =>
    typeof v === "number" && Number.isFinite(v) ? v : null;
  const cgst = toNum(g.cgst);
  const sgst = toNum(g.sgst);
  const igst = toNum(g.igst);
  if (cgst === null && sgst === null && igst === null) return null;
  return { cgst, sgst, igst };
}

export async function validateAndHydrateExpensesForReport(
  supabase: TypedSupabaseClient,
  userId: string,
  expenseIds: string[],
  options: {
    currency: string;
    periodStart?: string | null;
    periodEnd?: string | null;
    excludeReportId?: string;
  }
): Promise<HydratedExpenseValidation> {
  const uniqueIds = Array.from(new Set(expenseIds));
  const snapshots: ReportExpenseSnapshot[] = [];
  const ineligible: ExpenseEligibilityIssue[] = [];
  const warnings: ExpenseEligibilityWarning[] = [];

  if (uniqueIds.length === 0) {
    return { snapshots, ineligible, warnings };
  }

  const [expensesRes, itemsRes, dupesRes, priorReportsRes] = await Promise.all([
    supabase
      .from("expenses")
      .select(
        "id, receipt_id, merchant_name, transaction_date, receipt_number, category_id, payment_method, description, notes, currency, subtotal, tax_amount, discount_amount, total_amount, status, verified_at, confidence_metadata, categories(name), receipts(original_filename, page_count)"
      )
      .eq("user_id", userId)
      .in("id", uniqueIds),
    supabase
      .from("expense_items")
      .select(
        "id, expense_id, item_name, quantity, unit_price, tax_amount, total_price"
      )
      .eq("user_id", userId)
      .in("expense_id", uniqueIds)
      .order("sort_order", { ascending: true }),
    supabase
      .from("expense_duplicate_candidates")
      .select("expense_id, candidate_expense_id")
      .eq("user_id", userId)
      .eq("status", "pending_review")
      .or(
        `expense_id.in.(${uniqueIds.join(",")}),candidate_expense_id.in.(${uniqueIds.join(",")})`
      ),
    supabase
      .from("report_items")
      .select("expense_id, report_id, reports!inner(report_number, status)")
      .eq("user_id", userId)
      .in("expense_id", uniqueIds),
  ]);

  const expenseMap = new Map(
    (expensesRes.data ?? []).map((row) => [row.id, row])
  );

  const itemsByExpense = new Map<string, ReportLineItemSnapshot[]>();
  for (const item of itemsRes.data ?? []) {
    const arr = itemsByExpense.get(item.expense_id) ?? [];
    arr.push({
      id: item.id,
      itemName: item.item_name,
      quantity: item.quantity !== null ? Number(item.quantity) : null,
      unitPrice: item.unit_price !== null ? Number(item.unit_price) : null,
      taxAmount: item.tax_amount !== null ? Number(item.tax_amount) : null,
      totalPrice: item.total_price !== null ? Number(item.total_price) : null,
    });
    itemsByExpense.set(item.expense_id, arr);
  }

  const pendingDupeExpenseIds = new Set<string>();
  for (const d of dupesRes.data ?? []) {
    pendingDupeExpenseIds.add(d.expense_id);
    pendingDupeExpenseIds.add(d.candidate_expense_id);
  }

  const priorReportMap = new Map<string, string[]>();
  for (const pri of priorReportsRes.data ?? []) {
    if (options.excludeReportId && pri.report_id === options.excludeReportId) {
      continue;
    }
    const rel = pri.reports as
      | { report_number?: string; status?: string }
      | Array<{ report_number?: string; status?: string }>
      | null;
    const info = Array.isArray(rel) ? rel[0] : rel;
    if (info?.status === "finalized" && info.report_number) {
      const list = priorReportMap.get(pri.expense_id) ?? [];
      list.push(info.report_number);
      priorReportMap.set(pri.expense_id, list);
    }
  }

  const targetCurrency = options.currency.toUpperCase();

  for (const id of uniqueIds) {
    const row = expenseMap.get(id);
    if (!row) {
      ineligible.push({
        expenseId: id,
        merchantName: null,
        reason: "Expense not found or not authorized.",
      });
      continue;
    }

    if (row.status !== "verified") {
      ineligible.push({
        expenseId: row.id,
        merchantName: row.merchant_name,
        reason: `Expense status is '${row.status}'. Only verified expenses can be included.`,
      });
      continue;
    }

    if ((row.currency || "").toUpperCase() !== targetCurrency) {
      ineligible.push({
        expenseId: row.id,
        merchantName: row.merchant_name,
        reason: `Currency mismatch (${row.currency} vs report currency ${targetCurrency}).`,
      });
      continue;
    }

    if (pendingDupeExpenseIds.has(row.id)) {
      ineligible.push({
        expenseId: row.id,
        merchantName: row.merchant_name,
        reason: "Expense has unresolved duplicate warnings.",
      });
      continue;
    }

    const lineItems = itemsByExpense.get(row.id) ?? [];
    const valResult = validateExpenseForVerification({
      merchant_name: row.merchant_name,
      transaction_date: row.transaction_date,
      currency: row.currency,
      subtotal: row.subtotal,
      tax_amount: row.tax_amount,
      discount_amount: row.discount_amount,
      total_amount: row.total_amount,
      line_items: lineItems.map((li) => ({
        item_name: li.itemName,
        quantity: li.quantity,
        unit_price: li.unitPrice,
        total_price: li.totalPrice,
      })),
    });

    if (!valResult.canVerify) {
      ineligible.push({
        expenseId: row.id,
        merchantName: row.merchant_name,
        reason:
          valResult.blockingErrors[0]?.message ??
          "Expense has blocking validation errors.",
      });
      continue;
    }

    // Period check warning (not blocking unless user cancels)
    if (
      row.transaction_date &&
      ((options.periodStart && row.transaction_date < options.periodStart) ||
        (options.periodEnd && row.transaction_date > options.periodEnd))
    ) {
      warnings.push({
        expenseId: row.id,
        merchantName: row.merchant_name,
        code: "OUTSIDE_PERIOD",
        message: `Transaction date ${row.transaction_date} falls outside the configured reporting period.`,
      });
    }

    // Previously reported warning
    const priorRefs = priorReportMap.get(row.id);
    if (priorRefs && priorRefs.length > 0) {
      warnings.push({
        expenseId: row.id,
        merchantName: row.merchant_name,
        code: "PREVIOUSLY_REPORTED",
        message: `Already included in finalized report(s): ${priorRefs.join(", ")}.`,
        existingReportNumbers: priorRefs,
      });
    }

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

    const totalNum = Number(row.total_amount);
    const taxNum = row.tax_amount !== null ? Number(row.tax_amount) : null;
    const taxStatus: "known" | "zero" | "missing" =
      taxNum === null ? "missing" : taxNum === 0 ? "zero" : "known";

    snapshots.push({
      expenseId: row.id,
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
      currency: targetCurrency,
      subtotal: row.subtotal !== null ? Number(row.subtotal) : null,
      taxAmount: taxNum,
      discountAmount:
        row.discount_amount !== null ? Number(row.discount_amount) : null,
      totalAmount: totalNum,
      isRefund: totalNum < 0,
      taxStatus,
      gstComponents: extractGstComponents(row.confidence_metadata),
      verificationStatus: row.status,
      verifiedAt: row.verified_at,
      lineItems,
    });
  }

  return { snapshots, ineligible, warnings };
}

export async function getOwnerInfo(
  supabase: TypedSupabaseClient,
  userId: string,
  fallbackEmail: string | null
): Promise<{ name: string; email: string | null }> {
  const { data } = await supabase
    .from("profiles")
    .select("full_name")
    .eq("id", userId)
    .maybeSingle();

  return {
    name: data?.full_name?.trim() || fallbackEmail || "LedgerIQ User",
    email: fallbackEmail,
  };
}

export async function getCanonicalReportForUser(
  supabase: TypedSupabaseClient,
  userId: string,
  userEmail: string | null,
  reportId: string
): Promise<{
  report: {
    id: string;
    status: ReportStatus;
    report_number: string;
    report_name: string;
    pdf_storage_path: string | null;
    excel_storage_path: string | null;
    csv_storage_path: string | null;
    pdf_status: string;
    excel_status: string;
    csv_status: string;
    export_metadata: Json;
    created_at: string;
    finalized_at: string | null;
    archived_at: string | null;
    updated_at: string;
  };
  canonical: CanonicalReportData;
  warnings: ExpenseEligibilityWarning[];
  ineligible: ExpenseEligibilityIssue[];
} | null> {
  const { data: reportRow, error } = await supabase
    .from("reports")
    .select("*")
    .eq("id", reportId)
    .eq("user_id", userId)
    .maybeSingle();

  if (error || !reportRow) return null;

  const baseInfo = {
    id: reportRow.id,
    status: reportRow.status as ReportStatus,
    report_number: reportRow.report_number,
    report_name: reportRow.report_name,
    pdf_storage_path: reportRow.pdf_storage_path,
    excel_storage_path: reportRow.excel_storage_path,
    csv_storage_path: reportRow.csv_storage_path,
    pdf_status: reportRow.pdf_status,
    excel_status: reportRow.excel_status,
    csv_status: reportRow.csv_status,
    export_metadata: reportRow.export_metadata,
    created_at: reportRow.created_at,
    finalized_at: reportRow.finalized_at,
    archived_at: reportRow.archived_at,
    updated_at: reportRow.updated_at,
  };

  // Finalized or archived reports MUST always serve their immutable snapshot
  if (
    (reportRow.status === "finalized" || reportRow.status === "archived") &&
    reportRow.report_snapshot &&
    typeof reportRow.report_snapshot === "object" &&
    !Array.isArray(reportRow.report_snapshot)
  ) {
    const snap = reportRow.report_snapshot as unknown as CanonicalReportData;
    return {
      report: baseInfo,
      canonical: {
        ...snap,
        status: reportRow.status as ReportStatus,
      },
      warnings: [],
      ineligible: [],
    };
  }

  // Draft report: hydrate current report_items live and revalidate eligibility
  const { data: itemRows } = await supabase
    .from("report_items")
    .select("expense_id")
    .eq("report_id", reportRow.id)
    .eq("user_id", userId);

  const expenseIds = (itemRows ?? []).map((r) => r.expense_id);
  const [hydration, owner] = await Promise.all([
    validateAndHydrateExpensesForReport(supabase, userId, expenseIds, {
      currency: reportRow.currency,
      periodStart: reportRow.period_start,
      periodEnd: reportRow.period_end,
      excludeReportId: reportRow.id,
    }),
    getOwnerInfo(supabase, userId, userEmail),
  ]);

  const configObj =
    reportRow.report_config &&
    typeof reportRow.report_config === "object" &&
    !Array.isArray(reportRow.report_config)
      ? (reportRow.report_config as Partial<ReportConfig>)
      : DEFAULT_REPORT_CONFIG;

  const canonical = buildCanonicalReportData({
    reportId: reportRow.id,
    reportNumber: reportRow.report_number,
    reportName: reportRow.report_name,
    description: reportRow.description,
    businessName: reportRow.business_name,
    preparedFor: reportRow.prepared_for,
    preparedBy: owner,
    status: reportRow.status as ReportStatus,
    currency: reportRow.currency,
    periodStart: reportRow.period_start,
    periodEnd: reportRow.period_end,
    createdAt: reportRow.created_at,
    finalizedAt: reportRow.finalized_at,
    config: configObj,
    expenses: hydration.snapshots,
    templateVersion: reportRow.template_version,
    snapshotVersion: reportRow.snapshot_version,
  });

  return {
    report: baseInfo,
    canonical,
    warnings: hydration.warnings,
    ineligible: hydration.ineligible,
  };
}
