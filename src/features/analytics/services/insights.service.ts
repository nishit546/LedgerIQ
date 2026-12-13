import type {
  AnalyticsOverviewMetrics,
  CategoryAnalyticsRow,
  DetectedAnomaly,
  FinancialInsight,
  MerchantAnalyticsRow,
  PeriodComparisonSummary,
  ReceiptProcessingAnalytics,
  VerificationAnalyticsSummary,
} from "../types/analytics.types";

/**
 * Generates up to 5 prioritized, deterministic, explainable insights grounded
 * strictly in actual authorized financial and operational metrics.
 */
export function buildDeterministicInsights(input: {
  periodLabel: string;
  currency: string;
  overview: AnalyticsOverviewMetrics;
  comparison: PeriodComparisonSummary | null;
  categories: CategoryAnalyticsRow[];
  merchants: MerchantAnalyticsRow[];
  processing: ReceiptProcessingAnalytics;
  verification: VerificationAnalyticsSummary;
  anomalies: DetectedAnomaly[];
}): FinancialInsight[] {
  const {
    periodLabel,
    currency,
    overview,
    comparison,
    categories,
    merchants,
    processing,
    verification,
    anomalies,
  } = input;

  const insights: FinancialInsight[] = [];

  // 1. Largest spending category
  if (overview.largestCategory && overview.transactionCount > 0) {
    const topCat = categories[0];
    const shareText =
      topCat?.sharePercent !== null && topCat?.sharePercent !== undefined
        ? ` (${topCat.sharePercent.toFixed(1)}% of verified spending)`
        : "";
    insights.push({
      id: "top-category",
      category: "financial",
      title: `Top category: ${overview.largestCategory.categoryName}`,
      explanation: `${overview.largestCategory.categoryName} accounts for ${currency} ${overview.largestCategory.amount.toFixed(2)}${shareText} during ${periodLabel.toLowerCase()}.`,
      supportingMetric: `${currency} ${overview.largestCategory.amount.toFixed(2)}`,
      periodLabel,
      actionLabel: "View category expenses",
      actionHref: overview.largestCategory.categoryId
        ? `/expenses?category=${overview.largestCategory.categoryId}&status=verified`
        : "/expenses?status=verified",
    });
  }

  // 2. Period-over-period change
  if (comparison && comparison.absoluteDifference !== 0) {
    const direction =
      comparison.absoluteDifference > 0 ? "increased" : "decreased";
    const absDiff = Math.abs(comparison.absoluteDifference).toFixed(2);
    const pctNote =
      comparison.percentChange !== null
        ? ` (${comparison.percentChange > 0 ? "+" : ""}${comparison.percentChange.toFixed(1)}%)`
        : "";
    insights.push({
      id: "period-change",
      category: "financial",
      title: `Net spending ${direction} by ${currency} ${absDiff}`,
      explanation: `Verified net spending ${direction} by ${currency} ${absDiff}${pctNote} compared with ${comparison.comparisonLabel.toLowerCase()}.`,
      supportingMetric: `${comparison.absoluteDifference > 0 ? "+" : "-"}${currency} ${absDiff}`,
      periodLabel,
    });
  }

  // 3. Active anomaly highlight
  const activeAnomaly = anomalies.find((a) => a.status === "active");
  if (activeAnomaly) {
    insights.push({
      id: `anomaly-${activeAnomaly.fingerprint}`,
      category: "anomaly",
      title: activeAnomaly.title,
      explanation: activeAnomaly.explanation,
      supportingMetric: `${currency} ${activeAnomaly.currentAmount.toFixed(2)}`,
      periodLabel,
      actionLabel: "Inspect expense",
      actionHref: activeAnomaly.drilldownHref,
    });
  }

  // 4. Tax completeness warning
  if (overview.expensesMissingTax > 0) {
    insights.push({
      id: "missing-tax",
      category: "completeness",
      title: `${overview.expensesMissingTax} verified expense(s) lack tax details`,
      explanation: `${overview.expensesMissingTax} verified transaction(s) in this view do not have a recorded tax amount. Known recorded tax totals ${currency} ${overview.knownRecordedTax.toFixed(2)}.`,
      supportingMetric: `${overview.expensesMissingTax} missing tax`,
      periodLabel,
      actionLabel: "Review expenses",
      actionHref: "/expenses?status=verified",
    });
  }

  // 5. Duplicate prevention or processing backlog
  if (verification.confirmedDuplicatesCount > 0) {
    insights.push({
      id: "duplicates-prevented",
      category: "financial",
      title: `${verification.confirmedDuplicatesCount} duplicate transaction(s) filtered out`,
      explanation: `${verification.confirmedDuplicatesCount} confirmed duplicate expense(s) were excluded from verified spending totals.`,
      supportingMetric: `${verification.confirmedDuplicatesCount} excluded`,
      periodLabel,
    });
  } else if (processing.failedAttempts > 0 || verification.needsReviewCount > 0) {
    insights.push({
      id: "review-queue",
      category: "processing",
      title: `${verification.needsReviewCount} expense(s) awaiting verification`,
      explanation: `Verify pending expenses to include them in authoritative financial analytics and downloadable reports.`,
      supportingMetric: `${verification.needsReviewCount} pending`,
      periodLabel,
      actionLabel: "Go to review queue",
      actionHref: "/expenses?status=needs_review",
    });
  } else if (merchants.length > 0) {
    const mostFrequent = [...merchants].sort(
      (a, b) => b.transactionCount - a.transactionCount
    )[0];
    if (mostFrequent && mostFrequent.transactionCount > 1) {
      insights.push({
        id: "frequent-merchant",
        category: "financial",
        title: `Most frequent merchant: ${mostFrequent.displayName}`,
        explanation: `${mostFrequent.transactionCount} verified transactions totaling ${currency} ${mostFrequent.totalSpending.toFixed(2)}.`,
        supportingMetric: `${mostFrequent.transactionCount} transactions`,
        periodLabel,
        actionLabel: "View merchant expenses",
        actionHref: `/expenses?q=${encodeURIComponent(mostFrequent.displayName)}`,
      });
    }
  }

  return insights.slice(0, 5);
}
