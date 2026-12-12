import Decimal from "decimal.js";
import type {
  CanonicalReportData,
  ReportCategorySummary,
  ReportConfig,
  ReportExpenseSnapshot,
  ReportGrouping,
  ReportPaymentMethodSummary,
  ReportReceiptReference,
  ReportStatus,
  ReportTaxSummaryItem,
  ReportTotals,
} from "../types/report.types";
import { DEFAULT_REPORT_CONFIG } from "../types/report.types";

export interface BuildCanonicalReportInput {
  reportId: string;
  reportNumber: string;
  reportName: string;
  description: string | null;
  businessName: string | null;
  preparedFor: string | null;
  preparedBy: {
    name: string;
    email: string | null;
  };
  status: ReportStatus;
  currency: string;
  periodStart: string | null;
  periodEnd: string | null;
  createdAt: string;
  finalizedAt: string | null;
  config?: Partial<ReportConfig> | null;
  expenses: ReportExpenseSnapshot[];
  templateVersion?: string;
  snapshotVersion?: number;
}

function toDec(val: number | string | null | undefined): Decimal {
  if (val === null || val === undefined || val === "") return new Decimal(0);
  return new Decimal(val);
}

function roundMoney(dec: Decimal): number {
  return dec.toDecimalPlaces(2, Decimal.ROUND_HALF_UP).toNumber();
}

function sortExpenses(
  expenses: ReportExpenseSnapshot[],
  groupBy: ReportGrouping
): ReportExpenseSnapshot[] {
  const copy = [...expenses];
  copy.sort((a, b) => {
    if (groupBy === "category") {
      const cmp = a.categoryName.localeCompare(b.categoryName);
      if (cmp !== 0) return cmp;
    } else if (groupBy === "merchant") {
      const cmp = a.merchantName.localeCompare(b.merchantName);
      if (cmp !== 0) return cmp;
    } else if (groupBy === "payment_method") {
      const pmA = a.paymentMethod || "Unspecified";
      const pmB = b.paymentMethod || "Unspecified";
      const cmp = pmA.localeCompare(pmB);
      if (cmp !== 0) return cmp;
    }
    const dateCmp = a.transactionDate.localeCompare(b.transactionDate);
    if (dateCmp !== 0) return dateCmp;
    return a.merchantName.localeCompare(b.merchantName);
  });
  return copy;
}

export function buildCanonicalReportData(
  input: BuildCanonicalReportInput
): CanonicalReportData {
  const config: ReportConfig = {
    ...DEFAULT_REPORT_CONFIG,
    ...(input.config ?? {}),
  };

  const sortedExpenses = sortExpenses(input.expenses, config.groupBy);

  let grossDec = new Decimal(0);
  let refundDec = new Decimal(0);
  let netDec = new Decimal(0);
  let knownSubtotalDec = new Decimal(0);
  let knownTaxDec = new Decimal(0);
  let knownDiscountDec = new Decimal(0);

  let refundCount = 0;
  let expensesWithKnownTax = 0;
  let expensesWithMissingTax = 0;
  let hasAnyNegativeOrRefund = false;

  const categoryMap = new Map<
    string,
    { count: number; net: Decimal }
  >();
  const paymentMap = new Map<
    string,
    { count: number; net: Decimal }
  >();
  const taxSummary: ReportTaxSummaryItem[] = [];
  const receiptReferences: ReportReceiptReference[] = [];

  for (const exp of sortedExpenses) {
    const totalDec = toDec(exp.totalAmount);
    netDec = netDec.plus(totalDec);

    if (totalDec.isNegative() || exp.isRefund) {
      hasAnyNegativeOrRefund = true;
      refundCount += 1;
      refundDec = refundDec.plus(totalDec.abs());
    } else {
      grossDec = grossDec.plus(totalDec);
    }

    if (exp.subtotal !== null && exp.subtotal !== undefined) {
      knownSubtotalDec = knownSubtotalDec.plus(toDec(exp.subtotal));
    }
    if (exp.discountAmount !== null && exp.discountAmount !== undefined) {
      knownDiscountDec = knownDiscountDec.plus(toDec(exp.discountAmount));
    }

    if (exp.taxStatus === "missing" || exp.taxAmount === null) {
      expensesWithMissingTax += 1;
    } else {
      expensesWithKnownTax += 1;
      knownTaxDec = knownTaxDec.plus(toDec(exp.taxAmount));
    }

    // Category aggregation
    const catKey = exp.categoryName || "Uncategorized";
    const existingCat = categoryMap.get(catKey) ?? {
      count: 0,
      net: new Decimal(0),
    };
    existingCat.count += 1;
    existingCat.net = existingCat.net.plus(totalDec);
    categoryMap.set(catKey, existingCat);

    // Payment method aggregation
    const pmKey = exp.paymentMethod?.trim() || "Unspecified";
    const existingPm = paymentMap.get(pmKey) ?? {
      count: 0,
      net: new Decimal(0),
    };
    existingPm.count += 1;
    existingPm.net = existingPm.net.plus(totalDec);
    paymentMap.set(pmKey, existingPm);

    // Tax summary entry
    taxSummary.push({
      expenseId: exp.expenseId,
      merchantName: exp.merchantName,
      transactionDate: exp.transactionDate,
      receiptNumber: exp.receiptNumber,
      taxStatus: exp.taxStatus,
      taxAmount: exp.taxAmount,
      cgst: exp.gstComponents?.cgst ?? null,
      sgst: exp.gstComponents?.sgst ?? null,
      igst: exp.gstComponents?.igst ?? null,
    });

    // Receipt reference entry
    if (exp.receiptId && exp.receiptFilename) {
      receiptReferences.push({
        receiptId: exp.receiptId,
        originalFilename: exp.receiptFilename,
        pageCount: exp.receiptPageCount,
        expenseId: exp.expenseId,
        merchantName: exp.merchantName,
        transactionDate: exp.transactionDate,
        totalAmount: exp.totalAmount,
      });
    }
  }

  const totals: ReportTotals = {
    expenseCount: sortedExpenses.length,
    refundCount,
    grossExpenseAmount: roundMoney(grossDec),
    refundAmount: roundMoney(refundDec),
    netExpenseAmount: roundMoney(netDec),
    knownSubtotalAmount: roundMoney(knownSubtotalDec),
    knownTaxAmount: roundMoney(knownTaxDec),
    knownDiscountAmount: roundMoney(knownDiscountDec),
    expensesWithKnownTax,
    expensesWithMissingTax,
    hasAnyNegativeOrRefund,
  };

  // Omit percentage shares when negative/refund values exist or net <= 0
  const allowPercentages = !hasAnyNegativeOrRefund && netDec.gt(0);

  const categoryBreakdown: ReportCategorySummary[] = Array.from(
    categoryMap.entries()
  )
    .map(([categoryName, agg]) => ({
      categoryName,
      expenseCount: agg.count,
      netAmount: roundMoney(agg.net),
      sharePercent: allowPercentages
        ? agg.net
            .div(netDec)
            .times(100)
            .toDecimalPlaces(1, Decimal.ROUND_HALF_UP)
            .toNumber()
        : null,
    }))
    .sort((a, b) => b.netAmount - a.netAmount);

  const paymentMethodBreakdown: ReportPaymentMethodSummary[] = Array.from(
    paymentMap.entries()
  )
    .map(([paymentMethod, agg]) => ({
      paymentMethod,
      expenseCount: agg.count,
      netAmount: roundMoney(agg.net),
    }))
    .sort((a, b) => b.netAmount - a.netAmount);

  return {
    templateVersion: input.templateVersion ?? "1.0.0",
    snapshotVersion: input.snapshotVersion ?? 1,
    reportId: input.reportId,
    reportNumber: input.reportNumber,
    reportName: input.reportName,
    description: input.description,
    businessName: input.businessName,
    preparedFor: input.preparedFor,
    preparedBy: input.preparedBy,
    status: input.status,
    currency: input.currency.toUpperCase(),
    periodStart: input.periodStart,
    periodEnd: input.periodEnd,
    createdAt: input.createdAt,
    finalizedAt: input.finalizedAt,
    config,
    totals,
    categoryBreakdown,
    paymentMethodBreakdown,
    taxSummary,
    receiptReferences,
    expenses: sortedExpenses,
  };
}
