import "server-only";

import type { TypedSupabaseClient } from "@/lib/supabase/types";
import type {
  ActivityLogItem,
  CategoryBreakdownResult,
  DashboardExpenseItem,
  DashboardReceiptItem,
  DashboardReportItem,
  DashboardSummary,
  ExpenseTrendPoint,
  ReceiptStatusCounts,
  ResolvedDateRange,
  SafeSectionResult,
} from "@/features/dashboard/types/dashboard.types";
import {
  fillMissingTrendIntervals,
  formatActivityLabel,
} from "@/features/dashboard/utils/date-range";

export async function getAvailableCurrencies(
  supabase: TypedSupabaseClient,
  preferredCurrency: string
): Promise<string[]> {
  const [expRes, rptRes] = await Promise.all([
    supabase.from("expenses").select("currency").limit(50),
    supabase.from("reports").select("currency").limit(50),
  ]);

  const set = new Set<string>([preferredCurrency || "INR"]);
  expRes.data?.forEach((row) => {
    if (row.currency) set.add(row.currency);
  });
  rptRes.data?.forEach((row) => {
    if (row.currency) set.add(row.currency);
  });

  return Array.from(set);
}

export async function getDashboardSummary(
  supabase: TypedSupabaseClient,
  currency: string,
  range: ResolvedDateRange
): Promise<SafeSectionResult<DashboardSummary>> {
  const { data, error } = await supabase.rpc("get_dashboard_summary", {
    p_currency: currency,
    p_start_date: range.startDate,
    p_end_date: range.endDate,
    p_start_ts: range.startTs,
    p_end_ts: range.endTs,
  });

  if (error || !data || data.length === 0) {
    return {
      data: null,
      error: "Financial summary is temporarily unavailable.",
    };
  }

  const row = data[0];
  return {
    data: {
      verifiedTotal: Number(row.verified_total ?? 0),
      verifiedCount: Number(row.verified_count ?? 0),
      needsReviewCount: Number(row.needs_review_count ?? 0),
      totalReceipts: Number(row.total_receipts ?? 0),
      finalizedReports: Number(row.finalized_reports ?? 0),
    },
    error: null,
  };
}

export async function getExpenseTrend(
  supabase: TypedSupabaseClient,
  currency: string,
  range: ResolvedDateRange
): Promise<SafeSectionResult<ExpenseTrendPoint[]>> {
  const { data, error } = await supabase.rpc("get_expense_trend", {
    p_currency: currency,
    p_start_date: range.startDate,
    p_end_date: range.endDate,
    p_granularity: range.granularity,
  });

  if (error) {
    return {
      data: null,
      error: "Unable to load expense trend data.",
    };
  }

  const filled = fillMissingTrendIntervals(data ?? [], range);
  return { data: filled, error: null };
}

export async function getCategoryBreakdown(
  supabase: TypedSupabaseClient,
  currency: string,
  range: ResolvedDateRange
): Promise<SafeSectionResult<CategoryBreakdownResult>> {
  const { data, error } = await supabase.rpc("get_category_breakdown", {
    p_currency: currency,
    p_start_date: range.startDate,
    p_end_date: range.endDate,
  });

  if (error) {
    return {
      data: null,
      error: "Unable to load category breakdown.",
    };
  }

  const rows = data ?? [];
  const hasNegativeValues = rows.some((row) => Number(row.total_amount) < 0);
  const totalAmount = rows.reduce(
    (sum, row) => sum + Number(row.total_amount),
    0
  );

  // Do not compute misleading percentages when refunds/negative values exist or total <= 0.
  const canComputePercentages = !hasNegativeValues && totalAmount > 0;

  const items = rows.map((row) => {
    const amount = Number(row.total_amount);
    return {
      categoryId: row.category_id,
      categoryName: row.category_name || "Uncategorized",
      categoryColor: row.category_color || "#64748B",
      amount,
      count: Number(row.expense_count),
      percentage: canComputePercentages ? (amount / totalAmount) * 100 : null,
    };
  });

  return {
    data: {
      items,
      hasNegativeValues,
      totalAmount,
    },
    error: null,
  };
}

export async function getReceiptStatusSummary(
  supabase: TypedSupabaseClient
): Promise<SafeSectionResult<ReceiptStatusCounts>> {
  const { data, error } = await supabase
    .from("receipts")
    .select("status");

  if (error) {
    return {
      data: null,
      error: "Unable to load receipt processing summary.",
    };
  }

  const counts: ReceiptStatusCounts = {
    uploaded: 0,
    queued: 0,
    processing: 0,
    extracted: 0,
    needs_review: 0,
    verified: 0,
    failed: 0,
    duplicate: 0,
  };

  for (const row of data ?? []) {
    if (row.status in counts) {
      counts[row.status] += 1;
    }
  }

  return { data: counts, error: null };
}

export async function getRecentReceipts(
  supabase: TypedSupabaseClient,
  limit = 5
): Promise<SafeSectionResult<DashboardReceiptItem[]>> {
  const { data, error } = await supabase
    .from("receipts")
    .select(
      "id, original_filename, mime_type, status, uploaded_at, expenses(merchant_name, total_amount, currency)"
    )
    .order("uploaded_at", { ascending: false })
    .limit(limit);

  if (error) {
    return {
      data: null,
      error: "Unable to load recent receipts.",
    };
  }

  const items: DashboardReceiptItem[] = (data ?? []).map((row) => {
    const linked = Array.isArray(row.expenses)
      ? row.expenses[0]
      : row.expenses;

    return {
      id: row.id,
      originalFilename: row.original_filename,
      mimeType: row.mime_type,
      status: row.status,
      uploadedAt: row.uploaded_at,
      merchantName: linked?.merchant_name ?? null,
      amount:
        linked?.total_amount !== null && linked?.total_amount !== undefined
          ? Number(linked.total_amount)
          : null,
      currency: linked?.currency ?? null,
    };
  });

  return { data: items, error: null };
}

export async function getRecentExpenses(
  supabase: TypedSupabaseClient,
  limit = 5
): Promise<SafeSectionResult<DashboardExpenseItem[]>> {
  const { data, error } = await supabase
    .from("expenses")
    .select(
      "id, merchant_name, transaction_date, currency, total_amount, status, categories(name, color)"
    )
    .order("transaction_date", { ascending: false, nullsFirst: false })
    .order("created_at", { ascending: false })
    .limit(limit);

  if (error) {
    return {
      data: null,
      error: "Unable to load recent expenses.",
    };
  }

  const items: DashboardExpenseItem[] = (data ?? []).map((row) => {
    const cat = Array.isArray(row.categories)
      ? row.categories[0]
      : row.categories;

    return {
      id: row.id,
      merchantName: row.merchant_name,
      categoryName: cat?.name ?? "Uncategorized",
      categoryColor: cat?.color ?? null,
      transactionDate: row.transaction_date,
      currency: row.currency ?? "INR",
      totalAmount:
        row.total_amount !== null && row.total_amount !== undefined
          ? Number(row.total_amount)
          : null,
      status: row.status,
    };
  });

  return { data: items, error: null };
}

export async function getRecentReports(
  supabase: TypedSupabaseClient,
  limit = 5
): Promise<SafeSectionResult<DashboardReportItem[]>> {
  const { data, error } = await supabase
    .from("reports")
    .select(
      "id, report_name, report_number, period_start, period_end, currency, total_amount, expense_count, status"
    )
    .order("created_at", { ascending: false })
    .limit(limit);

  if (error) {
    return {
      data: null,
      error: "Unable to load recent reports.",
    };
  }

  const items: DashboardReportItem[] = (data ?? []).map((row) => ({
    id: row.id,
    reportName: row.report_name,
    reportNumber: row.report_number,
    periodStart: row.period_start,
    periodEnd: row.period_end,
    currency: row.currency,
    totalAmount: Number(row.total_amount ?? 0),
    expenseCount: Number(row.expense_count ?? 0),
    status: row.status,
  }));

  return { data: items, error: null };
}

export async function getRecentActivity(
  supabase: TypedSupabaseClient,
  limit = 8
): Promise<SafeSectionResult<ActivityLogItem[]>> {
  const { data, error } = await supabase
    .from("activity_logs")
    .select("id, entity_type, action, created_at")
    .order("created_at", { ascending: false })
    .limit(limit);

  if (error) {
    return {
      data: null,
      error: "Unable to load recent activity.",
    };
  }

  const items: ActivityLogItem[] = (data ?? []).map((row) => ({
    id: row.id,
    entityType: row.entity_type,
    action: row.action,
    label: formatActivityLabel(row.action, row.entity_type),
    createdAt: row.created_at,
  }));

  return { data: items, error: null };
}
