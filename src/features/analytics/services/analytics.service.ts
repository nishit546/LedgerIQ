import "server-only";

import type { TypedSupabaseClient } from "@/lib/supabase/types";
import type { Json } from "@/types/database.types";
import { getAvailableCurrencies } from "@/features/dashboard/services/dashboard.service";
import { normalizeMerchantName } from "@/features/expenses/utils/merchant-normalization";
import type {
  AnalyticsBundle,
  AnalyticsFilterState,
  ReceiptProcessingAnalytics,
  VerificationAnalyticsSummary,
} from "../types/analytics.types";
import {
  resolveAnalyticsDateRange,
  resolveComparisonRange,
} from "../utils/period-comparison";
import { median } from "../utils/statistical-analysis";
import type { ExpenseForAnomalyCheck } from "../utils/anomaly-rules";
import {
  computeFinancialAggregation,
  type AnalyticsExpenseRow,
} from "./financial-aggregation.service";
import {
  detectAllAnomalies,
  mergeAnomalyAcknowledgements,
} from "./anomaly-detection.service";
import { buildDeterministicInsights } from "./insights.service";

function extractGst(meta: Json | null): {
  cgst: number | null;
  sgst: number | null;
  igst: number | null;
} {
  if (!meta || typeof meta !== "object" || Array.isArray(meta)) {
    return { cgst: null, sgst: null, igst: null };
  }
  const obj = meta as Record<string, Json | undefined>;
  const gst = obj.gst_components;
  if (!gst || typeof gst !== "object" || Array.isArray(gst)) {
    return { cgst: null, sgst: null, igst: null };
  }
  const g = gst as Record<string, Json | undefined>;
  const num = (v: Json | undefined) =>
    typeof v === "number" && Number.isFinite(v) ? v : null;
  return { cgst: num(g.cgst), sgst: num(g.sgst), igst: num(g.igst) };
}

function mapRawExpenseRow(row: {
  id: string;
  merchant_name: string | null;
  normalized_merchant: string | null;
  transaction_date: string | null;
  category_id: string | null;
  payment_method: string | null;
  currency: string | null;
  tax_amount: number | null;
  total_amount: number | null;
  confidence_metadata: Json | null;
  categories: { name?: string; color?: string | null } | Array<{ name?: string; color?: string | null }> | null;
}): AnalyticsExpenseRow {
  const catRel = Array.isArray(row.categories)
    ? row.categories[0]
    : row.categories;
  const gst = extractGst(row.confidence_metadata);

  return {
    id: row.id,
    merchantName: row.merchant_name?.trim() || "Unknown Merchant",
    normalizedMerchant: row.normalized_merchant,
    transactionDate: row.transaction_date || "",
    categoryId: row.category_id,
    categoryName: catRel?.name ?? "Uncategorized",
    categoryColor: catRel?.color ?? "#64748B",
    paymentMethod: row.payment_method,
    currency: (row.currency ?? "INR").toUpperCase(),
    taxAmount: row.tax_amount !== null ? Number(row.tax_amount) : null,
    totalAmount: Number(row.total_amount ?? 0),
    cgst: gst.cgst,
    sgst: gst.sgst,
    igst: gst.igst,
  };
}

export async function getAnalyticsBundle(
  supabase: TypedSupabaseClient,
  userId: string,
  filters: AnalyticsFilterState
): Promise<AnalyticsBundle> {
  const range = resolveAnalyticsDateRange(
    filters.preset,
    filters.startDate,
    filters.endDate
  );
  const effectiveInterval = filters.interval || range.recommendedInterval;
  const comparisonRange = resolveComparisonRange(
    range.startDate,
    range.endDate,
    filters.comparison
  );

  const [availableCurrencies, categoriesRes, baselineExpensesRes] =
    await Promise.all([
      getAvailableCurrencies(supabase, filters.currency),
      supabase.from("categories").select("id, name").order("name"),
      // Fetch verified expenses in selected currency (bounded to 2,000 most recent for in-memory statistical/comparison slices)
      supabase
        .from("expenses")
        .select(
          "id, merchant_name, normalized_merchant, transaction_date, category_id, payment_method, currency, tax_amount, total_amount, confidence_metadata, categories(name, color)"
        )
        .eq("user_id", userId)
        .eq("status", "verified")
        .eq("currency", filters.currency.toUpperCase())
        .order("transaction_date", { ascending: false })
        .limit(2000),
    ]);

  const allVerifiedRows: AnalyticsExpenseRow[] = (
    baselineExpensesRes.data ?? []
  ).map(mapRawExpenseRow);

  // Collect available payment methods from user's verified records
  const pmSet = new Set<string>();
  for (const r of allVerifiedRows) {
    if (r.paymentMethod?.trim()) pmSet.add(r.paymentMethod.trim());
  }

  const matchesDimensionFilters = (row: AnalyticsExpenseRow): boolean => {
    if (filters.categoryId && row.categoryId !== filters.categoryId) {
      return false;
    }
    if (filters.merchant) {
      const needle = filters.merchant.trim().toLowerCase();
      if (!row.merchantName.toLowerCase().includes(needle)) return false;
    }
    if (filters.paymentMethod) {
      const pm = row.paymentMethod?.trim() || "Unknown";
      if (pm !== filters.paymentMethod) return false;
    }
    if (filters.transactionType === "expense" && row.totalAmount < 0) {
      return false;
    }
    if (filters.transactionType === "refund" && row.totalAmount >= 0) {
      return false;
    }
    return true;
  };

  const currentRows = allVerifiedRows.filter((row) => {
    if (!matchesDimensionFilters(row)) return false;
    if (range.startDate && row.transactionDate < range.startDate) return false;
    if (range.endDate && row.transactionDate > range.endDate) return false;
    return true;
  });

  const previousRows = comparisonRange
    ? allVerifiedRows.filter((row) => {
        if (!matchesDimensionFilters(row)) return false;
        if (row.transactionDate < comparisonRange.startDate) return false;
        if (row.transactionDate > comparisonRange.endDate) return false;
        return true;
      })
    : [];

  const agg = computeFinancialAggregation({
    currency: filters.currency.toUpperCase(),
    currentRows,
    previousRows,
    range,
    comparisonRange,
    interval: effectiveInterval,
  });

  // Operational Analytics: Receipts, Processing Jobs, Verification & Duplicates
  const [receiptsRes, jobsRes, expStatusRes, dupesRes, revisionsRes] =
    await Promise.all([
      supabase
        .from("receipts")
        .select("id, status, uploaded_at")
        .eq("user_id", userId)
        .limit(2000),
      supabase
        .from("processing_jobs")
        .select(
          "id, receipt_id, provider, status, attempt_number, processing_time_ms, metadata, created_at"
        )
        .eq("user_id", userId)
        .limit(2000),
      supabase
        .from("expenses")
        .select("id, status, created_at, verified_at")
        .eq("user_id", userId)
        .limit(2000),
      supabase
        .from("expense_duplicate_candidates")
        .select("id, status")
        .eq("user_id", userId)
        .limit(2000),
      supabase
        .from("expense_revisions")
        .select("expense_id, action")
        .eq("user_id", userId)
        .eq("action", "updated")
        .limit(2000),
    ]);

  const receiptRows = receiptsRes.data ?? [];
  const jobRows = jobsRes.data ?? [];

  const completedAttempts = jobRows.filter((j) => j.status === "completed").length;
  const failedAttempts = jobRows.filter((j) => j.status === "failed").length;
  const cancelledAttempts = jobRows.filter((j) => j.status === "cancelled").length;
  const pendingAttempts = jobRows.filter(
    (j) => j.status === "pending" || j.status === "processing"
  ).length;
  const terminalAttempts = completedAttempts + failedAttempts;

  const durations = jobRows
    .map((j) => j.processing_time_ms)
    .filter((ms): ms is number => typeof ms === "number" && ms >= 0);

  const providerMap = new Map<
    string,
    {
      attempts: number;
      completed: number;
      failed: number;
      durations: number[];
      tokens: number;
      hasTokens: boolean;
    }
  >();

  for (const job of jobRows) {
    const prov = job.provider || "unknown";
    const entry = providerMap.get(prov) ?? {
      attempts: 0,
      completed: 0,
      failed: 0,
      durations: [],
      tokens: 0,
      hasTokens: false,
    };
    entry.attempts += 1;
    if (job.status === "completed") entry.completed += 1;
    if (job.status === "failed") entry.failed += 1;
    if (typeof job.processing_time_ms === "number") {
      entry.durations.push(job.processing_time_ms);
    }
    if (
      job.metadata &&
      typeof job.metadata === "object" &&
      !Array.isArray(job.metadata)
    ) {
      const meta = job.metadata as Record<string, unknown>;
      const tu =
        meta.token_usage &&
        typeof meta.token_usage === "object" &&
        !Array.isArray(meta.token_usage)
          ? (meta.token_usage as Record<string, unknown>)
          : meta;
      if (typeof tu.total_tokens === "number") {
        entry.tokens += tu.total_tokens;
        entry.hasTokens = true;
      }
    }
    providerMap.set(prov, entry);
  }

  const processing: ReceiptProcessingAnalytics = {
    totalReceiptsUploaded: receiptRows.length,
    verifiedReceipts: receiptRows.filter((r) => r.status === "verified").length,
    needsReviewReceipts: receiptRows.filter((r) => r.status === "needs_review")
      .length,
    duplicateReceipts: receiptRows.filter((r) => r.status === "duplicate").length,
    failedReceipts: receiptRows.filter((r) => r.status === "failed").length,
    totalProcessingAttempts: jobRows.length,
    completedAttempts,
    failedAttempts,
    cancelledAttempts,
    pendingAttempts,
    retryCount: jobRows.filter((j) => (j.attempt_number ?? 1) > 1).length,
    successRatePercent:
      terminalAttempts > 0
        ? Number(((completedAttempts / terminalAttempts) * 100).toFixed(1))
        : null,
    averageDurationMs:
      durations.length > 0
        ? Math.round(durations.reduce((s, d) => s + d, 0) / durations.length)
        : null,
    medianDurationMs: median(durations),
    providerBreakdown: Array.from(providerMap.entries()).map(([provider, p]) => ({
      provider,
      attempts: p.attempts,
      completed: p.completed,
      failed: p.failed,
      averageDurationMs:
        p.durations.length > 0
          ? Math.round(
              p.durations.reduce((s, d) => s + d, 0) / p.durations.length
            )
          : null,
      totalTokens: p.hasTokens ? p.tokens : null,
    })),
  };

  const expStatuses = expStatusRes.data ?? [];
  const verifyHours: number[] = [];
  for (const e of expStatuses) {
    if (e.status === "verified" && e.verified_at && e.created_at) {
      const diffMs = Date.parse(e.verified_at) - Date.parse(e.created_at);
      if (diffMs >= 0) {
        verifyHours.push(Number((diffMs / (1000 * 60 * 60)).toFixed(2)));
      }
    }
  }

  const dupes = dupesRes.data ?? [];
  const correctedSet = new Set((revisionsRes.data ?? []).map((r) => r.expense_id));

  const verification: VerificationAnalyticsSummary = {
    verifiedCount: expStatuses.filter((e) => e.status === "verified").length,
    needsReviewCount: expStatuses.filter((e) => e.status === "needs_review")
      .length,
    rejectedCount: expStatuses.filter((e) => e.status === "rejected").length,
    confirmedDuplicatesCount: dupes.filter(
      (d) => d.status === "marked_duplicate"
    ).length,
    dismissedDuplicatesCount: dupes.filter((d) => d.status === "kept_both")
      .length,
    correctedCount: correctedSet.size,
    avgVerificationHours:
      verifyHours.length > 0
        ? Number(
            (
              verifyHours.reduce((s, h) => s + h, 0) / verifyHours.length
            ).toFixed(2)
          )
        : null,
    medianVerificationHours: median(verifyHours),
  };

  // Anomaly Detection over full currency baseline
  const anomalyInputs: ExpenseForAnomalyCheck[] = allVerifiedRows.map((r) => ({
    id: r.id,
    merchantName: r.merchantName,
    normalizedMerchant:
      r.normalizedMerchant || normalizeMerchantName(r.merchantName) || "",
    categoryId: r.categoryId,
    categoryName: r.categoryName,
    transactionDate: r.transactionDate,
    currency: r.currency,
    totalAmount: r.totalAmount,
  }));

  const rawAnomalies = detectAllAnomalies({
    historicalExpenses: anomalyInputs,
    currency: filters.currency.toUpperCase(),
    categories: agg.categories,
    comparison: agg.comparison,
  });

  const anomalies = await mergeAnomalyAcknowledgements(
    supabase,
    userId,
    rawAnomalies
  );

  const insights = buildDeterministicInsights({
    periodLabel: range.label,
    currency: filters.currency.toUpperCase(),
    overview: agg.overview,
    comparison: agg.comparison,
    categories: agg.categories,
    merchants: agg.merchants,
    processing,
    verification,
    anomalies,
  });

  return {
    filters: {
      ...filters,
      interval: effectiveInterval,
      startDate: range.startDate,
      endDate: range.endDate,
    },
    availableCurrencies,
    availableCategories: (categoriesRes.data ?? []).map((c) => ({
      id: c.id,
      name: c.name,
    })),
    availablePaymentMethods: Array.from(pmSet).sort(),
    overview: agg.overview,
    comparison: agg.comparison,
    trend: agg.trend,
    categories: agg.categories,
    hasAnyNegativeOrRefund: agg.hasAnyNegativeOrRefund,
    merchants: agg.merchants,
    paymentMethods: agg.paymentMethods,
    taxes: agg.taxes,
    processing,
    verification,
    anomalies,
    insights,
  };
}
