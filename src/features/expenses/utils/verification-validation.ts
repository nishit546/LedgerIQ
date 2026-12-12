import Decimal from "decimal.js";

export interface ValidationIssue {
  code: string;
  field?: string;
  message: string;
}

export interface LineItemValidationInput {
  item_name: string;
  quantity: number | string | null;
  unit_price: number | string | null;
  total_price: number | string | null;
}

export interface ExpenseValidationInput {
  merchant_name: string | null;
  transaction_date: string | null;
  currency: string | null;
  subtotal: number | string | null;
  tax_amount: number | string | null;
  discount_amount: number | string | null;
  total_amount: number | string | null;
  line_items?: LineItemValidationInput[];
}

export interface ExpenseValidationResult {
  canVerify: boolean;
  blockingErrors: ValidationIssue[];
  reviewWarnings: ValidationIssue[];
  infoNotices: ValidationIssue[];
  recordedTotal: string | null;
  calculatedTotal: string | null;
  difference: string | null;
}

function toDecimalOrNull(val: number | string | null | undefined): Decimal | null {
  if (val === null || val === undefined || val === "") return null;
  try {
    const d = new Decimal(val);
    return d.isFinite() ? d : null;
  } catch {
    return null;
  }
}

export function validateExpenseForVerification(
  input: ExpenseValidationInput
): ExpenseValidationResult {
  const blockingErrors: ValidationIssue[] = [];
  const reviewWarnings: ValidationIssue[] = [];
  const infoNotices: ValidationIssue[] = [];

  if (!input.merchant_name || !input.merchant_name.trim()) {
    blockingErrors.push({
      code: "MISSING_MERCHANT",
      field: "merchant_name",
      message: "Merchant name is required before verification.",
    });
  }

  if (
    !input.transaction_date ||
    !/^\d{4}-\d{2}-\d{2}$/.test(input.transaction_date)
  ) {
    blockingErrors.push({
      code: "MISSING_DATE",
      field: "transaction_date",
      message: "A valid transaction date (YYYY-MM-DD) is required.",
    });
  }

  if (!input.currency || !/^[A-Z]{3}$/.test(input.currency.trim().toUpperCase())) {
    blockingErrors.push({
      code: "UNKNOWN_CURRENCY",
      field: "currency",
      message: "A valid 3-letter ISO currency code is required.",
    });
  }

  const totalDec = toDecimalOrNull(input.total_amount);
  if (totalDec === null) {
    blockingErrors.push({
      code: "MISSING_TOTAL",
      field: "total_amount",
      message: "Total amount is required before verification.",
    });
  } else if (totalDec.isNegative()) {
    infoNotices.push({
      code: "POSSIBLE_REFUND",
      field: "total_amount",
      message: "Negative total indicates a refund or credit note.",
    });
  }

  const subtotalDec = toDecimalOrNull(input.subtotal);
  const taxDec = toDecimalOrNull(input.tax_amount) ?? new Decimal(0);
  const discountDec = toDecimalOrNull(input.discount_amount) ?? new Decimal(0);

  let calculatedTotalStr: string | null = null;
  let differenceStr: string | null = null;

  if (totalDec !== null && subtotalDec !== null) {
    const expectedExclusive = subtotalDec.plus(taxDec).minus(discountDec);
    const expectedInclusive = subtotalDec.minus(discountDec);
    const diffExclusive = totalDec.minus(expectedExclusive).abs();
    const diffInclusive = totalDec.minus(expectedInclusive).abs();

    const bestExpected = diffExclusive.lte(diffInclusive)
      ? expectedExclusive
      : expectedInclusive;
    const bestDiff = diffExclusive.lte(diffInclusive)
      ? diffExclusive
      : diffInclusive;

    calculatedTotalStr = bestExpected.toFixed(2);
    differenceStr = totalDec.minus(bestExpected).toFixed(2);

    const tolerance = Decimal.max(
      new Decimal("0.05"),
      totalDec.abs().times("0.01")
    );

    if (bestDiff.gt(tolerance)) {
      reviewWarnings.push({
        code: "TOTAL_MISMATCH",
        field: "total_amount",
        message: `Recorded total (${totalDec.toFixed(2)}) differs from subtotal/tax calculation (${bestExpected.toFixed(2)}).`,
      });
    }
  }

  if (input.line_items && input.line_items.length > 0 && subtotalDec !== null) {
    let lineSum = new Decimal(0);
    let allLinesHaveTotals = true;

    for (const item of input.line_items) {
      const lineTotal = toDecimalOrNull(item.total_price);
      if (lineTotal === null) {
        allLinesHaveTotals = false;
        break;
      }
      lineSum = lineSum.plus(lineTotal);
    }

    if (allLinesHaveTotals) {
      const lineDiff = subtotalDec.minus(lineSum).abs();
      if (lineDiff.gt(new Decimal("0.05"))) {
        reviewWarnings.push({
          code: "LINE_ITEM_MISMATCH",
          field: "subtotal",
          message: `Line items sum to ${lineSum.toFixed(2)}, which differs from subtotal (${subtotalDec.toFixed(2)}).`,
        });
      }
    }
  }

  return {
    canVerify: blockingErrors.length === 0,
    blockingErrors,
    reviewWarnings,
    infoNotices,
    recordedTotal: totalDec ? totalDec.toFixed(2) : null,
    calculatedTotal: calculatedTotalStr,
    difference: differenceStr,
  };
}
