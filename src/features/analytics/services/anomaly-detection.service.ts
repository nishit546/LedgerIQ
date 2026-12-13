import type { TypedSupabaseClient } from "@/lib/supabase/types";
import type {
  CategoryAnalyticsRow,
  DetectedAnomaly,
  PeriodComparisonSummary,
} from "../types/analytics.types";
import {
  ANOMALY_DEFAULTS,
  detectRecurringPatterns,
  detectTransactionOutliers,
  type ExpenseForAnomalyCheck,
} from "../utils/anomaly-rules";

export function detectAllAnomalies(input: {
  historicalExpenses: ExpenseForAnomalyCheck[];
  currency: string;
  categories: CategoryAnalyticsRow[];
  comparison: PeriodComparisonSummary | null;
}): DetectedAnomaly[] {
  const { historicalExpenses, currency, categories, comparison } = input;

  const txOutliers = detectTransactionOutliers(historicalExpenses, currency);
  const recurring = detectRecurringPatterns(historicalExpenses, currency);

  const periodAnomalies: DetectedAnomaly[] = [];

  // Category-level spike vs previous equivalent period
  for (const cat of categories) {
    if (
      cat.previousNetSpending !== null &&
      cat.previousNetSpending > 0 &&
      cat.netSpending > cat.previousNetSpending * ANOMALY_DEFAULTS.categorySpikeMinRatio &&
      cat.deltaAmount !== null &&
      cat.deltaAmount > 0
    ) {
      const ratio = Number(
        (cat.netSpending / cat.previousNetSpending).toFixed(2)
      );
      periodAnomalies.push({
        fingerprint: `cat_spike:${cat.categoryName}:${cat.netSpending.toFixed(2)}:${cat.previousNetSpending.toFixed(2)}`,
        type: "unusual_category_spending",
        title: `Higher ${cat.categoryName} spending`,
        explanation: `${cat.categoryName} spending is ${currency} ${cat.netSpending.toFixed(2)} compared with ${currency} ${cat.previousNetSpending.toFixed(2)} in the comparison period (${ratio}x).`,
        entityId: cat.categoryId,
        entityLabel: cat.categoryName,
        currentAmount: cat.netSpending,
        baselineAmount: cat.previousNetSpending,
        comparisonContext: comparison?.comparisonLabel ?? "Previous period",
        thresholdRule: `Exceeds ${ANOMALY_DEFAULTS.categorySpikeMinRatio}x previous period category spend`,
        suggestedAction: "Inspect category transactions for one-off or misclassified expenses",
        drilldownHref: cat.categoryId
          ? `/expenses?category=${cat.categoryId}&status=verified`
          : "/expenses?status=verified",
        status: "active",
      });
    }
  }

  // Overall period spending spike
  if (
    comparison &&
    comparison.previousNetSpending > 0 &&
    comparison.currentNetSpending >
      comparison.previousNetSpending * ANOMALY_DEFAULTS.totalSpikeMinRatio
  ) {
    const ratio = Number(
      (comparison.currentNetSpending / comparison.previousNetSpending).toFixed(2)
    );
    periodAnomalies.push({
      fingerprint: `period_spike:${comparison.currentStart ?? "all"}:${comparison.currentNetSpending.toFixed(2)}`,
      type: "sudden_spending_increase",
      title: "Notable increase in total period spending",
      explanation: `Net spending reached ${currency} ${comparison.currentNetSpending.toFixed(2)} compared with ${currency} ${comparison.previousNetSpending.toFixed(2)} (${ratio}x).`,
      entityId: null,
      entityLabel: "Total Spending",
      currentAmount: comparison.currentNetSpending,
      baselineAmount: comparison.previousNetSpending,
      comparisonContext: comparison.comparisonLabel,
      thresholdRule: `Exceeds ${ANOMALY_DEFAULTS.totalSpikeMinRatio}x previous period total`,
      suggestedAction: "Review top categories and largest expenses for this period",
      drilldownHref: "/expenses?status=verified",
      status: "active",
    });
  }

  return [...txOutliers, ...periodAnomalies, ...recurring].slice(0, 12);
}

export async function mergeAnomalyAcknowledgements(
  supabase: TypedSupabaseClient,
  userId: string,
  anomalies: DetectedAnomaly[]
): Promise<DetectedAnomaly[]> {
  if (anomalies.length === 0) return [];

  const fingerprints = anomalies.map((a) => a.fingerprint);
  const { data } = await supabase
    .from("analytics_insights")
    .select("insight_fingerprint, status")
    .eq("user_id", userId)
    .in("insight_fingerprint", fingerprints);

  const statusMap = new Map(
    (data ?? []).map((row) => [
      row.insight_fingerprint,
      row.status as "active" | "reviewed" | "dismissed",
    ])
  );

  return anomalies.map((a) => ({
    ...a,
    status: statusMap.get(a.fingerprint) ?? "active",
  }));
}
