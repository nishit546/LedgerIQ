import type { PublicEnums } from "@/lib/supabase/types";

export type DateRangePreset =
  | "7d"
  | "30d"
  | "this_month"
  | "last_month"
  | "this_year"
  | "all_time"
  | "custom";

export type TrendGranularity = "day" | "week" | "month";

export interface ResolvedDateRange {
  preset: DateRangePreset;
  label: string;
  startDate: string | null;
  endDate: string | null;
  startTs: string | null;
  endTs: string | null;
  granularity: TrendGranularity;
}

export interface DashboardSummary {
  verifiedTotal: number;
  verifiedCount: number;
  needsReviewCount: number;
  totalReceipts: number;
  finalizedReports: number;
}

export interface ExpenseTrendPoint {
  date: string;
  label: string;
  amount: number;
  count: number;
}

export interface CategoryBreakdownItem {
  categoryId: string | null;
  categoryName: string;
  categoryColor: string;
  amount: number;
  count: number;
  percentage: number | null;
}

export interface CategoryBreakdownResult {
  items: CategoryBreakdownItem[];
  hasNegativeValues: boolean;
  totalAmount: number;
}

export type ReceiptStatusCounts = Record<PublicEnums["receipt_status"], number>;

export interface DashboardReceiptItem {
  id: string;
  originalFilename: string;
  mimeType: string;
  status: PublicEnums["receipt_status"];
  uploadedAt: string;
  merchantName: string | null;
  amount: number | null;
  currency: string | null;
}

export interface DashboardExpenseItem {
  id: string;
  merchantName: string | null;
  categoryName: string;
  categoryColor: string | null;
  transactionDate: string | null;
  currency: string;
  totalAmount: number | null;
  status: PublicEnums["expense_status"];
}

export interface DashboardReportItem {
  id: string;
  reportName: string;
  reportNumber: string;
  periodStart: string | null;
  periodEnd: string | null;
  currency: string;
  totalAmount: number;
  expenseCount: number;
  status: PublicEnums["report_status"];
}

export interface ActivityLogItem {
  id: string;
  entityType: string;
  action: string;
  label: string;
  createdAt: string;
}

export interface SafeSectionResult<T> {
  data: T | null;
  error: string | null;
}
