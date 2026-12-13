import type { DetectedAnomaly } from "../types/analytics.types";
import {
  interquartileRange,
  medianAbsoluteDeviation,
} from "./statistical-analysis";

export const ANOMALY_DEFAULTS = {
  minHistoricalTransactions: 8,
  minMerchantTransactions: 4,
  iqrMultiplier: 2.0,
  madMultiplier: 3.5,
  categorySpikeMinRatio: 1.5, // +50% over previous period
  totalSpikeMinRatio: 1.4, // +40% over previous period
} as const;

export interface ExpenseForAnomalyCheck {
  id: string;
  merchantName: string;
  normalizedMerchant: string;
  categoryId: string | null;
  categoryName: string;
  transactionDate: string;
  currency: string;
  totalAmount: number;
}

/**
 * Evaluates a single verified positive expense against comparable historical
 * verified expenses (excluding the target expense itself).
 *
 * Uses robust statistics (Median + MAD and Q3 + 2*IQR) so extreme historical
 * outliers do not distort the baseline, and requires >= 8 comparable records.
 */
export function detectTransactionOutliers(
  expenses: ExpenseForAnomalyCheck[],
  currency: string
): DetectedAnomaly[] {
  const positive = expenses.filter(
    (e) => e.totalAmount > 0 && e.currency.toUpperCase() === currency.toUpperCase()
  );

  if (positive.length < ANOMALY_DEFAULTS.minHistoricalTransactions + 1) {
    return [];
  }

  const anomalies: DetectedAnomaly[] = [];

  for (const target of positive) {
    // Prefer same-category baseline when >= 8 comparable historical expenses exist
    const sameCategoryOthers = positive.filter(
      (other) =>
        other.id !== target.id &&
        target.categoryId &&
        other.categoryId === target.categoryId
    );

    const baselineSet =
      sameCategoryOthers.length >= ANOMALY_DEFAULTS.minHistoricalTransactions
        ? sameCategoryOthers
        : positive.filter((other) => other.id !== target.id);

    if (baselineSet.length < ANOMALY_DEFAULTS.minHistoricalTransactions) {
      continue;
    }

    const amounts = baselineSet.map((e) => e.totalAmount);
    const madStats = medianAbsoluteDeviation(amounts);
    const iqrStats = interquartileRange(amounts);
    if (!madStats || !iqrStats || madStats.med <= 0) continue;

    const madBound =
      madStats.med + ANOMALY_DEFAULTS.madMultiplier * Math.max(madStats.mad, madStats.med * 0.25);
    const iqrBound =
      iqrStats.q3 + ANOMALY_DEFAULTS.iqrMultiplier * Math.max(iqrStats.iqr, madStats.med * 0.25);
    const upperBound = Math.max(madBound, iqrBound, madStats.med * 2.5);

    if (target.totalAmount > upperBound) {
      const scopeLabel =
        sameCategoryOthers.length >= ANOMALY_DEFAULTS.minHistoricalTransactions
          ? `${target.categoryName} expenses`
          : "verified expenses";

      anomalies.push({
        fingerprint: `tx_outlier:${target.id}:${target.totalAmount.toFixed(2)}`,
        type: "unusually_large_expense",
        title: `Unusually large expense at ${target.merchantName}`,
        explanation: `This ${target.categoryName} expense is ${currency} ${target.totalAmount.toFixed(2)}, compared with a median of ${currency} ${madStats.med.toFixed(2)} across ${baselineSet.length} comparable ${scopeLabel}.`,
        entityId: target.id,
        entityLabel: target.merchantName,
        currentAmount: target.totalAmount,
        baselineAmount: madStats.med,
        comparisonContext: `Median of ${baselineSet.length} ${scopeLabel}`,
        thresholdRule: `Exceeds robust upper bound (${currency} ${upperBound.toFixed(2)})`,
        suggestedAction: "Review receipt amount and category classification",
        drilldownHref: `/expenses/${target.id}`,
        status: "active",
      });
    }
  }

  return anomalies
    .sort((a, b) => b.currentAmount - a.currentAmount)
    .slice(0, 8);
}

/**
 * Identifies potential recurring subscription/purchase patterns (3+ occurrences
 * with matching normalized merchant, currency, and nearly identical amounts
 * spaced ~7, ~30, or ~90 days apart) without labeling them as duplicates.
 */
export function detectRecurringPatterns(
  expenses: ExpenseForAnomalyCheck[],
  currency: string
): DetectedAnomaly[] {
  const byMerchant = new Map<string, ExpenseForAnomalyCheck[]>();
  for (const exp of expenses) {
    if (exp.totalAmount <= 0 || !exp.normalizedMerchant) continue;
    if (exp.currency.toUpperCase() !== currency.toUpperCase()) continue;
    const arr = byMerchant.get(exp.normalizedMerchant) ?? [];
    arr.push(exp);
    byMerchant.set(exp.normalizedMerchant, arr);
  }

  const results: DetectedAnomaly[] = [];
  for (const [normKey, list] of byMerchant.entries()) {
    if (list.length < 3) continue;
    const sorted = [...list].sort((a, b) =>
      a.transactionDate.localeCompare(b.transactionDate)
    );
    const amounts = sorted.map((x) => x.totalAmount);
    const avg = amounts.reduce((s, a) => s + a, 0) / amounts.length;
    const within5Pct = amounts.every(
      (a) => Math.abs(a - avg) <= Math.max(1, avg * 0.05)
    );
    if (!within5Pct) continue;

    // Check day gaps between consecutive transactions
    const gaps: number[] = [];
    for (let i = 1; i < sorted.length; i += 1) {
      const d1 = Date.parse(`${sorted[i - 1].transactionDate}T00:00:00Z`);
      const d2 = Date.parse(`${sorted[i].transactionDate}T00:00:00Z`);
      if (!Number.isNaN(d1) && !Number.isNaN(d2)) {
        gaps.push(Math.round((d2 - d1) / (1000 * 60 * 60 * 24)));
      }
    }
    if (gaps.length < 2) continue;
    const avgGap = gaps.reduce((s, g) => s + g, 0) / gaps.length;

    let cadence: string | null = null;
    if (avgGap >= 5 && avgGap <= 9) cadence = "weekly";
    else if (avgGap >= 25 && avgGap <= 35) cadence = "monthly";
    else if (avgGap >= 80 && avgGap <= 100) cadence = "quarterly";

    if (!cadence) continue;

    const latest = sorted[sorted.length - 1];
    results.push({
      fingerprint: `recurring:${normKey}:${cadence}:${avg.toFixed(2)}`,
      type: "recurring_pattern",
      title: `Possible ${cadence} recurring pattern: ${latest.merchantName}`,
      explanation: `Observed ${sorted.length} verified transactions at ${latest.merchantName} averaging ${currency} ${avg.toFixed(2)} roughly every ${Math.round(avgGap)} days.`,
      entityId: latest.id,
      entityLabel: latest.merchantName,
      currentAmount: latest.totalAmount,
      baselineAmount: Number(avg.toFixed(2)),
      comparisonContext: `${sorted.length} occurrences (${cadence})`,
      thresholdRule: "3+ matching merchant/currency transactions with consistent cadence",
      suggestedAction: "Informational pattern — verify if expected subscription",
      drilldownHref: `/expenses?q=${encodeURIComponent(latest.merchantName)}`,
      status: "active",
    });
  }

  return results.slice(0, 5);
}
