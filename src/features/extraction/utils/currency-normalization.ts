export interface CurrencyNormalizationResult {
  currency: string | null;
  ambiguous: boolean;
  warning: string | null;
}

const VALID_ISO_CURRENCIES = new Set([
  "INR",
  "USD",
  "EUR",
  "GBP",
  "SGD",
  "AED",
  "CAD",
  "AUD",
  "JPY",
  "CHF",
  "MYR",
  "THB",
]);

/**
 * Normalizes extracted currency values without silently guessing ambiguous
 * symbols like `$` when document context is missing.
 */
export function normalizeCurrency(
  rawCurrency: string | null | undefined,
  context: { hasIndianTaxMarkers?: boolean } = {}
): CurrencyNormalizationResult {
  if (!rawCurrency || !rawCurrency.trim()) {
    if (context.hasIndianTaxMarkers) {
      return { currency: "INR", ambiguous: false, warning: null };
    }
    return {
      currency: null,
      ambiguous: false,
      warning: "Currency could not be determined from the receipt.",
    };
  }

  const trimmed = rawCurrency.trim();
  const upper = trimmed.toUpperCase();

  if (VALID_ISO_CURRENCIES.has(upper)) {
    return { currency: upper, ambiguous: false, warning: null };
  }

  if (
    trimmed === "₹" ||
    upper === "RS" ||
    upper === "RS." ||
    upper === "INR" ||
    upper === "RUPEES"
  ) {
    return { currency: "INR", ambiguous: false, warning: null };
  }

  if (trimmed === "€") {
    return { currency: "EUR", ambiguous: false, warning: null };
  }

  if (trimmed === "£") {
    return { currency: "GBP", ambiguous: false, warning: null };
  }

  if (trimmed === "$") {
    return {
      currency: null,
      ambiguous: true,
      warning:
        'Ambiguous "$" currency symbol without country context (USD/CAD/SGD/AUD).',
    };
  }

  if (/^[A-Z]{3}$/.test(upper)) {
    return { currency: upper, ambiguous: false, warning: null };
  }

  return {
    currency: null,
    ambiguous: true,
    warning: `Unrecognized currency value "${trimmed}".`,
  };
}
