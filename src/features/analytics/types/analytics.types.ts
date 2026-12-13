export type AnalyticsTab =
  | "overview"
  | "spending"
  | "merchants"
  | "taxes"
  | "processing";

export type AnalyticsDatePreset =
  | "7d"
  | "30d"
  | "90d"
  | "this_month"
  | "last_month"
  | "this_quarter"
  | "this_year"
  | "last_year"
  | "all_time"
  | "custom";

export type AnalyticsComparisonMode =
  | "previous_period"
  | "previous_month"
  | "previous_year"
  | "none";

export type AnalyticsInterval = "day" | "week" | "month" | "quarter" | "year";

export interface AnalyticsFilterState {
  tab: AnalyticsTab;
  preset: AnalyticsDatePreset;
  startDate: string | null;
  endDate: string | null;
  currency: string;
  categoryId: string | null;
  merchant: string | null;
  paymentMethod: string | null;
  transactionType: "all" | "expense" | "refund";
  comparison: AnalyticsComparisonMode;
  interval: AnalyticsInterval;
}

export interface AnalyticsOverviewMetrics {
  currency: string;
  totalSpending: number;
  refundTotal: number;
  netSpending: number;
  transactionCount: number;
  refundCount: number;
  averageTransaction: number | null;
  monthlyAverage: number | null;
  largestExpense: {
    id: string;
    merchantName: string;
    transactionDate: string;
    amount: number;
  } | null;
  largestCategory: {
    categoryId: string | null;
    categoryName: string;
    amount: number;
  } | null;
  knownRecordedTax: number;
  expensesWithTax: number;
  expensesMissingTax: number;
}

export interface PeriodComparisonSummary {
  comparisonLabel: string;
  currentStart: string | null;
  currentEnd: string | null;
  previousStart: string | null;
  previousEnd: string | null;
  currentNetSpending: number;
  previousNetSpending: number;
  absoluteDifference: number;
  percentChange: number | null;
  zeroBaselineNote: string | null;
  currentCount: number;
  previousCount: number;
  countDifference: number;
}

export interface SpendingTrendPoint {
  bucket: string;
  label: string;
  netSpending: number;
  grossSpending: number;
  refunds: number;
  transactionCount: number;
  previousNetSpending?: number | null;
}

export interface CategoryAnalyticsRow {
  categoryId: string | null;
  categoryName: string;
  categoryColor: string;
  transactionCount: number;
  grossSpending: number;
  refundAmount: number;
  netSpending: number;
  sharePercent: number | null;
  previousNetSpending: number | null;
  deltaAmount: number | null;
  largestTransaction: {
    id: string;
    merchantName: string;
    amount: number;
  } | null;
}

export interface MerchantAnalyticsRow {
  normalizedKey: string;
  displayName: string;
  transactionCount: number;
  totalSpending: number;
  averageAmount: number;
  firstDate: string;
  lastDate: string;
  categories: string[];
}

export interface PaymentMethodAnalyticsRow {
  paymentMethod: string;
  transactionCount: number;
  netSpending: number;
  sharePercent: number | null;
}

export interface TaxAnalyticsSummary {
  knownRecordedTax: number;
  expensesWithTax: number;
  expensesWithZeroTax: number;
  expensesMissingTax: number;
  gstTotals: {
    cgst: number;
    sgst: number;
    igst: number;
    hasGstData: boolean;
  };
  byMonth: Array<{ month: string; taxAmount: number; count: number }>;
  byCategory: Array<{ categoryName: string; taxAmount: number; count: number }>;
  byMerchant: Array<{ merchantName: string; taxAmount: number; count: number }>;
}

export interface ReceiptProcessingAnalytics {
  totalReceiptsUploaded: number;
  verifiedReceipts: number;
  needsReviewReceipts: number;
  duplicateReceipts: number;
  failedReceipts: number;
  totalProcessingAttempts: number;
  completedAttempts: number;
  failedAttempts: number;
  cancelledAttempts: number;
  pendingAttempts: number;
  retryCount: number;
  successRatePercent: number | null;
  averageDurationMs: number | null;
  medianDurationMs: number | null;
  providerBreakdown: Array<{
    provider: string;
    attempts: number;
    completed: number;
    failed: number;
    averageDurationMs: number | null;
    totalTokens: number | null;
  }>;
}

export interface VerificationAnalyticsSummary {
  verifiedCount: number;
  needsReviewCount: number;
  rejectedCount: number;
  confirmedDuplicatesCount: number;
  dismissedDuplicatesCount: number;
  correctedCount: number;
  avgVerificationHours: number | null;
  medianVerificationHours: number | null;
}

export type AnomalyType =
  | "unusually_large_expense"
  | "unusual_category_spending"
  | "unusual_merchant_transaction"
  | "sudden_spending_increase"
  | "recurring_pattern";

export interface DetectedAnomaly {
  fingerprint: string;
  type: AnomalyType;
  title: string;
  explanation: string;
  entityId: string | null;
  entityLabel: string;
  currentAmount: number;
  baselineAmount: number;
  comparisonContext: string;
  thresholdRule: string;
  suggestedAction: string;
  drilldownHref: string;
  status: "active" | "reviewed" | "dismissed";
}

export interface FinancialInsight {
  id: string;
  category: "financial" | "anomaly" | "processing" | "completeness";
  title: string;
  explanation: string;
  supportingMetric: string;
  periodLabel: string;
  actionLabel?: string;
  actionHref?: string;
}

export interface AnalyticsBundle {
  filters: AnalyticsFilterState;
  availableCurrencies: string[];
  availableCategories: Array<{ id: string; name: string }>;
  availablePaymentMethods: string[];
  overview: AnalyticsOverviewMetrics;
  comparison: PeriodComparisonSummary | null;
  trend: SpendingTrendPoint[];
  categories: CategoryAnalyticsRow[];
  hasAnyNegativeOrRefund: boolean;
  merchants: MerchantAnalyticsRow[];
  paymentMethods: PaymentMethodAnalyticsRow[];
  taxes: TaxAnalyticsSummary;
  processing: ReceiptProcessingAnalytics;
  verification: VerificationAnalyticsSummary;
  anomalies: DetectedAnomaly[];
  insights: FinancialInsight[];
}
