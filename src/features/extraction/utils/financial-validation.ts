import { EXTRACTION_CONFIG } from "../../../constants/extraction-config";
import type { StructuredExtraction } from "../schemas/extraction.schema";
import type { ValidationFlag } from "../types/extraction.types";
import { normalizeTransactionDate } from "./date-normalization";
import { normalizeCurrency } from "./currency-normalization";

const SCALE = BigInt(10_000);
const ZERO = BigInt(0);

/**
 * Parses a decimal string into fixed-point BigInt micro-units (10^-4) to avoid
 * IEEE 754 floating-point drift during financial comparisons.
 */
export function parseDecimalToScaled(value: string | null | undefined): bigint | null {
  if (!value) return null;
  const trimmed = value.trim();
  const match = /^(-)?(\d+)(?:\.(\d+))?$/.exec(trimmed);
  if (!match) return null;

  const negative = Boolean(match[1]);
  const intPart = BigInt(match[2]);
  const fracRaw = (match[3] ?? "").slice(0, 4).padEnd(4, "0");
  const fracPart = BigInt(fracRaw);
  const scaled = intPart * SCALE + fracPart;
  return negative ? -scaled : scaled;
}

export function absBigInt(val: bigint): bigint {
  return val < ZERO ? -val : val;
}

export interface FinancialValidationOutcome {
  normalizedDate: string | null;
  normalizedCurrency: string | null;
  validationFlags: ValidationFlag[];
  requiresReview: boolean;
}

export function validateExtractedFinancialData(
  extraction: StructuredExtraction
): FinancialValidationOutcome {
  const flags: ValidationFlag[] = [];

  if (!extraction.isFinancialDocument || extraction.documentType === "non_financial") {
    flags.push({
      code: "NON_FINANCIAL_DOCUMENT",
      severity: "error",
      message: "Document does not appear to be a financial receipt or invoice.",
    });
  }

  const hasIndianTaxMarkers = Boolean(
    extraction.merchantTaxId &&
      /^\d{2}[A-Z]{5}\d{4}[A-Z]\d[Zz][A-Z\d]$/i.test(extraction.merchantTaxId)
  );

  const currencyResult = normalizeCurrency(extraction.currency, {
    hasIndianTaxMarkers,
  });
  if (currencyResult.warning) {
    flags.push({
      code: currencyResult.ambiguous ? "AMBIGUOUS_CURRENCY" : "MISSING_CURRENCY",
      severity: "warning",
      field: "currency",
      message: currencyResult.warning,
    });
  }

  const preferDayFirst =
    currencyResult.currency === "INR" ||
    currencyResult.currency === "GBP" ||
    currencyResult.currency === "EUR" ||
    hasIndianTaxMarkers;

  const dateResult = normalizeTransactionDate(extraction.transactionDate, {
    preferDayFirst,
  });
  if (dateResult.warning) {
    flags.push({
      code: "AMBIGUOUS_DATE",
      severity: "warning",
      field: "transactionDate",
      message: dateResult.warning,
    });
  } else if (!dateResult.normalizedDate) {
    flags.push({
      code: "MISSING_DATE",
      severity: "warning",
      field: "transactionDate",
      message: "Transaction date is missing from the extracted receipt.",
    });
  }

  if (!extraction.merchantName || !extraction.merchantName.trim()) {
    flags.push({
      code: "MISSING_MERCHANT",
      severity: "warning",
      field: "merchantName",
      message: "Merchant name could not be identified.",
    });
  }

  const totalScaled = parseDecimalToScaled(extraction.totalAmount);
  if (totalScaled === null) {
    flags.push({
      code: "MISSING_TOTAL",
      severity: "warning",
      field: "totalAmount",
      message: "Total amount is missing or unreadable.",
    });
  } else if (totalScaled < ZERO) {
    flags.push({
      code: "NEGATIVE_AMOUNT_REFUND",
      severity: "info",
      field: "totalAmount",
      message: "Negative total detected (refund or credit note).",
    });
  }

  // Deterministic total consistency check (never overwrites printed totalAmount)
  const subtotalScaled = parseDecimalToScaled(extraction.subtotal);
  const taxScaled = parseDecimalToScaled(extraction.taxAmount) ?? ZERO;
  const discountScaled = parseDecimalToScaled(extraction.discountAmount) ?? ZERO;
  const shippingScaled = parseDecimalToScaled(extraction.shippingAmount) ?? ZERO;
  const serviceScaled = parseDecimalToScaled(extraction.serviceCharge) ?? ZERO;
  const roundingScaled = parseDecimalToScaled(extraction.roundingAdjustment) ?? ZERO;

  if (totalScaled !== null && subtotalScaled !== null) {
    const expectedExclusive =
      subtotalScaled +
      taxScaled +
      shippingScaled +
      serviceScaled +
      roundingScaled -
      discountScaled;

    // Also allow tax-inclusive receipts where subtotal + charges - discount ~= total
    const expectedInclusive =
      subtotalScaled +
      shippingScaled +
      serviceScaled +
      roundingScaled -
      discountScaled;

    const diffExclusive = absBigInt(totalScaled - expectedExclusive);
    const diffInclusive = absBigInt(totalScaled - expectedInclusive);
    const minDiff = diffExclusive < diffInclusive ? diffExclusive : diffInclusive;

    const absTol = BigInt(
      Math.round(EXTRACTION_CONFIG.financialToleranceAbsolute * 10_000)
    );
    const relTol =
      (absBigInt(totalScaled) *
        BigInt(Math.round(EXTRACTION_CONFIG.financialToleranceRatio * 10_000))) /
      SCALE;
    const allowedDiff = absTol > relTol ? absTol : relTol;

    if (minDiff > allowedDiff) {
      flags.push({
        code: "TOTAL_MISMATCH",
        severity: "warning",
        field: "totalAmount",
        message:
          "Extracted subtotal, tax, and discount do not reconcile cleanly with the printed total.",
      });
    }
  }

  for (const warning of extraction.validationWarnings) {
    if (warning.trim()) {
      flags.push({
        code: "EXTRACTION_WARNING",
        severity: "warning",
        message: warning.trim(),
      });
    }
  }

  const hasWarningOrError = flags.some(
    (f) => f.severity === "warning" || f.severity === "error"
  );

  return {
    normalizedDate: dateResult.normalizedDate,
    normalizedCurrency: currencyResult.currency,
    validationFlags: flags,
    requiresReview: extraction.requiresReview || hasWarningOrError,
  };
}
