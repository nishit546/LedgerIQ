import Decimal from "decimal.js";
import { normalizeMerchantName } from "../../expenses/utils/merchant-normalization";
import type {
  AnalyticsInterval,
  AnalyticsOverviewMetrics,
  CategoryAnalyticsRow,
  MerchantAnalyticsRow,
  PaymentMethodAnalyticsRow,
  PeriodComparisonSummary,
  SpendingTrendPoint,
  TaxAnalyticsSummary,
} from "../types/analytics.types";
import {
  computeSafePercentChange,
  type ResolvedAnalyticsRange,
} from "../utils/period-comparison";

export interface AnalyticsExpenseRow {
  id: string;
  merchantName: string;
  normalizedMerchant: string | null;
  transactionDate: string;
  categoryId: string | null;
  categoryName: string;
  categoryColor: string;
  paymentMethod: string | null;
  currency: string;
  taxAmount: number | null;
  totalAmount: number;
  cgst: number | null;
  sgst: number | null;
  igst: number | null;
}

function round2(dec: Decimal): number {
  return dec.toDecimalPlaces(2, Decimal.ROUND_HALF_UP).toNumber();
}

function toBucketKey(isoDate: string, interval: AnalyticsInterval): string {
  if (!isoDate || isoDate.length < 10) return "unknown";
  const y = isoDate.slice(0, 4);
  const m = isoDate.slice(5, 7);
  if (interval === "day") return isoDate.slice(0, 10);
  if (interval === "month") return `${y}-${m}`;
  if (interval === "year") return y;
  if (interval === "quarter") {
    const q = Math.floor((Number(m) - 1) / 3) + 1;
    return `${y}-Q${q}`;
  }
  // week: Monday-aligned ISO week start
  const d = new Date(`${isoDate.slice(0, 10)}T00:00:00Z`);
  if (Number.isNaN(d.getTime())) return isoDate.slice(0, 10);
  const day = d.getUTCDay();
  const diff = day === 0 ? -6 : 1 - day;
  d.setUTCDate(d.getUTCDate() + diff);
  return d.toISOString().slice(0, 10);
}

function formatBucketLabel(bucket: string, interval: AnalyticsInterval): string {
  if (interval === "day" || interval === "week") {
    return bucket.slice(5); // MM-DD
  }
  return bucket;
}

export function computeFinancialAggregation(input: {
  currency: string;
  currentRows: AnalyticsExpenseRow[];
  previousRows: AnalyticsExpenseRow[];
  range: ResolvedAnalyticsRange;
  comparisonRange: { startDate: string; endDate: string; label: string } | null;
  interval: AnalyticsInterval;
}): {
  overview: AnalyticsOverviewMetrics;
  comparison: PeriodComparisonSummary | null;
  trend: SpendingTrendPoint[];
  categories: CategoryAnalyticsRow[];
  hasAnyNegativeOrRefund: boolean;
  merchants: MerchantAnalyticsRow[];
  paymentMethods: PaymentMethodAnalyticsRow[];
  taxes: TaxAnalyticsSummary;
} {
  const { currency, currentRows, previousRows, range, comparisonRange, interval } =
    input;

  let grossDec = new Decimal(0);
  let refundDec = new Decimal(0);
  let netDec = new Decimal(0);
  let taxDec = new Decimal(0);
  let cgstDec = new Decimal(0);
  let sgstDec = new Decimal(0);
  let igstDec = new Decimal(0);

  let refundCount = 0;
  let expensesWithTax = 0;
  let expensesWithZeroTax = 0;
  let expensesMissingTax = 0;
  let hasGstData = false;
  let hasAnyNegativeOrRefund = false;

  let largestExpense: AnalyticsOverviewMetrics["largestExpense"] = null;

  const trendMap = new Map<
    string,
    { gross: Decimal; refunds: Decimal; net: Decimal; count: number }
  >();

  const catMap = new Map<
    string,
    {
      categoryId: string | null;
      categoryName: string;
      categoryColor: string;
      count: number;
      gross: Decimal;
      refund: Decimal;
      net: Decimal;
      largest: { id: string; merchantName: string; amount: number } | null;
    }
  >();

  const merchantMap = new Map<
    string,
    {
      displayName: string;
      count: number;
      net: Decimal;
      firstDate: string;
      lastDate: string;
      categories: Set<string>;
    }
  >();

  const pmMap = new Map<string, { count: number; net: Decimal }>();
  const taxMonthMap = new Map<string, { tax: Decimal; count: number }>();
  const taxCatMap = new Map<string, { tax: Decimal; count: number }>();
  const taxMerchMap = new Map<string, { tax: Decimal; count: number }>();

  for (const row of currentRows) {
    const amt = new Decimal(row.totalAmount);
    netDec = netDec.plus(amt);

    if (amt.isNegative()) {
      hasAnyNegativeOrRefund = true;
      refundCount += 1;
      refundDec = refundDec.plus(amt.abs());
    } else {
      grossDec = grossDec.plus(amt);
      if (!largestExpense || row.totalAmount > largestExpense.amount) {
        largestExpense = {
          id: row.id,
          merchantName: row.merchantName,
          transactionDate: row.transactionDate,
          amount: row.totalAmount,
        };
      }
    }

    // Tax accounting (never treat missing/null tax as zero)
    if (row.taxAmount === null || row.taxAmount === undefined) {
      expensesMissingTax += 1;
    } else {
      const t = new Decimal(row.taxAmount);
      if (t.isZero()) {
        expensesWithZeroTax += 1;
      } else {
        expensesWithTax += 1;
      }
      taxDec = taxDec.plus(t);

      const ym = row.transactionDate.slice(0, 7) || "unknown";
      const tm = taxMonthMap.get(ym) ?? { tax: new Decimal(0), count: 0 };
      tm.tax = tm.tax.plus(t);
      tm.count += 1;
      taxMonthMap.set(ym, tm);

      const tc = taxCatMap.get(row.categoryName) ?? {
        tax: new Decimal(0),
        count: 0,
      };
      tc.tax = tc.tax.plus(t);
      tc.count += 1;
      taxCatMap.set(row.categoryName, tc);

      const tmer = taxMerchMap.get(row.merchantName) ?? {
        tax: new Decimal(0),
        count: 0,
      };
      tmer.tax = tmer.tax.plus(t);
      tmer.count += 1;
      taxMerchMap.set(row.merchantName, tmer);
    }

    if (row.cgst !== null) {
      hasGstData = true;
      cgstDec = cgstDec.plus(new Decimal(row.cgst));
    }
    if (row.sgst !== null) {
      hasGstData = true;
      sgstDec = sgstDec.plus(new Decimal(row.sgst));
    }
    if (row.igst !== null) {
      hasGstData = true;
      igstDec = igstDec.plus(new Decimal(row.igst));
    }

    // Trend bucket
    const bucket = toBucketKey(row.transactionDate, interval);
    const tb = trendMap.get(bucket) ?? {
      gross: new Decimal(0),
      refunds: new Decimal(0),
      net: new Decimal(0),
      count: 0,
    };
    tb.net = tb.net.plus(amt);
    tb.count += 1;
    if (amt.isNegative()) tb.refunds = tb.refunds.plus(amt.abs());
    else tb.gross = tb.gross.plus(amt);
    trendMap.set(bucket, tb);

    // Category breakdown
    const catKey = row.categoryName || "Uncategorized";
    const cb = catMap.get(catKey) ?? {
      categoryId: row.categoryId,
      categoryName: catKey,
      categoryColor: row.categoryColor || "#64748B",
      count: 0,
      gross: new Decimal(0),
      refund: new Decimal(0),
      net: new Decimal(0),
      largest: null,
    };
    cb.count += 1;
    cb.net = cb.net.plus(amt);
    if (amt.isNegative()) cb.refund = cb.refund.plus(amt.abs());
    else {
      cb.gross = cb.gross.plus(amt);
      if (!cb.largest || row.totalAmount > cb.largest.amount) {
        cb.largest = {
          id: row.id,
          merchantName: row.merchantName,
          amount: row.totalAmount,
        };
      }
    }
    catMap.set(catKey, cb);

    // Merchant breakdown (grouped by normalized name)
    const normKey =
      row.normalizedMerchant ||
      normalizeMerchantName(row.merchantName) ||
      row.merchantName.toLowerCase();
    const mb = merchantMap.get(normKey) ?? {
      displayName: row.merchantName,
      count: 0,
      net: new Decimal(0),
      firstDate: row.transactionDate,
      lastDate: row.transactionDate,
      categories: new Set<string>(),
    };
    mb.count += 1;
    mb.net = mb.net.plus(amt);
    if (row.transactionDate < mb.firstDate) mb.firstDate = row.transactionDate;
    if (row.transactionDate > mb.lastDate) mb.lastDate = row.transactionDate;
    mb.categories.add(catKey);
    merchantMap.set(normKey, mb);

    // Payment method
    const pmKey = row.paymentMethod?.trim() || "Unknown";
    const pb = pmMap.get(pmKey) ?? { count: 0, net: new Decimal(0) };
    pb.count += 1;
    pb.net = pb.net.plus(amt);
    pmMap.set(pmKey, pb);
  }

  // Previous period aggregations for comparison & category deltas
  let prevNetDec = new Decimal(0);
  const prevCatMap = new Map<string, Decimal>();
  for (const prev of previousRows) {
    const amt = new Decimal(prev.totalAmount);
    prevNetDec = prevNetDec.plus(amt);
    const catKey = prev.categoryName || "Uncategorized";
    prevCatMap.set(catKey, (prevCatMap.get(catKey) ?? new Decimal(0)).plus(amt));
  }

  const netSpending = round2(netDec);
  const totalSpending = round2(grossDec);
  const refundTotal = round2(refundDec);
  const knownRecordedTax = round2(taxDec);
  const txCount = currentRows.length;

  const allowSharePercentages = !hasAnyNegativeOrRefund && netDec.gt(0);

  const categories: CategoryAnalyticsRow[] = Array.from(catMap.values())
    .map((c) => {
      const catNet = round2(c.net);
      const prevCat = prevCatMap.get(c.categoryName);
      const prevNet = prevCat !== undefined ? round2(prevCat) : null;
      return {
        categoryId: c.categoryId,
        categoryName: c.categoryName,
        categoryColor: c.categoryColor,
        transactionCount: c.count,
        grossSpending: round2(c.gross),
        refundAmount: round2(c.refund),
        netSpending: catNet,
        sharePercent: allowSharePercentages
          ? c.net
              .div(netDec)
              .times(100)
              .toDecimalPlaces(1, Decimal.ROUND_HALF_UP)
              .toNumber()
          : null,
        previousNetSpending: prevNet,
        deltaAmount:
          prevNet !== null
            ? round2(c.net.minus(new Decimal(prevNet)))
            : null,
        largestTransaction: c.largest,
      };
    })
    .sort((a, b) => b.netSpending - a.netSpending);

  const largestCatRow = categories.find((c) => c.netSpending > 0) ?? null;

  const overview: AnalyticsOverviewMetrics = {
    currency,
    totalSpending,
    refundTotal,
    netSpending,
    transactionCount: txCount,
    refundCount,
    averageTransaction:
      txCount > 0 ? round2(netDec.div(txCount)) : null,
    monthlyAverage:
      txCount > 0
        ? round2(netDec.div(Math.max(1, range.monthSpan)))
        : null,
    largestExpense,
    largestCategory: largestCatRow
      ? {
          categoryId: largestCatRow.categoryId,
          categoryName: largestCatRow.categoryName,
          amount: largestCatRow.netSpending,
        }
      : null,
    knownRecordedTax,
    expensesWithTax,
    expensesMissingTax,
  };

  let comparison: PeriodComparisonSummary | null = null;
  if (comparisonRange) {
    const prevNet = round2(prevNetDec);
    const diff = round2(netDec.minus(prevNetDec));
    const pct = computeSafePercentChange(netSpending, prevNet);
    comparison = {
      comparisonLabel: comparisonRange.label,
      currentStart: range.startDate,
      currentEnd: range.endDate,
      previousStart: comparisonRange.startDate,
      previousEnd: comparisonRange.endDate,
      currentNetSpending: netSpending,
      previousNetSpending: prevNet,
      absoluteDifference: diff,
      percentChange: pct.percentChange,
      zeroBaselineNote: pct.zeroBaselineNote,
      currentCount: txCount,
      previousCount: previousRows.length,
      countDifference: txCount - previousRows.length,
    };
  }

  const trend: SpendingTrendPoint[] = Array.from(trendMap.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([bucket, agg]) => ({
      bucket,
      label: formatBucketLabel(bucket, interval),
      netSpending: round2(agg.net),
      grossSpending: round2(agg.gross),
      refunds: round2(agg.refunds),
      transactionCount: agg.count,
    }));

  const merchants: MerchantAnalyticsRow[] = Array.from(merchantMap.entries())
    .map(([normalizedKey, m]) => ({
      normalizedKey,
      displayName: m.displayName,
      transactionCount: m.count,
      totalSpending: round2(m.net),
      averageAmount: round2(m.net.div(m.count)),
      firstDate: m.firstDate,
      lastDate: m.lastDate,
      categories: Array.from(m.categories),
    }))
    .sort((a, b) => b.totalSpending - a.totalSpending);

  const paymentMethods: PaymentMethodAnalyticsRow[] = Array.from(
    pmMap.entries()
  )
    .map(([paymentMethod, p]) => ({
      paymentMethod,
      transactionCount: p.count,
      netSpending: round2(p.net),
      sharePercent: allowSharePercentages
        ? p.net
            .div(netDec)
            .times(100)
            .toDecimalPlaces(1, Decimal.ROUND_HALF_UP)
            .toNumber()
        : null,
    }))
    .sort((a, b) => b.netSpending - a.netSpending);

  const taxes: TaxAnalyticsSummary = {
    knownRecordedTax,
    expensesWithTax,
    expensesWithZeroTax,
    expensesMissingTax,
    gstTotals: {
      cgst: round2(cgstDec),
      sgst: round2(sgstDec),
      igst: round2(igstDec),
      hasGstData,
    },
    byMonth: Array.from(taxMonthMap.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([month, v]) => ({
        month,
        taxAmount: round2(v.tax),
        count: v.count,
      })),
    byCategory: Array.from(taxCatMap.entries())
      .map(([categoryName, v]) => ({
        categoryName,
        taxAmount: round2(v.tax),
        count: v.count,
      }))
      .sort((a, b) => b.taxAmount - a.taxAmount),
    byMerchant: Array.from(taxMerchMap.entries())
      .map(([merchantName, v]) => ({
        merchantName,
        taxAmount: round2(v.tax),
        count: v.count,
      }))
      .sort((a, b) => b.taxAmount - a.taxAmount)
      .slice(0, 10),
  };

  return {
    overview,
    comparison,
    trend,
    categories,
    hasAnyNegativeOrRefund,
    merchants,
    paymentMethods,
    taxes,
  };
}
