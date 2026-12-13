import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  computeSafePercentChange,
  resolveAnalyticsDateRange,
  resolveComparisonRange,
} from "../utils/period-comparison";
import {
  interquartileRange,
  median,
  medianAbsoluteDeviation,
} from "../utils/statistical-analysis";
import {
  detectRecurringPatterns,
  detectTransactionOutliers,
  type ExpenseForAnomalyCheck,
} from "../utils/anomaly-rules";
import {
  computeFinancialAggregation,
  type AnalyticsExpenseRow,
} from "../services/financial-aggregation.service";
import { buildDeterministicInsights } from "../services/insights.service";

function buildSyntheticAnalyticsRows(): AnalyticsExpenseRow[] {
  return [
    {
      id: "exp-1",
      merchantName: "Blue Tokai Coffee",
      normalizedMerchant: "blue tokai coffee",
      transactionDate: "2026-10-02",
      categoryId: "cat-food",
      categoryName: "Food & Dining",
      categoryColor: "#059669",
      paymentMethod: "UPI",
      currency: "INR",
      taxAmount: 18,
      totalAmount: 318,
      cgst: 9,
      sgst: 9,
      igst: null,
    },
    {
      id: "exp-2",
      merchantName: "IndiGo Airlines",
      normalizedMerchant: "indigo airlines",
      transactionDate: "2026-10-05",
      categoryId: "cat-travel",
      categoryName: "Travel",
      categoryColor: "#0284C7",
      paymentMethod: "Credit card",
      currency: "INR",
      taxAmount: 300,
      totalAmount: 6300,
      cgst: null,
      sgst: null,
      igst: 300,
    },
    {
      id: "exp-3",
      merchantName: "Local Auto",
      normalizedMerchant: "local auto",
      transactionDate: "2026-10-06",
      categoryId: "cat-travel",
      categoryName: "Travel",
      categoryColor: "#0284C7",
      paymentMethod: "Cash",
      currency: "INR",
      taxAmount: null, // missing tax
      totalAmount: 250,
      cgst: null,
      sgst: null,
      igst: null,
    },
    {
      id: "exp-4",
      merchantName: "Taj Hotels",
      normalizedMerchant: "taj hotels",
      transactionDate: "2026-10-08",
      categoryId: "cat-accomm",
      categoryName: "Accommodation",
      categoryColor: "#D97706",
      paymentMethod: "Credit card",
      currency: "INR",
      taxAmount: 0,
      totalAmount: -500, // legitimate refund
      cgst: null,
      sgst: null,
      igst: null,
    },
  ];
}

describe("period comparison & date resolution", () => {
  it("handles like-for-like partial month comparisons and zero denominators safely", () => {
    const fixedNow = new Date(2026, 11, 13); // Dec 13, 2026
    const range = resolveAnalyticsDateRange("this_month", null, null, fixedNow);
    assert.equal(range.startDate, "2026-12-01");
    assert.equal(range.endDate, "2026-12-13");

    const prevMonth = resolveComparisonRange(
      range.startDate,
      range.endDate,
      "previous_month"
    );
    assert.ok(prevMonth);
    assert.equal(prevMonth.startDate, "2026-11-01");
    assert.equal(prevMonth.endDate, "2026-11-13");

    const zeroBase = computeSafePercentChange(500, 0);
    assert.equal(zeroBase.percentChange, null);
    assert.ok(zeroBase.zeroBaselineNote);

    const validPct = computeSafePercentChange(150, 100);
    assert.equal(validPct.percentChange, 50);
  });
});

describe("statistical analysis & anomaly detection", () => {
  it("computes median, IQR, and MAD accurately", () => {
    const vals = [200, 220, 240, 250, 260, 280, 300, 310];
    assert.equal(median(vals), 255);
    const iqr = interquartileRange(vals);
    assert.ok(iqr && iqr.iqr > 0);
    const mad = medianAbsoluteDeviation(vals);
    assert.ok(mad && mad.med === 255);
  });

  it("flags unusually large expenses only when >= 8 comparable records exist", () => {
    const small: ExpenseForAnomalyCheck[] = Array.from({ length: 5 }, (_, i) => ({
      id: `s-${i}`,
      merchantName: "Cafe",
      normalizedMerchant: "cafe",
      categoryId: "cat-food",
      categoryName: "Food & Dining",
      transactionDate: `2026-10-0${i + 1}`,
      currency: "INR",
      totalAmount: i === 4 ? 9500 : 250,
    }));
    assert.equal(detectTransactionOutliers(small, "INR").length, 0);

    const enough: ExpenseForAnomalyCheck[] = Array.from({ length: 10 }, (_, i) => ({
      id: `e-${i}`,
      merchantName: i === 9 ? "Luxury Banquet" : "Cafe",
      normalizedMerchant: i === 9 ? "luxury banquet" : "cafe",
      categoryId: "cat-food",
      categoryName: "Food & Dining",
      transactionDate: `2026-10-${String(i + 1).padStart(2, "0")}`,
      currency: "INR",
      totalAmount: i === 9 ? 8500 : 240 + i * 5,
    }));
    const outliers = detectTransactionOutliers(enough, "INR");
    assert.equal(outliers.length, 1);
    assert.equal(outliers[0].type, "unusually_large_expense");
  });

  it("detects monthly recurring subscription patterns without treating them as errors", () => {
    const subs: ExpenseForAnomalyCheck[] = [
      {
        id: "sub-1",
        merchantName: "AWS Cloud",
        normalizedMerchant: "aws cloud",
        categoryId: "cat-soft",
        categoryName: "Software",
        transactionDate: "2026-08-01",
        currency: "USD",
        totalAmount: 49,
      },
      {
        id: "sub-2",
        merchantName: "AWS Cloud",
        normalizedMerchant: "aws cloud",
        categoryId: "cat-soft",
        categoryName: "Software",
        transactionDate: "2026-09-01",
        currency: "USD",
        totalAmount: 49,
      },
      {
        id: "sub-3",
        merchantName: "AWS Cloud",
        normalizedMerchant: "aws cloud",
        categoryId: "cat-soft",
        categoryName: "Software",
        transactionDate: "2026-10-01",
        currency: "USD",
        totalAmount: 49,
      },
    ];
    const patterns = detectRecurringPatterns(subs, "USD");
    assert.equal(patterns.length, 1);
    assert.equal(patterns[0].type, "recurring_pattern");
  });
});

describe("financial aggregation & explainable insights", () => {
  it("reconciles gross, refunds, net, tax, and insights accurately", () => {
    const current = buildSyntheticAnalyticsRows();
    const range = resolveAnalyticsDateRange(
      "custom",
      "2026-10-01",
      "2026-10-31"
    );
    const agg = computeFinancialAggregation({
      currency: "INR",
      currentRows: current,
      previousRows: [],
      range,
      comparisonRange: null,
      interval: "day",
    });

    assert.equal(agg.overview.totalSpending, 6868); // 318 + 6300 + 250
    assert.equal(agg.overview.refundTotal, 500);
    assert.equal(agg.overview.netSpending, 6368); // 6868 - 500
    assert.equal(agg.overview.knownRecordedTax, 318); // 18 + 300 + 0
    assert.equal(agg.overview.expensesMissingTax, 1);
    assert.equal(agg.taxes.gstTotals.cgst, 9);
    assert.equal(agg.taxes.gstTotals.sgst, 9);
    assert.equal(agg.taxes.gstTotals.igst, 300);

    // Negative/refund present -> category sharePercent omitted
    for (const cat of agg.categories) {
      assert.equal(cat.sharePercent, null);
    }

    const insights = buildDeterministicInsights({
      periodLabel: range.label,
      currency: "INR",
      overview: agg.overview,
      comparison: agg.comparison,
      categories: agg.categories,
      merchants: agg.merchants,
      processing: {
        totalReceiptsUploaded: 4,
        verifiedReceipts: 4,
        needsReviewReceipts: 0,
        duplicateReceipts: 0,
        failedReceipts: 0,
        totalProcessingAttempts: 4,
        completedAttempts: 4,
        failedAttempts: 0,
        cancelledAttempts: 0,
        pendingAttempts: 0,
        retryCount: 0,
        successRatePercent: 100,
        averageDurationMs: 1200,
        medianDurationMs: 1150,
        providerBreakdown: [],
      },
      verification: {
        verifiedCount: 4,
        needsReviewCount: 0,
        rejectedCount: 0,
        confirmedDuplicatesCount: 0,
        dismissedDuplicatesCount: 0,
        correctedCount: 1,
        avgVerificationHours: 1.5,
        medianVerificationHours: 1.2,
      },
      anomalies: [],
    });

    assert.ok(insights.length >= 2);
    assert.ok(insights.some((i) => i.id === "top-category"));
    assert.ok(insights.some((i) => i.id === "missing-tax"));
  });

  it("aggregates 1,000 expenses quickly in deterministic TypeScript + Decimal.js", () => {
    const base = buildSyntheticAnalyticsRows();
    const rows: AnalyticsExpenseRow[] = Array.from({ length: 1000 }, (_, i) => ({
      ...base[i % base.length],
      id: `perf-${i}`,
    }));
    const range = resolveAnalyticsDateRange("all_time");
    const t0 = Date.now();
    const agg = computeFinancialAggregation({
      currency: "INR",
      currentRows: rows,
      previousRows: [],
      range,
      comparisonRange: null,
      interval: "month",
    });
    const elapsedMs = Date.now() - t0;
    assert.equal(agg.overview.transactionCount, 1000);
    console.log(`[perf analytics 1000 expenses] aggregated in ${elapsedMs}ms`);
  });
});
